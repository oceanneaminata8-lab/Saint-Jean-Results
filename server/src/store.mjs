import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

export const collections = [
  "users",
  "students",
  "courses",
  "marks",
  "sessions",
  "challenges",
  "permits",
  "audit",
  "notifications",
  "finals",
  "rankings",
  "settings",
  "issues",
  "mail",
  "limits",
];
export const emptyState = () =>
  Object.fromEntries(collections.map((k) => [k, []]));
export class Store {
  constructor(adapter) {
    this.adapter = adapter;
    this.queue = Promise.resolve();
  }
  async read() {
    await this.queue;
    return (await this.adapter.load()).state;
  }
  transaction(action) {
    const task = this.queue.then(async () => {
      const { state: before, revision } = await this.adapter.load();
      const state = structuredClone(before);
      const result = await action(state);
      for (const entry of before.audit)
        if (
          JSON.stringify(state.audit.find((a) => a.id === entry.id)) !==
          JSON.stringify(entry)
        )
          throw Error("Audit records are immutable.");
      for (const user of before.users)
        if (!state.users.some((u) => u.id === user.id))
          throw Error("Accounts cannot be deleted.");
      await this.adapter.save(before, state, revision);
      return structuredClone(result ?? null);
    });
    this.queue = task.catch(() => {});
    return task;
  }
  async close() {
    await this.queue;
    await this.adapter.close();
  }
}
export function sqliteStore(path) {
  if (path !== ":memory:")
    mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path, { timeout: 5000 });
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS records(collection TEXT NOT NULL,id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(collection,id)); CREATE TABLE IF NOT EXISTS metadata(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL); INSERT OR IGNORE INTO metadata VALUES(1,0);",
  );
  const get = db.prepare("SELECT collection,data FROM records");
  const upsert = db.prepare(
    "INSERT INTO records VALUES(?,?,?) ON CONFLICT(collection,id) DO UPDATE SET data=excluded.data",
  );
  const remove = db.prepare("DELETE FROM records WHERE collection=? AND id=?");
  return new Store({
    async load() {
      db.exec("BEGIN");
      try {
        const state = emptyState();
        for (const row of get.all())
          if (state[row.collection])
            state[row.collection].push(JSON.parse(row.data));
        const revision = Number(
          db.prepare("SELECT revision FROM metadata WHERE id=1").get().revision,
        );
        db.exec("COMMIT");
        return { state, revision };
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    async save(before, after, revision) {
      db.exec("BEGIN IMMEDIATE");
      try {
        if (
          Number(
            db.prepare("SELECT revision FROM metadata WHERE id=1").get()
              .revision,
          ) !== revision
        )
          throw Error("Database changed concurrently; retry the request.");
        for (const collection of collections) {
          const old = new Map(
            before[collection].map((x) => [x.id, JSON.stringify(x)]),
          );
          for (const row of after[collection]) {
            const data = JSON.stringify(row);
            if (old.get(row.id) !== data) upsert.run(collection, row.id, data);
            old.delete(row.id);
          }
          for (const id of old.keys()) remove.run(collection, id);
        }
        db.prepare("UPDATE metadata SET revision=revision+1 WHERE id=1").run();
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    close: () => db.close(),
  });
}
export async function mongoStore(uri, name) {
  const { MongoClient } = await import("mongodb");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const db = client.db(name);
  for (const name of collections)
    await db.collection(name).createIndex({ id: 1 }, { unique: true });
  await db
    .collection("metadata")
    .updateOne(
      { _id: "revision" },
      { $setOnInsert: { value: 0 } },
      { upsert: true },
    );
  return new Store({
    async load() {
      const session = client.startSession();
      let result;
      try {
        await session.withTransaction(
          async () => {
            const state = emptyState();
            for (const name of collections)
              state[name] = await db
                .collection(name)
                .find({}, { session, projection: { _id: 0 } })
                .toArray();
            const revision = (
              await db
                .collection("metadata")
                .findOne({ _id: "revision" }, { session })
            ).value;
            result = { state, revision };
          },
          { readConcern: { level: "snapshot" } },
        );
        return result;
      } finally {
        await session.endSession();
      }
    },
    async save(before, after, revision) {
      const session = client.startSession();
      try {
        await session.withTransaction(async () => {
          const checked = await db
            .collection("metadata")
            .updateOne(
              { _id: "revision", value: revision },
              { $inc: { value: 1 } },
              { session },
            );
          if (!checked.matchedCount)
            throw Error("Database changed concurrently; retry the request.");
          for (const name of collections) {
            const old = new Map(
              before[name].map((x) => [x.id, JSON.stringify(x)]),
            );
            const changes = [];
            for (const row of after[name]) {
              if (old.get(row.id) !== JSON.stringify(row))
                changes.push({
                  replaceOne: {
                    filter: { id: row.id },
                    replacement: row,
                    upsert: true,
                  },
                });
              old.delete(row.id);
            }
            for (const id of old.keys())
              changes.push({ deleteOne: { filter: { id } } });
            if (changes.length)
              await db.collection(name).bulkWrite(changes, { session });
          }
        });
      } finally {
        await session.endSession();
      }
    },
    close: () => client.close(),
  });
}
