// FR5–FR17, NFR4–NFR6, NFR9: mark workflow, privacy, corrections, finals, ranking.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, expectStatus, SEED_IDS } from "./helpers.mjs";

const S1 = SEED_IDS.semester1;
const BATCH = SEED_IDS.batch;
const COURSE = "INP3286-2026"; // offering of INP3286 (S5) for cohort 2024 in 2026–2027
const CA2 = "INP3286-2026:2";
const CA1 = "INP3286-2026:1";

async function enterAndPublishCa2(f, u, course = COURSE) {
  const assessmentId = `${course}:2`;
  await f.db.collection("marks").deleteMany({ courseId: course, assessmentId });
  const sheet = expectStatus(assert, await u.teacher.get(`/marks/sheet?courseId=${course}&assessmentId=${assessmentId}`), 200);
  const scores = sheet.rows.map((r, i) => ({ studentId: r.student.id, score: 14 + i, version: r.mark?.version ?? 0 }));
  expectStatus(assert, await u.teacher.post("/marks", { courseId: course, assessmentId, scores }), 200);
  expectStatus(assert, await u.teacher.post("/marks/submit", { courseId: course, assessmentId }), 200);
  const ids = (await u.officer.get(`/marks?status=SUBMITTED&courseId=${course}`)).data.map((m) => m.id);
  expectStatus(assert, await u.officer.patch("/marks/validate", { ids }), 200);
  expectStatus(assert, await u.officer.patch("/marks/publish", { ids }), 200);
  return ids;
}

test("students receive only their own published records, never another student's (FR8, FR9, NFR4)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const mine = expectStatus(assert, await u.student.get(`/students/me/results?semester=${S1}`), 200);
  assert.ok(mine.marks.length > 0);
  const own = await f.db.collection("marks").distinct("_id", { studentId: "amina", status: "PUBLISHED" });
  assert.ok(mine.marks.every((m) => own.includes(m.id) && m.status === "PUBLISHED"));
  assert.equal(JSON.stringify(mine).includes("passwordHash"), false);
  expectStatus(assert, await u.student.get("/students/me/results?studentId=daniel"), 403);
  expectStatus(assert, await u.student.get("/students/daniel/results"), 403);
  expectStatus(assert, await u.student.get("/students"), 403);
  expectStatus(assert, await u.student.get("/marks"), 403);
  expectStatus(assert, await u.student.post("/results/compute", { semesterId: S1 }), 403);
  // Teachers and administrators have no student-results endpoint.
  expectStatus(assert, await u.teacher.get("/students/me/results"), 403);
  expectStatus(assert, await u.admin.get("/marks"), 403);
});

test("entry → submission → validation → publication follows the state machine (FR7, FR15, Fig. 8)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  await f.db.collection("marks").deleteMany({ courseId: COURSE, assessmentId: CA2 });
  const sheet = (await u.teacher.get(`/marks/sheet?courseId=${COURSE}&assessmentId=${CA2}`)).data;
  assert.equal(sheet.rows.length, 4);
  assert.ok(sheet.rows.every((r) => r.mark === null));
  // A complete list is required before submission.
  expectStatus(assert, await u.teacher.post("/marks/submit", { courseId: COURSE, assessmentId: CA2 }), 422);
  const scores = sheet.rows.map((r, i) => ({ studentId: r.student.id, score: 15 + i }));
  const auditBefore = await f.db.collection("auditLogs").countDocuments();
  // One invalid score rejects the whole list atomically (NFR5).
  expectStatus(assert, await u.teacher.post("/marks", { courseId: COURSE, assessmentId: CA2, scores: [scores[0], { ...scores[1], score: 21 }] }), 422);
  assert.equal(await f.db.collection("marks").countDocuments({ assessmentId: CA2 }), 0);
  assert.equal(await f.db.collection("auditLogs").countDocuments(), auditBefore);
  // Partial draft, then resume (UC7, 3a).
  expectStatus(assert, await u.teacher.post("/marks", { courseId: COURSE, assessmentId: CA2, scores: scores.slice(0, 2) }), 200);
  expectStatus(assert, await u.teacher.post("/marks/submit", { courseId: COURSE, assessmentId: CA2 }), 422);
  // Stale version is refused (conflicting update).
  expectStatus(assert, await u.teacher.post("/marks", { courseId: COURSE, assessmentId: CA2, scores: [{ ...scores[0], version: 0 }] }), 409);
  const resumed = (await u.teacher.get(`/marks/sheet?courseId=${COURSE}&assessmentId=${CA2}`)).data;
  const all = resumed.rows.map((r, i) => ({ studentId: r.student.id, score: 15 + i, version: r.mark?.version ?? 0 }));
  expectStatus(assert, await u.teacher.post("/marks", { courseId: COURSE, assessmentId: CA2, scores: all }), 200);
  expectStatus(assert, await u.teacher.post("/marks/submit", { courseId: COURSE, assessmentId: CA2 }), 200);

  const ids = (await u.officer.get(`/marks?status=SUBMITTED`)).data.map((m) => m.id);
  assert.equal(ids.length, 4);
  expectStatus(assert, await u.teacher.patch("/marks/publish", { ids }), 403);
  expectStatus(assert, await u.officer.patch("/marks/publish", { ids }), 409);
  expectStatus(assert, await u.officer.patch("/marks/validate", { ids }), 200);
  const hidden = (await u.student.get(`/students/me/results?semester=${S1}`)).data.marks;
  assert.equal(hidden.some((m) => ids.includes(m.id)), false);
  expectStatus(assert, await u.officer.patch("/marks/publish", { ids }), 200);
  const visible = (await u.student.get(`/students/me/results?semester=${S1}`)).data.marks.filter((m) => ids.includes(m.id));
  assert.equal(visible.length, 1);
  assert.equal(visible[0].assessmentLabel, "Normal session");
  const me = (await u.student.get("/me")).data;
  assert.ok(me.notifications.some((n) => n.title === "New result published"));
  const log = await f.db.collection("auditLogs").findOne({ action: "MARK_PUBLISHED", resourceId: ids[0] });
  assert.equal(log.oldValue.status, "VALIDATED");
  assert.equal(log.newValue.status, "PUBLISHED");
});

test("teachers manage only their assigned courses (FR6)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  expectStatus(assert, await u.teacher.post("/marks", { courseId: "MAP3065-2026", assessmentId: "MAP3065-2026:2", scores: [{ studentId: "amina", score: 16 }] }), 403);
  expectStatus(assert, await u.teacher.get("/marks/sheet?courseId=MAP3065-2026&assessmentId=MAP3065-2026:2"), 403);
  const m = await f.db.collection("marks").findOne({ courseId: "MAP3065-2026" });
  expectStatus(assert, await u.teacher.post(`/marks/${m._id}/modification-requests`, { reason: "Recheck" }), 403);
  const courses = (await u.teacher.get("/courses")).data;
  assert.deepEqual(courses.map((c) => c.code).sort(), ["INP2133", "INP3205", "INP3286"]);
  // Score range follows the course maximum (FR7: 0 <= score <= maxScore).
  expectStatus(assert, await u.teacher.post("/marks", { courseId: COURSE, assessmentId: CA2, scores: [{ studentId: "amina", score: -1 }] }), 422);
  expectStatus(assert, await u.teacher.post("/marks", { courseId: COURSE, assessmentId: "MAP3065-2026:2", scores: [{ studentId: "amina", score: 10 }] }), 422);
});

test("a returned list comes back to the teacher with a single-use authorisation (Appendix A2)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  await f.db.collection("marks").deleteMany({ courseId: COURSE, assessmentId: CA2 });
  const sheet = (await u.teacher.get(`/marks/sheet?courseId=${COURSE}&assessmentId=${CA2}`)).data;
  const scores = sheet.rows.map((r) => ({ studentId: r.student.id, score: 12 }));
  await u.teacher.post("/marks", { courseId: COURSE, assessmentId: CA2, scores });
  await u.teacher.post("/marks/submit", { courseId: COURSE, assessmentId: CA2 });
  const ids = (await u.officer.get("/marks?status=SUBMITTED")).data.map((m) => m.id);
  expectStatus(assert, await u.officer.patch("/marks/return", { ids }), 422);
  expectStatus(assert, await u.officer.patch("/marks/return", { ids: [ids[0]], reason: "Check the script total" }), 200);
  const returned = (await u.teacher.get(`/marks/sheet?courseId=${COURSE}&assessmentId=${CA2}`)).data.rows.find((r) => r.mark?.id === ids[0]);
  assert.equal(returned.mark.status, "DRAFT");
  assert.equal(returned.authorised, true);
  const fix = [{ studentId: returned.student.id, score: 13, version: returned.mark.version }];
  expectStatus(assert, await u.teacher.post("/marks", { courseId: COURSE, assessmentId: CA2, scores: fix }), 200);
  const again = (await u.teacher.get(`/marks/sheet?courseId=${COURSE}&assessmentId=${CA2}`)).data.rows.find((r) => r.mark?.id === ids[0]);
  expectStatus(assert, await u.teacher.post("/marks", { courseId: COURSE, assessmentId: CA2, scores: [{ ...fix[0], score: 14, version: again.mark.version }] }), 403);
  expectStatus(assert, await u.teacher.post("/marks/submit", { courseId: COURSE, assessmentId: CA2 }), 200);
});

test("correction authorisations are scoped, expire after 24 h and are consumed by one correction (FR14, FR17)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const m = await f.db.collection("marks").findOne({ studentId: "amina", assessmentId: CA1 });
  expectStatus(assert, await u.teacher.patch(`/marks/${m._id}`, { score: 19, reason: "Rechecked script", version: m.version }), 403);
  expectStatus(assert, await u.teacher.post(`/marks/${m._id}/modification-requests`, { reason: "Rechecked script" }), 200);
  const adminEmail = await f.db.collection("mailOutbox").findOne({
    to: "admin@saintjeaningenieur.org",
    subject: /Teacher mark-correction request/,
  });
  assert.match(adminEmail.body, /Rechecked script/);
  assert.match(adminEmail.body, /ISJ24-LP-0142/);
  expectStatus(assert, await u.teacher.post(`/marks/${m._id}/modification-requests`, { reason: "Twice" }), 409);
  const [request] = (await u.admin.get("/modification-authorisations")).data;
  assert.equal(request.mark.student.matricule, "ISJ24-LP-0142");
  expectStatus(assert, await u.officer.patch(`/modification-authorisations/${request.id}`, { decision: "GRANTED" }), 403);
  expectStatus(assert, await u.admin.patch(`/modification-authorisations/${request.id}`, { decision: "GRANTED" }), 422);
  expectStatus(assert, await u.admin.patch(`/modification-authorisations/${request.id}`, { decision: "GRANTED", decisionReason: "The submitted script confirms the entry error." }), 200);
  const teacherDecisionMail = await f.db.collection("mailOutbox").findOne({ to: "paul.meka@saintjeaningenieur.org", subject: "Mark-correction request approved" });
  assert.match(teacherDecisionMail.body, /submitted script confirms the entry error/);
  expectStatus(assert, await u.teacher.patch(`/marks/${m._id}`, { score: 19, reason: "Rechecked script", version: m.version }), 200);
  const saved = await f.db.collection("marks").findOne({ _id: m._id });
  assert.equal(saved.status, "DRAFT");
  assert.equal(saved.score, 19);
  // Corrected mark is hidden until it is published again.
  assert.equal((await u.student.get(`/students/me/results?semester=${S1}`)).data.marks.some((x) => x.id === m._id), false);
  expectStatus(assert, await u.teacher.patch(`/marks/${m._id}`, { score: 18, reason: "Again", version: saved.version }), 403);
  const audit = await f.db.collection("auditLogs").findOne({ action: "MARK_CORRECTED", resourceId: m._id });
  assert.equal(audit.oldValue.score, m.score);
  assert.equal(audit.newValue.authorisationId, request.id);
  assert.ok(await f.db.collection("auditLogs").findOne({ action: "AUTHORISATION_USED", resourceId: request.id }));
  // A second grant expires after 24 hours.
  expectStatus(assert, await u.teacher.post(`/marks/${m._id}/modification-requests`, { reason: "Another verified correction" }), 200);
  const second = (await u.admin.get("/modification-authorisations")).data.find((r) => r.decision === "PENDING");
  await u.admin.patch(`/modification-authorisations/${second.id}`, { decision: "GRANTED", decisionReason: "The calculation was verified." });
  f.advance(86_400_001);
  const teacher = f.as((await f.login("teacher")).accessToken);
  expectStatus(assert, await teacher.patch(`/marks/${m._id}`, { score: 18, reason: "Expired", version: saved.version }), 403);
  // Denied requests grant nothing.
  expectStatus(assert, await teacher.post(`/marks/${m._id}/modification-requests`, { reason: "Third" }), 200);
  const third = (await f.as((await f.login("admin")).accessToken).get("/modification-authorisations")).data.find((r) => r.decision === "PENDING");
  const admin = f.as((await f.login("admin")).accessToken);
  expectStatus(assert, await admin.patch(`/modification-authorisations/${third.id}`, { decision: "DENIED", decisionReason: "The submitted record matches the approved script." }), 200);
  const denialMail = await f.db.collection("mailOutbox").findOne({ to: "paul.meka@saintjeaningenieur.org", subject: "Mark-correction request denied" });
  assert.match(denialMail.body, /matches the approved script/);
  expectStatus(assert, await teacher.patch(`/marks/${m._id}`, { score: 18, reason: "Denied", version: saved.version }), 403);
});

test("mark-correction requests are visible only to administrators assigned to the course programme", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const mark = await f.db.collection("marks").findOne({ studentId: "amina", assessmentId: CA1 });
  const otherProgram = expectStatus(
    assert,
    await u.admin.post("/programs", { code: "LP-OTHER", name: "Other Programme", durationYears: 3, intakes: ["2026–2027"] }),
    200,
  );
  await f.db.collection("users").updateOne({ _id: "admin" }, { $set: { managedProgramIds: [otherProgram.id] } });
  const noManager = await u.teacher.post(`/marks/${mark._id}/modification-requests`, { reason: "Verified recheck" });
  assert.equal(noManager.status, 409);
  assert.equal(noManager.data.error.code, "NO_PROGRAM_ADMINISTRATOR");

  await f.db.collection("users").updateOne({ _id: "admin" }, { $set: { managedProgramIds: ["*"] } });
  expectStatus(assert, await u.teacher.post(`/marks/${mark._id}/modification-requests`, { reason: "Verified recheck" }), 200);
  await f.db.collection("users").updateOne({ _id: "admin" }, { $set: { managedProgramIds: [otherProgram.id] } });
  const scopedAdmin = f.as((await f.login("admin")).accessToken);
  assert.deepEqual((await scopedAdmin.get("/modification-authorisations")).data, []);
  const request = await f.db.collection("markModificationAuthorisations").findOne({ markId: mark._id, decision: "PENDING" });
  expectStatus(
    assert,
    await scopedAdmin.patch(`/modification-authorisations/${request._id}`, { decision: "DENIED", decisionReason: "Outside scope" }),
    403,
  );
});

test("finals use approved weights; batch positions are private and invalidated by corrections (FR11, FR13)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  expectStatus(assert, await u.officer.post("/results/compute", { semesterId: S1, weights: { "CA 1": 50, "CA 2": 0, "Normal session": 40 } }), 422);
  expectStatus(assert, await u.officer.post("/results/compute", { semesterId: S1 }), 200);
  assert.equal((await u.student.get(`/students/me/results?semester=${S1}`)).data.finals.length, 0);
  expectStatus(assert, await u.officer.post("/results/publish", { semesterId: S1 }), 409);
  expectStatus(assert, await u.officer.post("/rankings/compute", { semesterId: S1, batchId: BATCH }), 422);
  expectStatus(assert, await u.officer.post("/results/validate", { semesterId: S1 }), 200);
  expectStatus(assert, await u.officer.post("/results/publish", { semesterId: S1 }), 200);
  const finals = (await u.student.get(`/students/me/results?semester=${S1}`)).data.finals;
  assert.equal(finals.length, 1);
  assert.ok(finals[0].finalAverage > 0 && finals[0].finalAverage <= 20);
  expectStatus(assert, await u.officer.post("/rankings/publish", { semesterId: S1, batchId: BATCH }), 409);
  expectStatus(assert, await u.officer.post("/rankings/compute", { semesterId: S1, batchId: BATCH }), 200);
  assert.equal((await u.student.get(`/students/me/position?semester=${S1}`)).data.length, 0);
  expectStatus(assert, await u.officer.post("/rankings/publish", { semesterId: S1, batchId: BATCH }), 200);
  const [position] = (await u.student.get(`/students/me/position?semester=${S1}`)).data;
  assert.equal(position.total, 4);
  assert.ok(position.position >= 1 && position.position <= 4);
  const pdf = await u.student.get(`/students/me/statement.pdf?semester=${S1}`);
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  assert.equal(pdf.data.subarray(0, 4).toString(), "%PDF");
  // A correction after publication invalidates the final mark and every position of the batch.
  const mark = (await u.student.get(`/students/me/results?semester=${S1}`)).data.marks.find((m) => m.assessmentLabel === "Medians");
  expectStatus(assert, await u.officer.patch(`/marks/${mark.id}`, { score: 11, reason: "Verified correction", version: mark.version }), 200);
  assert.equal((await f.db.collection("marks").findOne({ _id: mark.id })).status, "VALIDATED");
  const after = (await u.student.get(`/students/me/results?semester=${S1}`)).data;
  assert.equal(after.finals.length, 0);
  assert.equal((await u.student.get(`/students/me/position?semester=${S1}`)).data.length, 0);
  assert.equal((await u.other.get(`/students/me/position?semester=${S1}`)).data.length, 0);
});

test("required unpublished marks block the final calculation", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  await f.db.collection("marks").deleteMany({ courseId: COURSE, assessmentId: CA2 });
  const r = await u.officer.post("/results/compute", { semesterId: S1 });
  assert.equal(r.status, 422);
  assert.equal(r.data.error.code, "MISSING_MARK");
  await enterAndPublishCa2(f, u, COURSE);
  const still = await u.officer.post("/results/compute", { semesterId: S1 });
  assert.equal(still.status, 200);
  assert.ok(await f.db.collection("finalResults").countDocuments({ semesterId: S1 }));
});

test("an unapproved assessment plan blocks final calculation at every level", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const levelTwoCourse = await f.db.collection("courses").findOne({ semesterId: S1, level: 2 });
  assert.ok(levelTwoCourse);
  const assessment = await f.db.collection("assessments").findOne({ courseId: levelTwoCourse._id });
  assert.ok(assessment);
  await f.db.collection("assessments").updateOne(
    { _id: assessment._id },
    { $unset: { method: "", procedure: "" } },
  );
  const result = await u.officer.post("/results/compute", { semesterId: S1 });
  assert.equal(result.status, 422);
  assert.equal(result.data.error.code, "ASSESSMENT_PLAN_NOT_APPROVED");
});

test("tied final averages share competition positions 1, 1, 3, 4", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const scores = { amina: 20, daniel: 20, sarah: 15, kevin: 10 };
  for (const [studentId, score] of Object.entries(scores))
    await f.db.collection("marks").updateMany({ studentId }, { $set: { score } });
  await u.officer.post("/results/compute", { semesterId: S1 });
  await u.officer.post("/results/validate", { semesterId: S1 });
  await u.officer.post("/results/publish", { semesterId: S1 });
  expectStatus(assert, await u.officer.post("/rankings/compute", { semesterId: S1, batchId: BATCH }), 200);
  const ranks = (await u.officer.get(`/results?semesterId=${S1}&batchId=${BATCH}`)).data.map((r) => [r.studentId, r.position]);
  assert.deepEqual(Object.fromEntries(ranks), { amina: 1, daniel: 1, sarah: 3, kevin: 4 });
});

test("adding a batch member through the official import invalidates published positions", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  await u.officer.post("/results/compute", { semesterId: S1 });
  await u.officer.post("/results/validate", { semesterId: S1 });
  await u.officer.post("/results/publish", { semesterId: S1 });
  await u.officer.post("/rankings/compute", { semesterId: S1, batchId: BATCH });
  await u.officer.post("/rankings/publish", { semesterId: S1, batchId: BATCH });
  assert.equal((await u.student.get(`/students/me/position?semester=${S1}`)).data.length, 1);
  const record = { name: "New Test Student", matricule: "2425L199", email: "new.student@saintjeaningenieur.org", batch: "LP-ADDE-2024", programme: "LP-ADDE", courseIds: ["INP3286"] };
  expectStatus(assert, await u.officer.post("/students/import", { records: [record] }), 403);
  // One bad record rolls back the whole import.
  expectStatus(assert, await u.admin.post("/students/import", { records: [record, { ...record, matricule: "X1", email: "bad@gmail.com" }] }), 422);
  assert.equal(await f.db.collection("students").countDocuments(), 7);
  expectStatus(assert, await u.admin.post("/students/import", { records: [record] }), 200);
  expectStatus(assert, await u.admin.post("/students/import", { records: [record] }), 409);
  assert.equal((await u.student.get(`/students/me/position?semester=${S1}`)).data.length, 0);
  const created = await f.db.collection("students").findOne({ matricule: "2425L199" });
  assert.deepEqual(created.courseIds, [COURSE]);
});

test("academic status is published independently of account access (FR4, FR12)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  expectStatus(assert, await u.teacher.patch("/students/amina", { enrolmentStatus: "SUSPENDED" }), 403);
  // Results Officer: academic status only (Table 5).
  expectStatus(assert, await u.officer.patch("/students/amina", { name: "Changed" }), 403);
  expectStatus(assert, await u.officer.patch("/students/amina", { enrolmentStatus: "SUSPENDED" }), 200);
  const pending = (await u.student.get("/students/me/status")).data;
  assert.equal(pending.statusPublication, "DRAFT");
  assert.equal(pending.enrolmentStatus, null);
  expectStatus(assert, await u.student.get("/me"), 200);
  expectStatus(assert, await u.officer.patch("/students/amina", { statusPublished: true }), 200);
  assert.equal((await u.student.get("/students/me/status")).data.enrolmentStatus, "SUSPENDED");
});

test("academic years, semesters and courses are managed by the Administrator only (FR5, FR6)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  expectStatus(assert, await u.officer.post("/years", { label: "2027–2028" }), 403);
  const { year, semesters } = expectStatus(assert, await u.admin.post("/years", { label: "2027-2028" }), 200);
  assert.equal(year.label, "2027–2028");
  assert.equal(semesters.length, 2);
  expectStatus(assert, await u.admin.post("/years", { label: "2027–2028" }), 409);
  // A course can only be opened from the curriculum, in the right semester of the year.
  const LP313 = `${SEED_IDS.program}:LP313`;
  expectStatus(assert, await u.admin.post("/courses", { code: "INP4100", teachingUnitId: LP313, semesterId: semesters[0].id }), 422);
  expectStatus(assert, await u.admin.post("/courses", { code: "INP3246", teachingUnitId: `${SEED_IDS.program}:LP321`, semesterId: semesters[0].id }), 422);
  const course = expectStatus(assert, await u.admin.post("/courses", { code: "inp3286", teachingUnitId: LP313, semesterId: semesters[0].id }), 200);
  assert.equal(course.id, "INP3286-2027");
  assert.equal(course.coefficient, 4);
  assert.deepEqual(course.teachingUnit, { id: LP313, code: "LP313", title: "Design, Development and Security", credits: 7 });
  const listed = (await u.admin.get("/courses")).data.find((c) => c.id === course.id);
  assert.deepEqual(listed.assessments.map(({ label, type, weight }) => [label, type, weight]), [
    ["Medians", "MEDIAN", 0],
    ["Normal session", "NORMAL_SESSION", 0],
  ]);
  // Opening 2027–2028: cohort 2025 reaches L3 (S5 + S6 = 11 + 8 = 19 courses); cohort 2024 has graduated.
  expectStatus(assert, await u.officer.post(`/programs/${SEED_IDS.program}/offerings`, { yearId: year.id }), 403);
  const opened = expectStatus(assert, await u.admin.post(`/programs/${SEED_IDS.program}/offerings`, { yearId: year.id }), 200);
  assert.deepEqual(opened.cohorts, [{ cohort: "LP-ADDE-2025", level: 3, courses: 19, created: 18 }]);
  assert.equal(opened.enrolled, 3);
  const again = expectStatus(assert, await u.admin.post(`/programs/${SEED_IDS.program}/offerings`, { yearId: year.id }), 200);
  assert.equal(again.created, 0);
  const brice = await f.db.collection("students").findOne({ _id: "brice" });
  assert.ok(brice.courseIds.includes("INP3286-2027") && brice.courseIds.includes("STP3036-2027"));
  assert.ok(!(await f.db.collection("students").findOne({ _id: "amina" })).courseIds.includes("INP3286-2027"));
  expectStatus(assert, await u.admin.patch(`/courses/${course.id}`, { teacherIds: ["officer"] }), 422);
  expectStatus(assert, await u.admin.patch(`/courses/${course.id}`, { teacherIds: ["teacher"] }), 200);
  expectStatus(assert, await u.admin.patch(`/courses/${course.id}/assessments`, { weights: { "CA 1": 40, "CA 2": 10, "Normal session": 40 } }), 404);
  expectStatus(assert, await u.admin.patch(`/semesters/${semesters[0].id}/current`, {}), 200);
  const overview = (await u.student.get("/academic")).data;
  assert.equal(overview.current.semesterId, semesters[0].id);
});

test("the official programme is stored as curriculum and followed by the 2024 and 2025 cohorts", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  // Students see the programme only once the administration has made it available.
  const blocked = await u.student.get(`/programs/${SEED_IDS.program}/curriculum`);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.error.code, "PROGRAMME_NOT_PUBLISHED");
  expectStatus(assert, await u.officer.patch(`/programs/${SEED_IDS.program}/publication`, { published: true }), 403);
  expectStatus(assert, await u.admin.patch(`/programs/${SEED_IDS.program}/publication`, { published: true }), 200);
  assert.ok((await u.student.get("/me")).data.notifications.some((n) => n.title === "Your programme is available"));
  const cur = expectStatus(assert, await u.student.get(`/programs/${SEED_IDS.program}/curriculum`), 200);
  const pdf = await u.student.get(`/programs/${SEED_IDS.program}/programme.pdf`);
  assert.equal(pdf.status, 200);
  assert.equal(pdf.data.subarray(0, 4).toString(), "%PDF");
  assert.equal(cur.program.version, "02/07/2019");
  assert.deepEqual(cur.program.intakes, ["2024–2025", "2025–2026"]);
  assert.deepEqual(cur.semesters.map((s) => [s.curriculumSemester, s.level, s.credits, s.teachingUnits.length]), [
    [1, 1, 30, 4], [2, 1, 30, 4], [3, 2, 30, 4], [4, 2, 30, 4], [5, 3, 30, 5], [6, 3, 30, 4],
  ]);
  assert.deepEqual(cur.semesters.map((s) => s.hours.total), [900, 900, 900, 840, 900, 900]);
  const lp313 = cur.semesters[4].teachingUnits.find((t) => t.code === "LP313");
  assert.deepEqual(lp313.courses.map((c) => [c.code, c.coefficient]), [["INP3225", 3], ["INP3286", 4]]);
  // Each cohort follows its level: 2024 → L3 (S5, S6), 2025 → L2 (S3, S4) in 2026–2027.
  const amina = (await u.student.get("/students/me/status")).data;
  assert.equal(amina.intake, "2024–2025");
  assert.equal(amina.level, 3);
  assert.equal(amina.currentCurriculumSemester, 5);
  const brice = f.as((await f.login(["brice.nkoulou@saintjeaningenieur.org", "Student123!"])).accessToken);
  const briceStatus = (await brice.get("/students/me/status")).data;
  assert.deepEqual([briceStatus.intake, briceStatus.level, briceStatus.currentCurriculumSemester], ["2025–2026", 2, 3]);
  const briceCourses = (await brice.get(`/courses?semesterId=${S1}`)).data;
  assert.equal(briceCourses.length, 10);
  assert.ok(briceCourses.every((c) => c.curriculumSemester === 3 && c.level === 2));
  assert.deepEqual([...new Set(briceCourses.map((c) => c.teachingUnit.code))], ["LP211", "LP212", "LP213", "LP214"]);
  // History of cohort 2024: S1–S4 published with TU results and positions.
  const history = (await u.student.get("/students/me/results")).data.finals;
  assert.equal(history.length, 4);
  for (const final of history) {
    assert.equal(final.creditsTotal, 30);
    assert.ok(final.teachingUnits.length >= 4);
    assert.ok(final.teachingUnits.every((tu) => typeof tu.average === "number" && typeof tu.validated === "boolean"));
  }
  assert.equal((await u.student.get("/students/me/position")).data.length, 4);
  // Importing a cohort that does not follow the programme is refused.
  expectStatus(
    assert,
    await u.admin.post("/students/import", { records: [{ name: "Old Student", matricule: "ISJ23-0001", email: "old.student@saintjeaningenieur.org", intake: "2023–2024" }] }),
    422,
  );
});

test("final results aggregate courses by teaching unit (coefficients) and TU credits (LMD)", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  // amina: 18 in every S5 course of LP313, 6 in every other course.
  const lp313 = ["INP3225-2026", "INP3286-2026"];
  await f.db.collection("marks").updateMany({ studentId: "amina", semesterId: S1 }, { $set: { score: 6 } });
  await f.db.collection("marks").updateMany({ studentId: "amina", courseId: { $in: lp313 } }, { $set: { score: 18 } });
  expectStatus(assert, await u.officer.post("/results/compute", { semesterId: S1, batchId: BATCH }), 200);
  const final = (await u.officer.get(`/results?semesterId=${S1}&batchId=${BATCH}`)).data.find((r) => r.studentId === "amina");
  const tu = final.teachingUnits.find((x) => x.code === "LP313");
  assert.equal(tu.average, 18);
  assert.equal(tu.validated, true);
  assert.equal(tu.creditsEarned, 7);
  assert.ok(final.teachingUnits.filter((x) => x.code !== "LP313").every((x) => !x.validated && x.average === 6));
  assert.equal(final.creditsEarned, 7);
  assert.equal(final.creditsTotal, 30);
  // (18 × 7 + 6 × 23) / 30 = 8.8
  assert.equal(final.finalAverage, 8.8);
});

test("audit records are append-only and never contain passwords or tokens (FR16, NFR9)", async (t) => {
  const f = await fixture(t);
  const session = await f.login("student");
  const u = await f.users();
  await enterAndPublishCa2(f, u);
  const rows = await f.db.collection("auditLogs").find().toArray();
  const encoded = JSON.stringify(rows);
  assert.equal(encoded.includes("Student123!"), false);
  assert.equal(encoded.includes(session.accessToken), false);
  assert.equal(encoded.includes("scrypt:"), false);
  const listed = expectStatus(assert, await u.admin.get("/audit-logs?limit=5"), 200);
  assert.equal(listed.length, 5);
  expectStatus(assert, await u.admin.patch(`/audit-logs/${listed[0].id}`, { action: "X" }), 404);
  expectStatus(assert, await u.admin.del(`/audit-logs/${listed[0].id}`), 404);
});

test("students report a mark issue on their own published mark; the officer responds", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const mine = (await u.student.get(`/students/me/results?semester=${S1}`)).data.marks[0];
  const other = await f.db.collection("marks").findOne({ studentId: "daniel", status: "PUBLISHED" });
  expectStatus(assert, await u.student.post("/enquiries", { markId: other._id, message: "Not mine" }), 403);
  const { id } = expectStatus(assert, await u.student.post("/enquiries", { markId: mine.id, message: "Please recheck" }), 200);
  expectStatus(assert, await u.teacher.get("/enquiries"), 403);
  assert.equal((await u.officer.get("/enquiries")).data[0].student.matricule, "ISJ24-LP-0142");
  expectStatus(assert, await u.officer.patch(`/enquiries/${id}`, { response: "Rechecked: the mark is correct." }), 200);
  assert.ok((await u.student.get("/me")).data.notifications.some((n) => /^Your mark report \(RPT-\d{4}-[A-Z2-9]{6}\) has a response$/.test(n.title) && n.kind === "REPORT"));
  assert.equal((await u.other.get("/enquiries")).data.length, 0);
});
