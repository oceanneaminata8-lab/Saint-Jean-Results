// NFR5: backups restore into an empty database only and omit tokens and codes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BSON } from "mongodb";
import { fixture } from "./helpers.mjs";
import { writeBackup, restoreBackup } from "../src/infrastructure/backup/backup.mjs";

test("backup restores into an empty database, preserves records and omits secrets in transit", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sj-backup-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const source = await fixture(t);
  await source.login("student");
  const path = await writeBackup(source.ctx, dir);
  const backup = BSON.EJSON.parse(readFileSync(path, "utf8"));
  assert.equal(backup.collections.users.length, 7);
  assert.equal(backup.collections.refreshTokens, undefined);
  assert.equal(backup.collections.verificationChallenges, undefined);

  const target = await fixture(t, { seeded: false });
  await restoreBackup(target.ctx, path);
  assert.equal(await target.db.collection("students").countDocuments(), 7);
  const audit = await target.db.collection("auditLogs").find().sort({ _id: 1 }).toArray();
  assert.deepEqual(audit, backup.collections.auditLogs.sort((a, b) => a._id.localeCompare(b._id)));
  assert.ok((await target.db.collection("marks").findOne()).enteredAt instanceof Date);
  await target.login("student");
  await assert.rejects(() => restoreBackup(target.ctx, path), /empty database/);
});
