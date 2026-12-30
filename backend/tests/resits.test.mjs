// Resit session: opened by the officer, entered by the teacher for the admitted students only,
// replacing the Normal Session mark; then the transcript the administration opens, with its discipline penalty.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, expectStatus, SEED_IDS } from "./helpers.mjs";
import { courseMark, resitCourses } from "../src/domain/results/finalMark.mjs";

const S1 = SEED_IDS.semester1;
const BATCH = SEED_IDS.batch;
const COURSE = "INP3286-2026";
const RESIT = `${COURSE}:resit`;

test("a resit mark replaces the Normal Session mark once published, higher or lower", () => {
  const student = { _id: "s", matricule: "M" };
  const course = { _id: "c", code: "C", title: "T", coefficient: 2, maxScore: 20 };
  const assessments = [
    { _id: "ca", type: "CA", label: "CA", weight: 30 },
    { _id: "ns", type: "NORMAL_SESSION", label: "NS", weight: 70 },
    { _id: "r", type: "RESIT", label: "Resit", weight: 0 },
  ];
  const mark = (assessmentId, score, status = "PUBLISHED") => ({ _id: assessmentId, studentId: "s", assessmentId, score, status, version: 1 });
  const result = (resit) => courseMark({ student, course, assessments, marks: [mark("ca", 10), mark("ns", 5), ...(resit ? [resit] : [])] });
  assert.equal(result().summary.score, 6.5);
  assert.equal(result(mark("r", 15, "SUBMITTED")).summary.score, 6.5);
  const better = result(mark("r", 15));
  assert.equal(better.summary.score, 13.5);
  assert.equal(better.summary.session, "RESIT");
  const worse = result(mark("r", 2));
  assert.equal(worse.summary.score, 4.4);
  assert.equal(worse.summary.session, "RESIT");
  const absent = result({ ...mark("r", null), absent: true });
  assert.equal(absent.summary.score, 6.5);
  assert.equal(absent.summary.session, undefined);
  assert.equal(absent.inputs.length, 3);
  assert.equal(worse.inputs.length, 3); // a later correction of the resit still invalidates the result
  const unit = (validated) => ({ teachingUnits: [{ validated, courses: [{ courseId: "a", score: 8 }, { courseId: "b", score: 12 }] }] });
  assert.deepEqual(resitCourses(unit(false)), ["a"]);
  assert.deepEqual(resitCourses(unit(true)), []);
});

test("resit session, end to end, up to the transcript of the administration", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const publishFinals = async () => {
    for (const step of ["compute", "validate", "publish"]) expectStatus(assert, await u.officer.post(`/results/${step}`, { semesterId: S1, batchId: BATCH }), 200);
  };
  const final = () => f.db.collection("finalResults").findOne({ _id: `amina:${S1}` });
  // Amina fails the teaching unit of the course; the others keep comfortable marks.
  const unit = (await f.db.collection("courses").findOne({ _id: COURSE })).teachingUnit.id;
  const unitCourses = await f.db.collection("courses").distinct("_id", { "teachingUnit.id": unit, semesterId: S1 });
  await f.db.collection("marks").updateMany({ semesterId: S1 }, { $set: { score: 14 } });
  await f.db.collection("marks").updateMany({ studentId: "amina", courseId: { $in: unitCourses } }, { $set: { score: 5 } });

  const body = { semesterId: S1, batchId: BATCH };
  expectStatus(assert, await u.officer.post("/results/resits", body), 409);
  await publishFinals();
  expectStatus(assert, await u.teacher.post("/results/resits", body), 403);
  const opened = expectStatus(assert, await u.officer.post("/results/resits", body), 200);
  assert.deepEqual(opened, { students: 1, courses: unitCourses.length, added: 1 });
  assert.equal(expectStatus(assert, await u.officer.post("/results/resits", body), 200).added, 0);

  // Nobody else learns who resits; the approved assessment plan is untouched.
  const courseOf = async (who) => (await u[who].get("/courses")).data.find((c) => c.id === COURSE);
  assert.equal((await courseOf("student")).resit.id, RESIT);
  assert.equal((await courseOf("other")).resit, null);
  assert.ok(!(await courseOf("teacher")).assessments.some((a) => a.type === "RESIT"));

  const sheet = expectStatus(assert, await u.teacher.get(`/marks/sheet?courseId=${COURSE}&assessmentId=${RESIT}`), 200);
  assert.deepEqual(sheet.rows.map((r) => r.student.id), ["amina"]);
  const enter = (studentId) => u.teacher.post("/marks", { courseId: COURSE, assessmentId: RESIT, scores: [{ studentId, score: 16 }] });
  expectStatus(assert, await enter("daniel"), 422);
  // Absent, then present after all; an ordinary assessment accepts no absence.
  const absence = (assessmentId, version) => u.teacher.post("/marks", { courseId: COURSE, assessmentId, scores: [{ studentId: "amina", absent: true, version }] });
  expectStatus(assert, await absence(`${COURSE}:2`), 422);
  expectStatus(assert, await absence(RESIT), 200);
  const [row] = (await u.teacher.get(`/marks/sheet?courseId=${COURSE}&assessmentId=${RESIT}`)).data.rows;
  assert.deepEqual([row.mark.score, row.mark.absent], [null, true]);
  expectStatus(assert, await u.teacher.post("/marks", { courseId: COURSE, assessmentId: RESIT, scores: [{ studentId: "amina", score: 16, version: row.mark.version }] }), 200);
  expectStatus(assert, await u.teacher.post("/marks/submit", { courseId: COURSE, assessmentId: RESIT }), 200);
  const ids = (await u.officer.get(`/marks?status=SUBMITTED&courseId=${COURSE}`)).data.map((m) => m.id);
  assert.equal(ids.length, 1);
  expectStatus(assert, await u.officer.patch("/marks/validate", { ids }), 200);
  expectStatus(assert, await u.officer.patch("/marks/publish", { ids }), 200);
  const own = (await u.student.get(`/students/me/results?semester=${S1}`)).data;
  assert.equal(own.marks.find((m) => m.assessmentId === RESIT).assessmentType, "RESIT");

  const before = await final();
  await publishFinals();
  const after = await final();
  const line = (doc) => doc.courses.find((c) => c.courseId === COURSE);
  assert.ok(line(after).score > line(before).score);
  assert.equal(line(after).session, "RESIT");
  assert.ok(after.finalAverage > before.finalAverage);

  // Discipline: recorded by the administrator, hidden from other staff, without its reason for the student.
  const penalty = { semesterId: S1, points: 1.5, reason: "Repeated absences" };
  expectStatus(assert, await u.officer.patch("/students/amina", { penalty }), 403);
  expectStatus(assert, await u.admin.patch("/students/amina", { penalty: { ...penalty, points: 21 } }), 422);
  expectStatus(assert, await u.admin.patch("/students/amina", { penalty: { semesterId: S1, points: 1 } }), 422);
  expectStatus(assert, await u.admin.patch("/students/amina", { penalty }), 200);
  assert.deepEqual((await u.student.get(`/students/me/results?semester=${S1}`)).data.penalties, [{ semesterId: S1, points: 1.5 }]);
  assert.equal((await u.officer.get("/students")).data.find((s) => s.id === "amina").penalties, undefined);
  assert.equal((await final()).status, "PUBLISHED");

  const list = expectStatus(assert, await u.admin.get("/students/amina/transcripts"), 200);
  assert.ok(list.some((row) => row.semesterId === S1 && row.finalAverage === after.finalAverage));
  for (const lang of ["en", "fr"]) {
    const pdf = await u.admin.get(`/students/amina/transcript.pdf?semester=${S1}&lang=${lang}`);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.data.subarray(0, 4).toString(), "%PDF");
  }
  for (const who of ["student", "teacher", "officer"]) expectStatus(assert, await u[who].get("/students/daniel/transcripts"), 403);
  expectStatus(assert, await u.admin.patch("/students/amina", { penalty: { semesterId: S1, points: 0 } }), 200);
  assert.deepEqual((await f.db.collection("students").findOne({ _id: "amina" })).penalties, []);
});
