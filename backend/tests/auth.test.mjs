// FR1–FR4, NFR3: authentication, JWT revocation, registration, invitations.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, expectStatus } from "./helpers.mjs";

test("login returns a JWT access token and a rotating refresh token", async (t) => {
  const f = await fixture(t);
  const session = await f.login("student");
  assert.match(session.accessToken, /^[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.equal(session.user.role, "STUDENT");
  assert.equal(JSON.stringify(session).includes("passwordHash"), false);
  expectStatus(assert, await f.as(session.accessToken).get("/me"), 200);

  const refreshed = expectStatus(assert, await f.call("POST", "/auth/refresh", { body: { refreshToken: session.refreshToken } }), 200);
  assert.notEqual(refreshed.refreshToken, session.refreshToken);
  // A refresh token can be used only once.
  expectStatus(assert, await f.call("POST", "/auth/refresh", { body: { refreshToken: session.refreshToken } }), 401);
  // Logout revokes the refresh token.
  expectStatus(assert, await f.call("POST", "/auth/logout", { body: { refreshToken: refreshed.refreshToken } }), 200);
  expectStatus(assert, await f.call("POST", "/auth/refresh", { body: { refreshToken: refreshed.refreshToken } }), 401);
});

test("access tokens expire and forged tokens are rejected", async (t) => {
  const f = await fixture(t);
  const { accessToken } = await f.login("student");
  const forged = accessToken.slice(0, -4) + (accessToken.endsWith("AAAA") ? "BBBB" : "AAAA");
  expectStatus(assert, await f.as(forged).get("/me"), 401);
  expectStatus(assert, await f.call("GET", "/me"), 401);
  f.advance(16 * 60 * 1000);
  expectStatus(assert, await f.as(accessToken).get("/me"), 401);
});

test("disabling an account revokes existing tokens immediately, even after re-enabling", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const session = await f.login("student");
  expectStatus(assert, await u.admin.patch("/users/amina/disable", {}), 200);
  expectStatus(assert, await u.student.get("/me"), 401);
  expectStatus(assert, await f.call("POST", "/auth/refresh", { body: { refreshToken: session.refreshToken } }), 401);
  expectStatus(assert, await f.call("POST", "/auth/login", { body: { email: "amina.ndi@saintjeaningenieur.org", password: "Student123!" } }), 401);
  expectStatus(assert, await u.admin.patch("/users/amina/enable", {}), 200);
  expectStatus(assert, await u.student.get("/me"), 401);
  await f.login("student");
  // The last administrator cannot disable themself; no account can be deleted.
  expectStatus(assert, await u.admin.patch("/users/admin/disable", {}), 422);
  expectStatus(assert, await u.admin.del("/users/amina"), 404);
  assert.equal(await f.db.collection("users").countDocuments(), 7);
});

test("only administrators manage accounts (RBAC, Table 5)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  for (const role of ["student", "teacher", "officer"]) {
    expectStatus(assert, await u[role].patch("/users/daniel/disable", {}), 403);
    expectStatus(assert, await u[role].get("/audit-logs"), 403);
    expectStatus(assert, await u[role].get("/dev/mailbox"), 403);
  }
  expectStatus(assert, await u.admin.get("/audit-logs"), 200);
});

test("registration requires the active matricule/email/batch pair and consumes codes once (FR2, FR3)", async (t) => {
  const f = await fixture(t);
  expectStatus(assert, await f.call("POST", "/auth/register", { body: { email: "sarah.etame@saintjeaningenieur.org", matricule: "ISJ24-LP-0144" } }), 422);
  expectStatus(assert, await f.call("POST", "/auth/register", { body: { email: "sarah.etame@saintjeaningenieur.org", matricule: "WRONG", batchYear: "2024-2025" } }), 422);
  expectStatus(assert, await f.call("POST", "/auth/register", { body: { email: "kevin.abena@saintjeaningenieur.org", matricule: "ISJ24-LP-0144", batchYear: "2024-2025" } }), 422);
  expectStatus(assert, await f.call("POST", "/auth/register", { body: { email: "sarah.etame@saintjeaningenieur.org", matricule: "ISJ24-LP-0144", batchYear: "2025-2026" } }), 422);
  const ch = expectStatus(assert, await f.call("POST", "/auth/register", { body: { email: "sarah.etame@saintjeaningenieur.org", matricule: "isj24-lp-0144", batchYear: "2024-2025" } }), 200);
  assert.match(ch.developmentCode, /^\d{6}$/);
  expectStatus(assert, await f.call("POST", "/auth/verify", { body: { challengeId: ch.challengeId, code: "000000" } }), 422);
  const verified = expectStatus(assert, await f.call("POST", "/auth/verify", { body: { challengeId: ch.challengeId, code: ch.developmentCode } }), 200);
  expectStatus(assert, await f.call("POST", "/auth/verify", { body: { challengeId: ch.challengeId, code: ch.developmentCode } }), 422);
  const activation = { challengeId: ch.challengeId, activationToken: verified.activationToken, password: "SarahTest123!" };
  expectStatus(assert, await f.call("POST", "/auth/activate", { body: activation }), 200);
  expectStatus(assert, await f.call("POST", "/auth/activate", { body: { ...activation, password: "Another123!" } }), 422);
  const logged = await f.login(["sarah.etame@saintjeaningenieur.org", "SarahTest123!"]);
  assert.equal(logged.user.role, "STUDENT");
  assert.equal(logged.user.studentId, "sarah");
  // A second registration for the same record is refused.
  expectStatus(assert, await f.call("POST", "/auth/register", { body: { email: "sarah.etame@saintjeaningenieur.org", matricule: "ISJ24-LP-0144", batchYear: "2024-2025" } }), 422);
});

test("verification locks after five wrong codes and expires after ten minutes", async (t) => {
  const f = await fixture(t);
  const ch = (await f.call("POST", "/auth/register", { body: { email: "kevin.abena@saintjeaningenieur.org", matricule: "ISJ24-LP-0145", batchYear: "2024-2025" } })).data;
  for (let i = 0; i < 5; i++)
    expectStatus(assert, await f.call("POST", "/auth/verify", { body: { challengeId: ch.challengeId, code: "000000" } }), 422);
  expectStatus(assert, await f.call("POST", "/auth/verify", { body: { challengeId: ch.challengeId, code: ch.developmentCode } }), 422);
  f.advance(61_000);
  const again = (await f.call("POST", "/auth/register", { body: { email: "kevin.abena@saintjeaningenieur.org", matricule: "ISJ24-LP-0145", batchYear: "2024-2025" } })).data;
  f.advance(600_001);
  expectStatus(assert, await f.call("POST", "/auth/verify", { body: { challengeId: again.challengeId, code: again.developmentCode } }), 422);
});

test("password reset consumes the grant and revokes every existing session", async (t) => {
  const f = await fixture(t);
  const old = await f.login("student");
  const ch = (await f.call("POST", "/auth/forgot-password", { body: { email: "amina.ndi@saintjeaningenieur.org" } })).data;
  const v = (await f.call("POST", "/auth/verify", { body: { challengeId: ch.challengeId, code: ch.developmentCode } })).data;
  expectStatus(assert, await f.call("POST", "/auth/activate", { body: { challengeId: ch.challengeId, activationToken: v.activationToken, password: "ChangedStudent123!" } }), 200);
  expectStatus(assert, await f.as(old.accessToken).get("/me"), 401);
  expectStatus(assert, await f.call("POST", "/auth/refresh", { body: { refreshToken: old.refreshToken } }), 401);
  expectStatus(assert, await f.call("POST", "/auth/login", { body: { email: "amina.ndi@saintjeaningenieur.org", password: "Student123!" } }), 401);
  await f.login(["amina.ndi@saintjeaningenieur.org", "ChangedStudent123!"]);
  // Unknown accounts receive the same neutral answer, without a code.
  const unknown = expectStatus(assert, await f.call("POST", "/auth/forgot-password", { body: { email: "nobody@saintjeaningenieur.org" } }), 200);
  assert.equal(unknown.developmentCode, undefined);
});

test("failed logins are rate limited persistently", async (t) => {
  const f = await fixture(t, { rateLimit: 2 });
  const body = { email: "unknown@saintjeaningenieur.org", password: "Wrong123!" };
  expectStatus(assert, await f.call("POST", "/auth/login", { body }), 401);
  expectStatus(assert, await f.call("POST", "/auth/login", { body }), 401);
  expectStatus(assert, await f.call("POST", "/auth/login", { body }), 429);
});

test("administrators invite staff; the owner verifies the email and chooses the password", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const record = { name: "Test lecturer", email: "lecturer@saintjeaningenieur.org", role: "TEACHER" };
  expectStatus(assert, await u.student.post("/staff/invite", record), 403);
  expectStatus(assert, await u.admin.post("/staff/invite", { ...record, email: "x@gmail.com" }), 422);
  const { id } = expectStatus(assert, await u.admin.post("/staff/invite", record), 200);
  expectStatus(assert, await u.admin.patch(`/users/${id}/enable`, {}), 422);
  const ch = (await f.call("POST", "/auth/invitation", { body: { email: record.email } })).data;
  const v = (await f.call("POST", "/auth/verify", { body: { challengeId: ch.challengeId, code: ch.developmentCode } })).data;
  expectStatus(assert, await f.call("POST", "/auth/activate", { body: { challengeId: ch.challengeId, activationToken: v.activationToken, password: "NewLecturer123!", role: "ADMIN" } }), 200);
  const logged = await f.login([record.email, "NewLecturer123!"]);
  assert.equal(logged.user.role, "TEACHER");
  expectStatus(assert, await u.admin.patch(`/users/${id}/disable`, {}), 200);
  f.advance(61_000);
  const unavailable = (await f.call("POST", "/auth/invitation", { body: { email: record.email } })).data;
  assert.equal(unavailable.developmentCode, undefined);
});

test("malformed JSON, non-JSON bodies and NoSQL operator payloads are rejected", async (t) => {
  const f = await fixture(t);
  const bad = await f.call("POST", "/auth/login", { body: "{bad" });
  assert.equal(bad.status, 400);
  assert.equal(bad.data.error.code, "REQUEST_FAILED");
  expectStatus(assert, await f.call("POST", "/auth/login", { body: { email: { $ne: "" }, password: { $ne: "" } } }), 422);
  expectStatus(assert, await f.call("POST", "/auth/refresh", { body: { refreshToken: { $gt: "" } } }), 422);
  const { accessToken } = await f.login("student");
  expectStatus(assert, await f.as(accessToken).get("/students/me/results?semester[$ne]=x"), 422);
  expectStatus(assert, await f.call("GET", "/me", { headers: { Origin: "https://untrusted.example" } }), 403);
});
