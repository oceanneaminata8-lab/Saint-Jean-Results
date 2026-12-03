// Daily JSON (Extended JSON) backups of the data collections (NFR5). Tokens,
// verification codes and rate-limit counters are not backed up.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { BSON } from "mongodb";
import { DATA_COLLECTIONS } from "../database/schema/index.mjs";

export async function writeBackup(ctx, dir = "backups") {
  if (!(await ctx.repos.users.count())) return null;
  const collections = {};
  for (const name of DATA_COLLECTIONS) collections[name] = await ctx.db.collection(name).find().toArray();
  mkdirSync(dir, { recursive: true });
  const path = `${dir}/results-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(path, BSON.EJSON.stringify({ format: 3, createdAt: new Date(), collections }, null, 2, { relaxed: false }), {
    mode: 0o600,
    flag: "wx",
  });
  return path;
}

export async function restoreBackup(ctx, path) {
  const backup = BSON.EJSON.parse(readFileSync(path, "utf8"));
  // Format 3: programme/curriculum/cohort data model. Older backups use another document shape.
  if (backup.format !== 3 || !backup.collections)
    throw Error(backup.format === 2 ? "This backup predates the programme data model (format 2) and cannot be restored into this version." : "Unsupported backup format.");
  for (const name of DATA_COLLECTIONS)
    if (await ctx.db.collection(name).countDocuments())
      throw Error("Restore is allowed only into an empty database. Existing records will not be overwritten.");
  await ctx.tx(async (session) => {
    for (const name of DATA_COLLECTIONS) {
      const rows = backup.collections[name] ?? [];
      if (!Array.isArray(rows) || rows.some((r) => !r || typeof r._id !== "string")) throw Error("Invalid records in backup.");
      if (rows.length) await ctx.db.collection(name).insertMany(rows, { session });
    }
  });
}
