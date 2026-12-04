// npm run backup — writes a JSON backup to ./backups.
import { openContext } from "./open.mjs";
import { writeBackup } from "../../infrastructure/backup/backup.mjs";

const ctx = await openContext();
try {
  console.log((await writeBackup(ctx)) || "The database is empty; no backup written.");
} finally {
  await ctx.client.close();
}
