// Drives the Saint Jean API end to end on a throwaway in-memory MongoDB (never touches backend/.env or the real DB).
//   node .claude/skills/run-saint-jean-results/driver.mjs           -> run the sign-up flow, print PASS/FAIL
//   node .claude/skills/run-saint-jean-results/driver.mjs --serve   -> same, then keep the seeded API on :4100
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const backend = join(import.meta.dirname, "../../../backend");
const req = createRequire(join(backend, "package.json"));
const load = (spec) => import(pathToFileURL(req.resolve(spec)).href);
const src = (p) => import(pathToFileURL(join(backend, "src", p)).href);

const { MongoMemoryReplSet } = await load("mongodb-memory-server");
const { MongoClient } = await load("mongodb");
const { ensureSchema } = await src("infrastructure/database/schema/index.mjs");
const { createContext } = await src("container.mjs");
const { createApp } = await src("interfaces/http/app.mjs");
const { seed } = await src("interfaces/cli/development-seed.mjs");

const repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" }, instanceOpts: [{ launchTimeout: 120_000 }] });
const client = await new MongoClient(repl.getUri()).connect();
const db = client.db(`run_${randomBytes(4).toString("hex")}`);
await ensureSchema(db);
const config = { production: false, emailMode: "development", secret: "driver-only-secret-that-is-long-enough-123", accessTokenMinutes: 15, refreshTokenDays: 30, rateLimit: 100, origins: ["http://localhost:8081"] };
const ctx = createContext({ client, db, config });
await seed(ctx);
const port = process.argv.includes("--serve") ? 4100 : 0;
const server = await new Promise((r) => { const s = createApp(ctx).listen(port, "127.0.0.1", () => r(s)); });
const base = `http://127.0.0.1:${server.address().port}/api`;

const call = async (method, path, body, token) => {
  const r = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => null) };
};
let failed = 0;
const check = (label, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${label} ${ok ? "" : extra}`); failed += !ok; };

console.log("API", base, (await call("GET", "/health")).data);
const admin = (await call("POST", "/auth/login", { email: "admin@saintjeaningenieur.org", password: "Admin123!" })).data;
const imp = await call("POST", "/students/import", { records: [{ matricule: "2526L001", name: "Jean Paul Mbarga Ekotto", intake: "2025–2026" }] }, admin.accessToken);
check("admin adds a student record without email", imp.status === 200, JSON.stringify(imp.data));

const who = { email: "jean.paul@example.org", matricule: "2526L001", name: "MBARGA EKOTTO jean-paul", batchYear: "2025–2026", section: "FRANCOPHONE" };
check("wrong name is refused", (await call("POST", "/auth/register", { ...who, name: "Someone Else" })).status === 422);
const ch = await call("POST", "/auth/register", who);
check("matching name + matricule gets a code", ch.status === 200 && /^\d{6}$/.test(ch.data.developmentCode), JSON.stringify(ch.data));
const v = await call("POST", "/auth/verify", { challengeId: ch.data.challengeId, code: ch.data.developmentCode });
const act = await call("POST", "/auth/activate", { challengeId: ch.data.challengeId, activationToken: v.data.activationToken, password: "DriverTest123!" });
check("code verified and account activated", v.status === 200 && act.status === 200, JSON.stringify(act.data));
const login = await call("POST", "/auth/login", { email: who.email, password: "DriverTest123!" });
check("student signs in with the verified email", login.status === 200 && login.data.user.role === "STUDENT");
const rec = await db.collection("students").findOne({ matricule: "2526L001" });
check("verified email now stored on the record", rec.email === who.email, String(rec.email));

if (process.argv.includes("--serve")) console.log(`Serving seeded API at ${base} (Ctrl-C / kill to stop). Accounts: admin@saintjeaningenieur.org / Admin123!`);
else { server.close(); await client.close(); await repl.stop(); process.exit(failed ? 1 : 0); }
