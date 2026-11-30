import { readFileSync } from "node:fs";
import { configuration, openStore } from "./config.mjs";
import { collections } from "./store.mjs";
const path = process.argv[2];
if (!path)
  throw Error(
    "Usage: node --env-file-if-exists=.env src/restore.mjs backups/your-backup.json",
  );
const backup = JSON.parse(readFileSync(path, "utf8"));
if (
  backup.format !== 1 ||
  !backup.state ||
  !collections.every((c) => Array.isArray(backup.state[c]))
)
  throw Error("Unsupported backup format.");
const store = await openStore(configuration());
try {
  await store.transaction((state) => {
    if (collections.some((c) => state[c].length))
      throw Error(
        "Restore is allowed only into an empty database. Existing records will not be overwritten.",
      );
    for (const collection of collections) {
      if (["sessions", "challenges", "limits"].includes(collection)) continue;
      const rows = backup.state[collection];
      if (
        rows.some((r) => !r || typeof r.id !== "string") ||
        new Set(rows.map((r) => r.id)).size !== rows.length
      )
        throw Error("Invalid records in backup.");
      state[collection] = rows;
    }
  });
  console.log(
    "Backup restored. Previous sessions and verification codes were not restored.",
  );
} finally {
  await store.close();
}
