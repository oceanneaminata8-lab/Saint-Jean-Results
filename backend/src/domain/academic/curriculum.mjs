// Academic bounded context — Programme, curriculum and cohorts.
// A programme (e.g. the Professional Bachelor's Degree of 02/07/2019) is made
// of Teaching Units (TU / UE) per curriculum semester S1–S6; each TU carries
// credits and groups courses that carry a coefficient and hours.
// A cohort (promotion) is the set of students admitted in one academic year.
// In year Y a cohort admitted in year I is at level (Y − I + 1); its courses
// are the curriculum semesters (level − 1) × 2 + 1 and + 2.
import { requireThat } from "../../shared/errors.mjs";

export const SEMESTERS_PER_LEVEL = 2;

export const yearStart = (label) => Number(String(label).slice(0, 4));

export const levelInYear = (intakeLabel, yearLabel) => yearStart(yearLabel) - yearStart(intakeLabel) + 1;

export const curriculumSemesterOf = (level, semesterNumber) => (level - 1) * SEMESTERS_PER_LEVEL + semesterNumber;

export const isStudyLevel = (program, level) => level >= 1 && level <= program.durationYears;

// "Students admitted in 2024–2025 and 2025–2026 follow this programme."
export const followsProgram = (program, intakeLabel) => program.intakes.includes(intakeLabel);

export const cohortLabel = (program, intakeLabel) => `${program.code}-${yearStart(intakeLabel)}`;

export const offeringId = (courseCode, yearLabel) => `${courseCode}-${yearStart(yearLabel)}`;

export function assertIntake(program, intakeLabel) {
  requireThat(followsProgram(program, intakeLabel), 422, `Students admitted in ${intakeLabel} do not follow ${program.code}.`);
}

// Course offerings of one level for one academic year, built from the curriculum.
export function buildOfferings({ program, teachingUnits, year, semesters, level }) {
  const offerings = [];
  for (const semester of semesters) {
    const curriculumSemester = curriculumSemesterOf(level, semester.number);
    for (const unit of teachingUnits.filter((t) => t.curriculumSemester === curriculumSemester))
      for (const course of unit.courses)
        offerings.push({
          _id: offeringId(course.code, year.label),
          code: course.code,
          title: course.title,
          coefficient: course.coefficient,
          maxScore: 20,
          hours: course.hours,
          semesterId: semester._id,
          academicYearId: year._id,
          programId: program._id,
          level,
          curriculumSemester,
          teachingUnit: { id: unit._id, code: unit.code, title: unit.title, credits: unit.credits },
          teacherIds: [],
        });
  }
  return offerings;
}

// Totals of one curriculum semester (for display and consistency checks).
export function semesterTotals(teachingUnits, curriculumSemester) {
  const units = teachingUnits.filter((t) => t.curriculumSemester === curriculumSemester);
  const hours = { cm: 0, td: 0, tp: 0, ti: 0, total: 0 };
  for (const course of units.flatMap((u) => u.courses))
    for (const k of Object.keys(hours)) hours[k] += course.hours?.[k] ?? 0;
  return { credits: units.reduce((a, u) => a + u.credits, 0), hours };
}
