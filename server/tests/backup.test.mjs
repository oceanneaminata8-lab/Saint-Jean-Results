import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { sqliteStore } from "../src/store.mjs";
import { seed } from "../src/seed.mjs";
import { ResultsService } from "../src/service.mjs";
import { writeBackup } from "../src/backup-lib.mjs";
test("backup restores into an empty database, preserves records and omits sessions", async () => {
  const temp = mkdtempSync(join(tmpdir(), "sj-backup-test-"));
  const original = process.cwd();
  const source = sqliteStore(join(temp, "source.sqlite"));
  let destination;
  try {
    await seed(source);
    const service = new ResultsService(source);
    await service.login(
      { email: "amina.ndi@institutsaintjean.org", password: "Student123!" },
      "test",
    );
    process.chdir(temp);
    const path = resolve(await writeBackup(source));
    const backup = JSON.parse(readFileSync(path, "utf8"));
    assert.equal(backup.state.users.length, 5);
    assert.equal(backup.state.sessions.length, 0);
    assert.equal(backup.state.challenges.length, 0);
    const database = join(temp, "restored.sqlite");
    const cli = fileURLToPath(new URL("../src/restore.mjs", import.meta.url));
    const options = {
      cwd: temp,
      encoding: "utf8",
      env: {
        ...process.env,
        NODE_ENV: "development",
        DATABASE: "sqlite",
        SQLITE_PATH: database,
        EMAIL_MODE: "development",
        AUTH_SECRET: "test-backup-only-secret-1234567890",
      },
    };
    const restore = spawnSync(process.execPath, [cli, path], options);
    assert.equal(restore.status, 0, restore.stderr);
    destination = sqliteStore(database);
    assert.equal((await destination.read()).students.length, 4);
    assert.deepEqual((await destination.read()).audit, backup.state.audit);
    await destination.close();
    destination = null;
    const refused = spawnSync(process.execPath, [cli, path], options);
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /empty database/);
  } finally {
    process.chdir(original);
    if (destination) await destination.close();
    await source.close();
    assert.ok(resolve(temp).startsWith(resolve(tmpdir()) + sep));
    rmSync(temp, { recursive: true, force: true });
  }
});
