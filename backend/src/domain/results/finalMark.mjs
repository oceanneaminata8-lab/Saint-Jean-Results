// Results bounded context — FinalResult (FR11):
//   FINAL_MARK = calculate(CA_MARKS, SESSION_MARK, APPROVED_WEIGHTS)
// LMD aggregation of the programme:
//   course mark   = Σ (score / maxScore × 20) × assessment weight / 100
//   TU average    = Σ (course mark × coefficient) / Σ coefficients
//   semester avg. = Σ (TU average × TU credits) / Σ TU credits
//   a TU is validated (its credits are earned) when its average ≥ PASS_MARK.
// PASS_MARK and the absence of compensation between TUs must be confirmed by
// the institution before official use.
import { requireThat } from "../../shared/errors.mjs";

export const FINAL_STATUS = Object.freeze({ DRAFT: "DRAFT", VALIDATED: "VALIDATED", PUBLISHED: "PUBLISHED" });
export const RANKING_STATUS = Object.freeze({ NONE: "NONE", DRAFT: "DRAFT", VALIDATED: "VALIDATED", PUBLISHED: "PUBLISHED" });
export const PASS_MARK = 10;

const round = (n) => Number(n.toFixed(4));

// Every assessment with a weight above zero must be PUBLISHED (FR11: official only).
export function courseMark({ student, course, assessments, marks }) {
  const inputs = [];
  let sum = 0;
  for (const a of assessments.filter((x) => x.weight > 0)) {
    const mark = marks.find((m) => m.studentId === student._id && m.assessmentId === a._id);
    requireThat(
      mark?.status === "PUBLISHED" && mark.score !== null,
      422,
      `A required mark is not published: ${student.matricule}, ${course.code}, ${a.label}.`,
      "MISSING_MARK",
    );
    sum += ((mark.score / course.maxScore) * 20 * a.weight) / 100;
    inputs.push({ id: mark._id, version: mark.version });
  }
  return {
    summary: {
      courseId: course._id,
      code: course.code,
      title: course.title,
      coefficient: course.coefficient,
      teachingUnitId: course.teachingUnit?.id ?? null,
      score: round(sum),
    },
    inputs,
  };
}

// Groups course marks into their teaching units.
export function teachingUnitResults(summaries, courses) {
  const units = new Map();
  for (const s of summaries) {
    const unit = courses.find((c) => c._id === s.courseId)?.teachingUnit ?? { id: s.courseId, code: s.code, title: s.title, credits: s.coefficient };
    const row = units.get(unit.id) ?? { id: unit.id, code: unit.code, title: unit.title, credits: unit.credits, courses: [] };
    row.courses.push(s);
    units.set(unit.id, row);
  }
  return [...units.values()]
    .map((u) => {
      const coefficients = u.courses.reduce((a, c) => a + c.coefficient, 0);
      const average = round(u.courses.reduce((a, c) => a + c.score * c.coefficient, 0) / coefficients);
      return { ...u, average, validated: average >= PASS_MARK, creditsEarned: average >= PASS_MARK ? u.credits : 0 };
    })
    .sort((a, b) => a.code.localeCompare(b.code));
}

// Weighted mean of {score, credits} items (TU averages weighted by credits).
export function creditWeightedAverage(items) {
  const credits = items.reduce((a, c) => a + c.credits, 0);
  return round(items.reduce((a, c) => a + c.score * c.credits, 0) / credits);
}

export const semesterAverage = (units) => creditWeightedAverage(units.map((u) => ({ score: u.average, credits: u.credits })));

// DRAFT → VALIDATED → PUBLISHED.
export const previousStatus = (to) => (to === FINAL_STATUS.VALIDATED ? FINAL_STATUS.DRAFT : FINAL_STATUS.VALIDATED);

// A final result stays official only while every input mark is unchanged and published.
export const inputsAreCurrent = (final, currentMarks) =>
  final.inputs.every((i) => currentMarks.some((m) => m._id === i.id && m.version === i.version && m.status === "PUBLISHED"));

export const finalResultId = (studentId, semesterId) => `${studentId}:${semesterId}`;
