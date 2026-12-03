// npm run restore -- backups/file.json — restores into an EMPTY database only.
import { openContext } from "./open.mjs";
import { restoreBackup } from "../../infrastructure/backup/backup.mjs";

const path = process.argv[2];
if (!path) throw Error("Usage: npm run restore -- backups/your-backup.json");
const ctx = await openContext();
try {
  await restoreBackup(ctx, path);
  console.log("Backup restored. Users must sign in again.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await ctx.client.close();
}
