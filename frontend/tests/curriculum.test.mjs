import { test } from "node:test";
import assert from "node:assert/strict";
import { levelInYear, curriculumSemesterOf, cohortsInYear, groupByTeachingUnit, formatHours, isAcademicYearLabel, matriculeExampleForIntake } from "../src/domain/curriculum.ts";

test("cohort levels follow the year of admission", () => {
  assert.equal(levelInYear("2024–2025", "2026–2027"), 3);
  assert.equal(levelInYear("2025–2026", "2026–2027"), 2);
  assert.equal(curriculumSemesterOf(3, 1), 5);
  assert.equal(curriculumSemesterOf(2, 2), 4);
  assert.equal(isAcademicYearLabel("2024-2025"), true);
  assert.equal(isAcademicYearLabel("2024-2026"), false);
  assert.equal(matriculeExampleForIntake("2024–2025"), "2425L001");
  assert.equal(matriculeExampleForIntake("2024-2026"), "");
  const data = {
    years: [
      { id: "y24", label: "2024–2025" },
      { id: "y25", label: "2025–2026" },
      { id: "y27", label: "2027–2028" },
    ],
    programs: [{ id: "p", durationYears: 3 }],
    batches: [
      { id: "c24", label: "LP-ADDE-2024", programId: "p", yearId: "y24" },
      { id: "c25", label: "LP-ADDE-2025", programId: "p", yearId: "y25" },
    ],
    semesters: [],
    current: {},
  };
  assert.deepEqual(cohortsInYear(data, "y27").map((c) => [c.batch.label, c.level]), [["LP-ADDE-2025", 3]]);
  assert.deepEqual(cohortsInYear(data, "y25").map((c) => c.level), [2, 1]);
});

test("courses are grouped by teaching unit in curriculum order", () => {
  const tu = (code) => ({ id: code, code, title: code, credits: 5 });
  const groups = groupByTeachingUnit([
    { code: "INP3286", teachingUnit: tu("LP313"), curriculumSemester: 5 },
    { code: "INP2133", teachingUnit: tu("LP212"), curriculumSemester: 3 },
    { code: "INP3225", teachingUnit: tu("LP313"), curriculumSemester: 5 },
  ]);
  assert.deepEqual(groups.map((g) => [g.unit.code, g.items.map((i) => i.code)]), [
    ["LP212", ["INP2133"]],
    ["LP313", ["INP3225", "INP3286"]],
  ]);
  assert.equal(formatHours({ cm: 15, td: 15, tp: 30, ti: 60, total: 120 }), "CM 15 · TD 15 · TP 30 · TI 60 · 120 h");
  assert.equal(formatHours({ cm: null, td: null, tp: null, ti: 120, total: null }), "TI 120");
});
