// API server entry point (Node.js runtime, deployment diagram Figure 11).
import { configuration } from "./config/env.mjs";
import { connect } from "./infrastructure/database/connection.mjs";
import { createContext } from "./container.mjs";
import { createApp } from "./interfaces/http/app.mjs";
import { closeEmailTransport, kickDelivery, verifyEmailTransport } from "./infrastructure/mail/mailer.mjs";
import { kickPush } from "./infrastructure/push/push.mjs";
import { writeBackup } from "./infrastructure/backup/backup.mjs";

const config = configuration();
const { client, db } = await connect(config.mongoUri, config.mongoDatabase);
const ctx = createContext({ client, db, config });

if (config.production && (await ctx.repos.audit.findOne({ action: "FICTIONAL_DATA_SEEDED" }))) {
  await client.close();
  throw Error("This database contains fictional seed records. Use a fresh institutional database for production.");
}

const mail = await verifyEmailTransport(ctx);
if (!mail.ok) {
  console.error(`SMTP login failed: ${mail.error}. Check SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASSWORD in backend/.env.`);
  if (config.production) {
    await client.close();
    process.exit(1);
  }
} else if (mail.mode === "smtp") console.log(`SMTP ready: ${process.env.SMTP_HOST} as ${process.env.EMAIL_FROM}`);

const server = createApp(ctx, { deliverMail: true }).listen(config.port, config.host, () =>
  console.log(`Saint Jean API listening at http://${config.host}:${config.port} (MongoDB ${config.mongoDatabase}; ${config.emailMode} email)`),
);

// Daily backup (NFR5).
let lastBackupDay = "";
async function dailyBackup() {
  const day = new Date().toISOString().slice(0, 10);
  if (lastBackupDay === day) return;
  try {
    if (await writeBackup(ctx)) lastBackupDay = day;
  } catch (error) {
    console.error("Database backup failed:", error.message);
  }
}
await dailyBackup();
const backupTimer = setInterval(dailyBackup, 3600000);
backupTimer.unref();

// Email outbox worker: requests that queue mail start delivery at once
// (see app.mjs); this timer retries messages that could not be sent yet.
const mailTimer = setInterval(() => kickDelivery(ctx), 15000);
mailTimer.unref();
const pushTimer = setInterval(() => kickPush(ctx), 15000);
pushTimer.unref();

for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    clearInterval(mailTimer);
    clearInterval(pushTimer);
    clearInterval(backupTimer);
    server.close(async () => {
      closeEmailTransport();
      await client.close();
      process.exit(0);
    });
  });
