import { mkdirSync, writeFileSync } from "node:fs";
export async function writeBackup(store) {
  const state = await store.read();
  if (!state.users.length) return null;
  state.sessions = [];
  state.challenges = [];
  state.limits = [];
  mkdirSync("backups", { recursive: true });
  const path = `backups/results-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(
    path,
    JSON.stringify(
      { format: 1, createdAt: new Date().toISOString(), state },
      null,
      2,
    ),
    { mode: 0o600, flag: "wx" },
  );
  return path;
}
