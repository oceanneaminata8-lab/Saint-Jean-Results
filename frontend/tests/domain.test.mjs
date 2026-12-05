import { test } from "node:test";
import assert from "node:assert/strict";
import { validScore, canTransition, teacherCanEdit, needsAuthorisation, weightsTotal, scoreLabel } from "../src/domain/marks.ts";

const mark = { id: "m1", status: "PUBLISHED", everSubmitted: true, score: 16, version: 2 };

test("score boundaries follow the course maximum", () => {
  for (const value of ["", " ", "NaN", "-1", "21", "Infinity"]) assert.throws(() => validScore(value));
  assert.equal(validScore("0"), 0);
  assert.equal(validScore("20"), 20);
  assert.equal(validScore("12,5"), 12.5);
  assert.equal(validScore("85", 100), 85);
});

test("state transitions follow Appendix A2", () => {
  assert.ok(canTransition(null, "DRAFT", "TEACHER"));
  assert.ok(canTransition("DRAFT", "SUBMITTED", "TEACHER"));
  assert.ok(!canTransition("DRAFT", "PUBLISHED", "TEACHER"));
  assert.ok(!canTransition("SUBMITTED", "VALIDATED", "STUDENT"));
  assert.ok(canTransition("SUBMITTED", "VALIDATED", "RESULTS_OFFICER"));
  assert.ok(!canTransition("SUBMITTED", "PUBLISHED", "RESULTS_OFFICER"));
  assert.ok(canTransition("PUBLISHED", "VALIDATED", "RESULTS_OFFICER"));
});

test("teachers edit only new, never-submitted or authorised returned marks (FR17)", () => {
  const student = { id: "s", matricule: "M", name: "N" };
  assert.ok(teacherCanEdit({ student, mark: null, authorised: false }));
  assert.ok(teacherCanEdit({ student, mark: { ...mark, status: "DRAFT", everSubmitted: false }, authorised: false }));
  assert.ok(!teacherCanEdit({ student, mark: { ...mark, status: "DRAFT", everSubmitted: true }, authorised: false }));
  assert.ok(teacherCanEdit({ student, mark: { ...mark, status: "DRAFT", everSubmitted: true }, authorised: true }));
  assert.ok(!teacherCanEdit({ student, mark, authorised: true }));
  assert.ok(needsAuthorisation(mark, "TEACHER", false));
  assert.ok(!needsAuthorisation(mark, "TEACHER", true));
  assert.ok(!needsAuthorisation(mark, "RESULTS_OFFICER", false));
});

test("weights and labels", () => {
  assert.equal(weightsTotal({ "CA 1": "30", "CA 2": "", "Normal session": 70 }), 100);
  assert.equal(scoreLabel(null), "Not published");
  assert.equal(scoreLabel(14, 20), "14 / 20");
});
