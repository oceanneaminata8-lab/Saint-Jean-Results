// Programme, cohort and teaching-unit helpers (mirror of backend domain/academic/curriculum.mjs).
import type { Academic, Batch, Hours, TeachingUnitRef } from "./types";

export const yearStart = (label: string) => Number(String(label).slice(0, 4));

export function isAcademicYearLabel(label: string) {
  const years = String(label).trim().match(/^(\d{4})[-–](\d{4})$/);
  return !!years && Number(years[2]) === Number(years[1]) + 1;
}

export function matriculeExampleForIntake(label: string) {
  const years = String(label).trim().match(/^(\d{4})[-–](\d{4})$/);
  return isAcademicYearLabel(label) && years ? `${years[1].slice(-2)}${years[2].slice(-2)}L001` : "";
}

// A cohort admitted in I is at level (Y − I + 1) in year Y.
export const levelInYear = (intakeLabel: string, yearLabel: string) => yearStart(yearLabel) - yearStart(intakeLabel) + 1;

export const curriculumSemesterOf = (level: number, semesterNumber: number) => (level - 1) * 2 + semesterNumber;

export const levelLabel = (level: number) => `L${level}`;

// Cohorts studying in a given academic year, with their level.
export function cohortsInYear(data: Academic | null, yearId: string | undefined) {
  if (!data || !yearId) return [];
  const year = data.years.find((y) => y.id === yearId);
  if (!year) return [];
  return data.batches
    .map((batch: Batch) => {
      const intake = data.years.find((y) => y.id === batch.yearId);
      const program = data.programs.find((p) => p.id === batch.programId);
      const level = intake ? levelInYear(intake.label, year.label) : 0;
      return { batch, intake: intake?.label ?? "", level, active: !!program && level >= 1 && level <= program.durationYears };
    })
    .filter((c) => c.active);
}

// Groups items carrying a teachingUnit into ordered TU sections.
export function groupByTeachingUnit<T extends { teachingUnit?: TeachingUnitRef; curriculumSemester?: number; code?: string }>(items: T[]) {
  const groups = new Map<string, { unit: TeachingUnitRef; curriculumSemester: number; items: T[] }>();
  for (const item of items) {
    const unit = item.teachingUnit ?? { id: "-", code: "-", title: "Other courses", credits: 0 };
    const group = groups.get(unit.id) ?? { unit, curriculumSemester: item.curriculumSemester ?? 0, items: [] };
    group.items.push(item);
    groups.set(unit.id, group);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, items: [...g.items].sort((a, b) => (a.code ?? "").localeCompare(b.code ?? "")) }))
    .sort((a, b) => a.curriculumSemester - b.curriculumSemester || a.unit.code.localeCompare(b.unit.code));
}

// "CM 15 · TD 15 · TP 30 · TI 60 · 120 h"
export function formatHours(hours: Hours | null | undefined) {
  if (!hours) return "No hours in the grid";
  const parts = (["cm", "td", "tp", "ti"] as const).filter((k) => hours[k] != null).map((k) => `${k.toUpperCase()} ${hours[k]}`);
  return [...parts, hours.total != null ? `${hours.total} h` : null].filter(Boolean).join(" · ") || "No hours in the grid";
}
