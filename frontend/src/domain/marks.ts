// Client-side mirror of the mark rules (TRS FR7, FR15, Appendix A2). The
// server enforces every rule; these helpers only decide what the UI offers.
import type { Mark, Role, SheetRow, Stage } from "./types";

export function validScore(value: string, max = 20): number {
  if (!value.trim()) throw Error(`Enter a mark between 0 and ${max}.`);
  const score = Number(value.replace(",", "."));
  if (!Number.isFinite(score) || score < 0 || score > max) throw Error(`Marks must be between 0 and ${max}.`);
  return score;
}

// Appendix A2 transition table.
const TRANSITIONS: { from: Stage | null; to: Stage; role: Role }[] = [
  { from: null, to: "DRAFT", role: "TEACHER" },
  { from: "DRAFT", to: "SUBMITTED", role: "TEACHER" },
  { from: "SUBMITTED", to: "DRAFT", role: "RESULTS_OFFICER" },
  { from: "SUBMITTED", to: "VALIDATED", role: "RESULTS_OFFICER" },
  { from: "VALIDATED", to: "PUBLISHED", role: "RESULTS_OFFICER" },
  { from: "PUBLISHED", to: "VALIDATED", role: "RESULTS_OFFICER" },
];
export const canTransition = (from: Stage | null, to: Stage, role: Role) =>
  TRANSITIONS.some((t) => t.from === from && t.to === to && t.role === role);

// A teacher types directly in the sheet only for new marks, never-submitted
// drafts, or returned drafts covered by an authorisation (FR17).
export const teacherCanEdit = (row: SheetRow) =>
  !row.mark || (row.mark.status === "DRAFT" && (!row.mark.everSubmitted || row.authorised));

// A teacher needs an Administrator authorisation to correct a submitted mark.
export const needsAuthorisation = (mark: Mark, role: Role, authorised: boolean) =>
  role === "TEACHER" && (mark.everSubmitted || mark.status !== "DRAFT") && !authorised;

export const scoreLabel = (score: number | null | undefined, max = 20) =>
  score === null || score === undefined ? "Not published" : `${score} / ${max}`;

export const weightsTotal = (weights: Record<string, string | number>) =>
  Object.values(weights).reduce<number>((sum, w) => sum + (Number(w) || 0), 0);

export const STAGE_LABEL: Record<Stage, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  VALIDATED: "Validated",
  PUBLISHED: "Published",
};

// Students: exactly firstname.lastname@saintjeaningenieur.org (compound names joined with hyphens).
export const STUDENT_EMAIL = /^[a-z]+(?:-[a-z]+)*\.[a-z]+(?:-[a-z]+)*@saintjeaningenieur\.org$/;
export const isStudentEmail = (email: string) => STUDENT_EMAIL.test(email.trim().toLowerCase());
export function studentEmailFor(firstName: string, lastName: string) {
  const part = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z]+/g, "-")
      .replace(/^-+|-+$/g, "");
  return firstName.trim() && lastName.trim() ? `${part(firstName)}.${part(lastName)}@saintjeaningenieur.org` : "";
}
