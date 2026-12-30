// Test fixture: an in-memory MongoDB replica set (transactions supported), a
// fresh database per test, the seeded fictional data and a running HTTP API.
import { after } from "node:test";
import { randomBytes } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { MongoClient } from "mongodb";
import { ensureSchema } from "../src/infrastructure/database/schema/index.mjs";
import { createContext } from "../src/container.mjs";
import { createApp } from "../src/interfaces/http/app.mjs";
import { seed, SEED_IDS } from "../src/interfaces/cli/development-seed.mjs";

let replSet;
let client;
after(async () => {
  await client?.close();
  await replSet?.stop();
});

export const ACCOUNTS = {
  student: ["amina.ndi@saintjeaningenieur.org", "Student123!"],
  other: ["daniel.foba@saintjeaningenieur.org", "Student123!"],
  teacher: ["paul.meka@saintjeaningenieur.org", "Teacher123!"],
  officer: ["results@saintjeaningenieur.org", "Officer123!"],
  admin: ["admin@saintjeaningenieur.org", "Admin123!"],
  courseAdmin: ["courses@saintjeaningenieur.org", "Course123!"],
};
export { SEED_IDS };

export async function fixture(t, { rateLimit = 100, seeded = true } = {}) {
  if (!replSet) {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger" },
      instanceOpts: [{ launchTimeout: 120_000 }],
    });
    client = new MongoClient(replSet.getUri());
    await client.connect();
  }
  const db = client.db(`test_${randomBytes(6).toString("hex")}`);
  await ensureSchema(db);
  let now = Date.now();
  const config = {
    production: false,
    emailMode: "development",
    secret: "test-only-secret-that-is-long-enough-123",
    accessTokenMinutes: 15,
    refreshTokenDays: 30,
    rateLimit,
    origins: ["http://localhost:8081"],
  };
  const ctx = createContext({ client, db, config, clock: () => now });
  if (seeded) await seed(ctx);
  const server = await new Promise((resolve) => {
    const s = createApp(ctx).listen(0, "127.0.0.1", () => resolve(s));
  });
  t.after(async () => {
    await new Promise((r) => server.close(r));
    await db.dropDatabase();
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  async function call(method, path, { token, body, headers = {} } = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body) } : {}),
    });
    const type = response.headers.get("content-type") || "";
    const data = type.includes("json") ? await response.json() : Buffer.from(await response.arrayBuffer());
    return { status: response.status, data, headers: response.headers };
  }

  async function login(name) {
    const [email, password] = ACCOUNTS[name] || name;
    const r = await call("POST", "/auth/login", { body: { email, password } });
    if (r.status !== 200) throw Error(`login ${name} failed: ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  }

  // Returns a client bound to one account: as.get("/me"), as.post(...), ...
  function as(token) {
    const bound = (method) => (path, body) => call(method, path, { token, body });
    return { token, get: bound("GET"), post: bound("POST"), patch: bound("PATCH"), del: bound("DELETE") };
  }

  async function users() {
    const out = {};
    for (const name of Object.keys(ACCOUNTS)) out[name] = as((await login(name)).accessToken);
    return out;
  }

  return {
    ctx,
    db,
    call,
    login,
    as,
    users,
    advance: (ms) => (now += ms),
  };
}

// Assertion helper: expect an HTTP status, return the body.
export function expectStatus(assert, response, status) {
  assert.equal(response.status, status, JSON.stringify(response.data));
  return response.data;
}
