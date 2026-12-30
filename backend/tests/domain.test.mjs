// Pure domain rules — no database, no HTTP.
import { test } from "node:test";
import assert from "node:assert/strict";
import { assertReview, statusAfterCorrection, isFreshDraft, teacherNeedsAuthorisation, assertCompleteList } from "../src/domain/marks/mark.mjs";
import { isUsable, newAuthorisation, GRANT_MS } from "../src/domain/authorisations/authorisation.mjs";
import { courseMark, creditWeightedAverage, inputsAreCurrent } from "../src/domain/results/finalMark.mjs";
import { competitionRanks } from "../src/domain/ranking/competitionRanking.mjs";
import { checkWeights, assertCourseAccess, defaultAssessmentsFor } from "../src/domain/academic/course.mjs";
import { parseYearLabel } from "../src/domain/academic/academicYear.mjs";
import { visibleEnrolmentStatus, enrolmentChanges, isMatriculeForIntake, matriculePrefixForIntake } from "../src/domain/students/student.mjs";
import { isEligible } from "../src/domain/identity/verification.mjs";
import { can } from "../src/domain/identity/roles.mjs";

const fails = (fn, status) => assert.throws(fn, (e) => e.status === status);

test("mark review follows the state machine of Figure 8", () => {
  fails(() => assertReview({ status: "DRAFT", score: 10 }, "VALIDATED"), 409);
  fails(() => assertReview({ status: "SUBMITTED", score: 10 }, "PUBLISHED"), 409);
  fails(() => assertReview({ status: "SUBMITTED", score: null }, "VALIDATED"), 422);
  assertReview({ status: "SUBMITTED", score: 10 }, "VALIDATED");
  assertReview({ status: "VALIDATED", score: 10 }, "PUBLISHED");
  assertReview({ status: "SUBMITTED", score: 10 }, "DRAFT");
  assert.equal(statusAfterCorrection("RESULTS_OFFICER", "PUBLISHED"), "VALIDATED");
  assert.equal(statusAfterCorrection("RESULTS_OFFICER", "SUBMITTED"), "SUBMITTED");
  assert.equal(statusAfterCorrection("TEACHER", "PUBLISHED"), "DRAFT");
  assert.ok(isFreshDraft({ status: "DRAFT", everSubmitted: false }));
  assert.ok(teacherNeedsAuthorisation({ status: "DRAFT", everSubmitted: true }));
  fails(() => assertCompleteList(2, [{ score: 1 }]), 422);
  fails(() => assertCompleteList(0, []), 422);
});

test("an authorisation concerns one mark, one user, 24 hours (FR17)", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  const grant = newAuthorisation({ id: "a", mark: { _id: "m", courseId: "c" }, requestedBy: "t", requestedName: "T", reason: "r", grantedBy: "admin", origin: "TEACHER_REQUEST", now });
  assert.equal(grant.expiresAt.getTime() - now.getTime(), GRANT_MS);
  assert.ok(isUsable(grant, "t", "m", now));
  assert.ok(!isUsable(grant, "other", "m", now));
  assert.ok(!isUsable(grant, "t", "other", now));
  assert.ok(!isUsable({ ...grant, used: true }, "t", "m", now));
  assert.ok(!isUsable(grant, "t", "m", new Date(now.getTime() + GRANT_MS + 1)));
  const pending = newAuthorisation({ id: "b", mark: { _id: "m", courseId: "c" }, requestedBy: "t", requestedName: "T", reason: "r", origin: "TEACHER_REQUEST", now });
  assert.equal(pending.decision, "PENDING");
  assert.ok(!isUsable(pending, "t", "m", now));
});

test("final mark uses published marks, approved weights and credits (FR11)", () => {
  const course = { _id: "c", code: "C", title: "T", credits: 4, maxScore: 20 };
  const student = { _id: "s", matricule: "M" };
  const assessments = [
    { _id: "a1", label: "CA 1", weight: 30 },
    { _id: "a2", label: "CA 2", weight: 0 },
    { _id: "a3", label: "Normal session", weight: 70 },
  ];
  const marks = [
    { _id: "m1", studentId: "s", assessmentId: "a1", score: 10, status: "PUBLISHED", version: 1 },
    { _id: "m3", studentId: "s", assessmentId: "a3", score: 20, status: "PUBLISHED", version: 2 },
  ];
  const { summary, inputs } = courseMark({ student, course, assessments, marks });
  assert.equal(summary.score, 17);
  assert.deepEqual(inputs, [{ id: "m1", version: 1 }, { id: "m3", version: 2 }]);
  fails(() => courseMark({ student, course, assessments, marks: [{ ...marks[0], status: "VALIDATED" }, marks[1]] }), 422);
  assert.equal(creditWeightedAverage([{ score: 10, credits: 1 }, { score: 16, credits: 3 }]), 14.5);
  assert.ok(inputsAreCurrent({ inputs }, [{ _id: "m1", version: 1, status: "PUBLISHED" }, { _id: "m3", version: 2, status: "PUBLISHED" }]));
  assert.ok(!inputsAreCurrent({ inputs }, [{ _id: "m1", version: 2, status: "PUBLISHED" }, { _id: "m3", version: 2, status: "PUBLISHED" }]));
});

test("competition ranking shares positions for ties (FR13)", () => {
  const rows = [
    { studentId: "d", finalAverage: 20 },
    { studentId: "a", finalAverage: 20 },
    { studentId: "s", finalAverage: 15 },
    { studentId: "k", finalAverage: 10 },
  ];
  assert.deepEqual(competitionRanks(rows).map((r) => [r.studentId, r.position]), [["a", 1], ["d", 1], ["s", 3], ["k", 4]]);
});

test("matricules use the admission-year prefix and three-digit sequence", () => {
  assert.equal(matriculePrefixForIntake("2024–2025"), "2425L");
  assert.equal(isMatriculeForIntake("2425L001", "2024–2025"), true);
  assert.equal(isMatriculeForIntake("2425L001", "2025–2026"), false);
  assert.equal(isMatriculeForIntake("2425L01", "2024–2025"), false);
});

test("academic rules: weights, years, course access, status visibility, eligibility, RBAC", () => {
  checkWeights({ a: 30, b: 70 });
  fails(() => checkWeights({ a: 30, b: 60 }), 422);
  fails(() => checkWeights({ a: -10, b: 110 }), 422);
  assert.equal(parseYearLabel("2026-2027").label, "2026–2027");
  fails(() => parseYearLabel("2026–2028"), 422);
  fails(() => assertCourseAccess({ teacherIds: ["t1"] }, { _id: "t2", role: "TEACHER" }), 403);
  assertCourseAccess({ teacherIds: [] }, { _id: "o", role: "RESULTS_OFFICER" });
  assert.equal(visibleEnrolmentStatus({ statusPublication: "DRAFT", enrolmentStatus: "SUSPENDED" }), null);
  assert.deepEqual(enrolmentChanges({ enrolmentStatus: "ACTIVE" }, "SUSPENDED"), { enrolmentStatus: "SUSPENDED", statusPublication: "DRAFT" });
  assert.ok(isEligible("register", { student: {}, user: null }));
  assert.ok(!isEligible("register", { student: {}, user: {} }));
  assert.ok(!isEligible("reset", { user: { status: "DISABLED", verified: true } }));
  assert.ok(can("RESULTS_OFFICER", "marks:review"));
  assert.ok(!can("TEACHER", "marks:review"));
  assert.ok(!can("ADMIN", "results:own"));
});

test("level 3 uses Medians and Normal Session while earlier levels keep CA slots", () => {
  const levelThree = defaultAssessmentsFor("course", (order) => `a${order}`, 3);
  assert.deepEqual(levelThree.map(({ label, type, weight }) => [label, type, weight]), [
    ["Medians", "MEDIAN", 0],
    ["Normal session", "NORMAL_SESSION", 0],
  ]);
  const earlier = defaultAssessmentsFor("course", (order) => `b${order}`, 2);
  assert.deepEqual(earlier.map(({ label, type }) => [label, type]), [
    ["CA 1", "CA"],
    ["CA 2", "CA"],
    ["Normal session", "NORMAL_SESSION"],
  ]);
});
