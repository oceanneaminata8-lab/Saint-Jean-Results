// Administrators limited to programmes, levels and batches; push notifications to phones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, expectStatus, SEED_IDS } from "./helpers.mjs";
import { deliverPush } from "../src/infrastructure/push/push.mjs";

test("an administrator limited to a level or a batch reaches only its students, courses, reports and attestations", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const set = (scope) => f.db.collection("users").updateOne({ _id: "admin" }, { $set: { managedLevels: [], managedBatchIds: [], ...scope } });
  const brice = await f.db.collection("students").findOne({ name: /nkoulou/i });
  assert.notEqual(brice.batchId, SEED_IDS.batch);
  const final = await f.db.collection("finalResults").findOne({ batchId: SEED_IDS.batch, rankingStatus: "PUBLISHED" });
  const klass = { semesterId: final.semesterId, batchId: SEED_IDS.batch };
  expectStatus(assert, await u.officer.post("/attestations/issue", klass), 200);
  const [attestation] = (await u.officer.get(`/attestations?semesterId=${klass.semesterId}&batchId=${klass.batchId}`)).data;
  expectStatus(assert, await u.student.post("/enquiries", { category: "RECORD", message: "My name is misspelt" }), 200);
  const report = (await u.admin.get("/enquiries")).data[0];

  const mark = await f.db.collection("marks").findOne({ studentId: "amina", status: "PUBLISHED" });
  expectStatus(assert, await u.officer.patch(`/marks/${mark._id}`, { score: 11, reason: "Verified", version: mark.version }), 200);
  expectStatus(assert, await u.officer.patch(`/students/${brice._id}`, { statusPublished: true }), 200);
  const trail = async () => (await u.admin.get("/audit-logs?limit=500")).data;
  assert.ok((await trail()).some((a) => a.action === "MARK_CORRECTED"));

  // Brice's cohort (2025) is at level 2 in 2026–2027; Amina's (2024) at level 3.
  for (const scope of [{ managedLevels: [2] }, { managedBatchIds: [brice.batchId] }]) {
    await set(scope);
    const students = expectStatus(assert, await u.admin.get("/students"), 200);
    assert.ok(students.length > 0 && students.every((s) => s.batchId === brice.batchId));
    assert.deepEqual((await u.admin.get("/academic")).data.batches.map((b) => b.id), [brice.batchId]);
    assert.ok((await u.admin.get("/users?role=STUDENT")).data.every((x) => students.some((s) => s.id === x.studentId)));
    expectStatus(assert, await u.admin.get(`/students?batchId=${SEED_IDS.batch}`), 403);
    expectStatus(assert, await u.admin.patch("/students/amina", { name: "Changed" }), 403);
    expectStatus(assert, await u.admin.patch(`/students/${brice._id}`, { batchId: SEED_IDS.batch }), 403);
    expectStatus(assert, await u.admin.get("/students/amina/transcripts"), 403);
    expectStatus(assert, await u.admin.get(`/students/amina/transcript.pdf?semester=${klass.semesterId}`), 403);
    expectStatus(assert, await u.admin.get(`/students/${brice._id}/transcripts`), 200);
    const amina = await f.db.collection("users").findOne({ studentId: "amina" });
    expectStatus(assert, await u.admin.patch(`/users/${amina._id}/disable`, {}), 403);
    // Audit trail: Brice's record, nothing about Amina's class, still their own actions.
    const entries = await trail();
    assert.ok(entries.some((a) => a.resourceId === brice._id));
    assert.ok(!entries.some((a) => ["MARK_CORRECTED", "RANK_ATTESTATIONS_ISSUED", "STUDENT_REPORT_FILED"].includes(a.action)));
    assert.ok(entries.some((a) => a.action === "SIGNED_IN" && a.userId === "admin"));
    // Courses
    const courses = (await u.admin.get("/courses")).data;
    assert.ok(courses.length > 0 && courses.every((c) => c.level === 2 || c.batchIds.includes(brice.batchId)));
    expectStatus(assert, await u.admin.patch("/courses/INP3286-2026", { title: "Changed" }), 403);
    expectStatus(assert, await u.admin.patch(`/programs/${SEED_IDS.program}/publication`, { published: false }), 403);
    // Attestations and reports of another class
    expectStatus(assert, await u.admin.get(`/attestations?semesterId=${klass.semesterId}&batchId=${klass.batchId}`), 403);
    expectStatus(assert, await u.admin.post("/attestations/issue", klass), 403);
    expectStatus(assert, await u.admin.get(`/attestations/${attestation.id}/pdf`), 403);
    expectStatus(assert, await u.admin.patch("/attestations/sign", { ids: [attestation.id], signatoryTitle: "Director" }), 403);
    assert.equal((await u.admin.get("/attestations/awaiting-signature")).data.count, 0);
    assert.equal((await u.admin.get("/enquiries")).data.length, 0);
    expectStatus(assert, await u.admin.patch(`/enquiries/${report.id}`, { response: "Done" }), 404);
  }

  // A limited administrator passes on their own limits, never wider ones.
  await set({ managedLevels: [2] });
  const invite = (n, scope) =>
    u.admin.post("/staff/invite", { name: "New Admin", email: `new${n}@saintjeaningenieur.org`, role: "ADMIN", managedProgramIds: [SEED_IDS.program], ...scope });
  expectStatus(assert, await invite(1, {}), 403);
  expectStatus(assert, await invite(1, { managedLevels: [2, 3] }), 403);
  const { id } = expectStatus(assert, await invite(1, { managedLevels: [2] }), 200);
  await set({});
  expectStatus(assert, await u.admin.patch(`/users/${id}/programs`, { managedProgramIds: [SEED_IDS.program], managedBatchIds: ["unknown"] }), 422);
  // A client that sends programmes only keeps the limits already set.
  expectStatus(assert, await u.admin.patch(`/users/${id}/programs`, { managedProgramIds: [SEED_IDS.program] }), 200);
  const saved = (await u.admin.get("/users?role=ADMIN")).data.find((x) => x.id === id);
  assert.deepEqual([saved.managedLevels, saved.managedBatchIds], [[2], []]);
  expectStatus(assert, await u.admin.get("/students/amina/transcripts"), 200);
});

test("an administrator limited to another programme cannot reach a class's attestations", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const final = await f.db.collection("finalResults").findOne({ batchId: SEED_IDS.batch, rankingStatus: "PUBLISHED" });
  await f.db.collection("users").updateOne({ _id: "admin" }, { $set: { managedProgramIds: ["elsewhere"] } });
  expectStatus(assert, await u.admin.post("/attestations/issue", { semesterId: final.semesterId, batchId: SEED_IDS.batch }), 403);
  expectStatus(assert, await u.admin.get(`/attestations?semesterId=${final.semesterId}&batchId=${SEED_IDS.batch}`), 403);
});

test("push notifications carry the title only, forget dead phones and stop at sign-out", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const token = "ExponentPushToken[abc-123]";
  const tokens = async () => (await f.db.collection("users").findOne({ studentId: "amina" })).pushTokens;
  expectStatus(assert, await u.student.post("/me/push-token", { token: "https://example.com" }), 422);
  // The phone follows the last account signed in on it.
  expectStatus(assert, await u.other.post("/me/push-token", { token }), 200);
  expectStatus(assert, await u.student.post("/me/push-token", { token }), 200);
  assert.deepEqual((await f.db.collection("users").findOne({ studentId: "daniel" })).pushTokens, []);
  assert.deepEqual(await tokens(), [token]);

  const add = (_id) =>
    f.ctx.repos.notifications.insert({ _id, studentId: "amina", title: "Result published", body: "rank 3/40", read: false, push: "PENDING" });
  await f.db.collection("notifications").updateMany({}, { $set: { push: "DONE" } });
  const sent = [];
  const service = (ticket) => async (_, { body }) => {
    sent.push(...JSON.parse(body));
    return { ok: true, json: async () => ({ data: [ticket] }) };
  };
  await add("n1");
  await assert.rejects(deliverPush(f.ctx, async () => ({ ok: false, status: 503 })));
  assert.equal((await f.db.collection("notifications").findOne({ _id: "n1" })).push, "PENDING");
  await deliverPush(f.ctx, service({ status: "ok" }));
  await deliverPush(f.ctx, service({ status: "ok" }));
  assert.equal(sent.length, 1);
  assert.deepEqual([sent[0].to, sent[0].title], [token, "Result published"]);
  assert.ok(!JSON.stringify(sent).includes("3/40"));
  await add("n2");
  await deliverPush(f.ctx, service({ status: "error", details: { error: "DeviceNotRegistered" } }));
  assert.deepEqual(await tokens(), []);

  expectStatus(assert, await u.student.post("/me/push-token", { token }), 200);
  expectStatus(assert, await u.student.post("/me/push-token", { token, enabled: false }), 200);
  assert.deepEqual(await tokens(), []);
});
