import { configuration, openStore } from "./config.mjs";
import { writeBackup } from "./backup-lib.mjs";
const store = await openStore(configuration());
const path = await writeBackup(store);
await store.close();
console.log(path ? `Backup saved: ${path}` : "No user records to back up.");
