// Client-side mirror of the mark rules (TRS FR7, FR15, Appendix A2). The
// server enforces every rule; these helpers only decide what the UI offers.
import { tr } from "../core/i18n/lang.ts";
import type { Mark, Role, SheetRow, Stage } from "./types";

export function validScore(value: string, max = 20): number {
  if (!value.trim()) throw Error(tr(`Enter a mark between 0 and ${max}.`, `Saisissez une note comprise entre 0 et ${max}.`));
  const score = Number(value.replace(",", "."));
  if (!Number.isFinite(score) || score < 0 || score > max) throw Error(tr(`Marks must be between 0 and ${max}.`, `Les notes doivent être comprises entre 0 et ${max}.`));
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
  score === null || score === undefined ? tr("Not published", "Non publiée") : `${score} / ${max}`;

export const markLabel = (mark: { score: number | null; absent?: boolean }, max = 20) =>
  mark.absent ? tr("Absent", "Absent(e)") : scoreLabel(mark.score, max);

export const weightsTotal = (weights: Record<string, string | number>) =>
  Object.values(weights).reduce<number>((sum, w) => sum + (Number(w) || 0), 0);

export const STAGE_LABEL: Record<Stage, string> = {
  get DRAFT() { return tr("Draft", "Brouillon"); },
  get SUBMITTED() { return tr("Submitted", "Soumise"); },
  get VALIDATED() { return tr("Validated", "Validée"); },
  get PUBLISHED() { return tr("Published", "Publiée"); },
};
