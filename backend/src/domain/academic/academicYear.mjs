// Academic bounded context — AcademicYear is composed of Semesters (Fig. 9, FR5).
import { requireThat } from "../../shared/errors.mjs";
import { text } from "../../shared/validation.mjs";

export const SEMESTERS_PER_YEAR = 2;

// "2026–2027" (en dash). "2026-2027" is accepted and normalised.
export function parseYearLabel(value) {
  const label = text(value, "academic year", 20).replace("-", "–");
  requireThat(
    /^\d{4}–\d{4}$/.test(label) && Number(label.slice(5)) === Number(label.slice(0, 4)) + 1,
    422,
    "Use an academic year such as 2026–2027.",
  );
  const start = Number(label.slice(0, 4));
  return {
    label,
    startDate: new Date(Date.UTC(start, 8, 1)),
    endDate: new Date(Date.UTC(start + 1, 6, 31)),
  };
}

export function newAcademicYear(id, value) {
  return { _id: id, ...parseYearLabel(value), current: false };
}

export function semestersOf(year, nextId) {
  return Array.from({ length: SEMESTERS_PER_YEAR }, (_, i) => ({
    _id: nextId(),
    yearId: year._id,
    number: i + 1,
    name: `Semester ${i + 1}`,
    current: false,
  }));
}
