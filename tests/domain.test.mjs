import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialMarks,
  validScore,
  transition,
  correctMark,
  finalScore,
  publishedResults,
} from "../src/domain.ts";
const mark = initialMarks[0];
test("score boundaries reject empty, invalid and out of range values", () => {
  for (const value of ["", " ", "NaN", "-1", "21", "Infinity"])
    assert.throws(() => validScore(value));
  assert.equal(validScore("0"), 0);
  assert.equal(validScore("20"), 20);
});
test("only officer can validate and publish, in order", () => {
  const draft = { ...mark, stage: "DRAFT" };
  assert.throws(() => transition(draft, "PUBLISHED", "Teacher"));
  const submitted = transition(draft, "SUBMITTED", "Teacher");
  assert.throws(() => transition(submitted, "VALIDATED", "Student"));
  const validated = transition(submitted, "VALIDATED", "Results Officer");
  assert.equal(
    transition(validated, "PUBLISHED", "Results Officer").stage,
    "PUBLISHED",
  );
});
test("teacher corrections require a matching unexpired unused grant", () => {
  assert.throws(() => correctMark(mark, 17, "Recheck", "Teacher"));
  const permit = {
    markId: mark.id,
    reason: "Recheck",
    decision: "GRANTED",
    expiresAt: Date.now() + 10000,
    used: false,
  };
  assert.equal(
    correctMark(mark, 17, "Recheck", "Teacher", permit).stage,
    "DRAFT",
  );
  for (const invalid of [
    { ...permit, used: true },
    { ...permit, expiresAt: 0 },
    { ...permit, markId: "other" },
    { ...permit, decision: "DENIED" },
  ])
    assert.throws(() => correctMark(mark, 17, "Recheck", "Teacher", invalid));
});
test("officer corrections preserve source value and require republication", () => {
  const changed = correctMark(mark, 19, "Entry error", "Results Officer");
  assert.equal(mark.score, 16);
  assert.equal(changed.score, 19);
  assert.equal(changed.stage, "VALIDATED");
  assert.throws(() => correctMark(mark, 19, "", "Results Officer"));
});
test("final formula supports configurable weights", () => {
  assert.equal(finalScore(10, 20, 40), 16);
  assert.throws(() => finalScore(10, 20, 101));
});
test("student results exclude private, unpublished and other-semester records", () => {
  const records = [
    mark,
    { ...mark, id: "private", student: "other" },
    { ...mark, id: "draft", stage: "DRAFT" },
    { ...mark, id: "old", year: "2025–2026" },
    { ...mark, id: "next", semester: 2 },
  ];
  assert.deepEqual(
    publishedResults(records, mark.student, mark.year, mark.semester),
    [mark],
  );
});
