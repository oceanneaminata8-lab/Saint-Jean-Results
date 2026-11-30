import { test } from "node:test";
import assert from "node:assert/strict";
import { sqliteStore } from "../src/store.mjs";
import { seed } from "../src/seed.mjs";
import { createApp } from "../src/app.mjs";
async function fixture(t) {
  const store = sqliteStore(":memory:");
  await seed(store);
  const { app } = createApp(store, {
    emailMode: "development",
    secret: "test-only-secret",
    origins: ["http://localhost:8082"],
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  t.after(async () => {
    await new Promise((r) => server.close(r));
    await store.close();
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const request = (path, method = "GET", body, headers = {}) =>
    fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { base, request, store };
}
test("web login uses HttpOnly cookies and rejects unauthorised origins and CSRF requests", async (t) => {
  const f = await fixture(t);
  const response = await f.request(
    "/auth/login",
    "POST",
    { email: "amina.ndi@institutsaintjean.org", password: "Student123!" },
    { Origin: "http://localhost:8082" },
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).token, undefined);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Strict/i);
  const session = cookie.split(";")[0];
  assert.equal(
    (await f.request("/bootstrap", "GET", undefined, { Cookie: session }))
      .status,
    200,
  );
  assert.equal(
    (await f.request("/auth/logout", "POST", {}, { Cookie: session })).status,
    403,
  );
  assert.equal(
    (
      await f.request("/bootstrap", "GET", undefined, {
        Cookie: session,
        Origin: "https://untrusted.example",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await f.request(
        "/auth/logout",
        "POST",
        {},
        { Cookie: session, Origin: "http://localhost:8082" },
      )
    ).status,
    200,
  );
  assert.equal(
    (await f.request("/bootstrap", "GET", undefined, { Cookie: session }))
      .status,
    401,
  );
});
test("student endpoints enforce ownership, role checks and private PDF statements", async (t) => {
  const f = await fixture(t);
  const login = await f.request("/auth/login", "POST", {
    email: "amina.ndi@institutsaintjean.org",
    password: "Student123!",
    client: "native",
  });
  const { token } = await login.json();
  const headers = { Authorization: `Bearer ${token}` };
  assert.equal(
    (await f.request("/students/daniel/results", "GET", undefined, headers))
      .status,
    403,
  );
  assert.equal(
    (
      await f.request(
        "/students/me/results?studentId=daniel",
        "GET",
        undefined,
        headers,
      )
    ).status,
    403,
  );
  assert.equal(
    (await f.request("/dev/mailbox", "GET", undefined, headers)).status,
    403,
  );
  assert.equal(
    (await f.request("/users/daniel/disable", "PATCH", {}, headers)).status,
    403,
  );
  const pdf = await f.request(
    "/students/me/statement.pdf?year=2026%E2%80%932027&semester=1",
    "GET",
    undefined,
    headers,
  );
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  const bytes = Buffer.from(await pdf.arrayBuffer());
  assert.equal(bytes.subarray(0, 4).toString(), "%PDF");
  assert.ok(bytes.length > 1000);
  assert.equal(
    (await f.request("/users/amina", "DELETE", {}, headers)).status,
    404,
  );
});
test("malformed JSON and unauthenticated requests fail without exposing internals", async (t) => {
  const f = await fixture(t);
  assert.equal((await f.request("/bootstrap")).status, 401);
  const bad = await fetch(f.base + "/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{bad",
  });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, "REQUEST_FAILED");
});
