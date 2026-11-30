import { configuration, openStore } from "./config.mjs";
import { createApp } from "./app.mjs";
import { deliverPending } from "./mail.mjs";
import { writeBackup } from "./backup-lib.mjs";
const config = configuration();
const store = await openStore(config);
if (
  config.production &&
  (await store.read()).audit.some(
    (row) => row.action === "FICTIONAL_DATA_SEEDED",
  )
) {
  await store.close();
  throw Error(
    "This database contains fictional seed records. Use a fresh institutional database for production.",
  );
}
const { app } = createApp(store, config);
const port = Number(process.env.PORT) || 4000;
const host = process.env.HOST || "127.0.0.1";
const server = app.listen(port, host, () =>
  console.log(
    `Saint Jean API listening at http://${host}:${port} (${config.database}; ${config.emailMode} email)`,
  ),
);
let lastBackupDay = "";
async function dailyBackup() {
  const day = new Date().toISOString().slice(0, 10);
  if (lastBackupDay === day) return;
  try {
    if (await writeBackup(store)) lastBackupDay = day;
  } catch (error) {
    console.error("Database backup failed:", error.message);
  }
}
await dailyBackup();
const backupTimer = setInterval(dailyBackup, 3600000);
backupTimer.unref();
let delivering = false;
const timer = setInterval(async () => {
  if (delivering) return;
  delivering = true;
  try {
    await deliverPending(store, config);
  } catch (error) {
    console.error("Email delivery worker:", error.message);
  } finally {
    delivering = false;
  }
}, 10000);
timer.unref();
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    clearInterval(timer);
    clearInterval(backupTimer);
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
  });
