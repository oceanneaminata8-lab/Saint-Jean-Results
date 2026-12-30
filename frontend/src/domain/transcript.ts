// Relevé de notes rules (mirror of backend infrastructure/pdf/statement.mjs).
import type { Final } from "./types";

// shortcut: points follow the legend printed on the transcript; the mark bounds are read off issued transcripts and E from 7/20 continues them, the institution must confirm the bounds.
const GRADES: [number, string, number][] = [
  [17, "A+", 4.0], [16, "A", 3.7], [14, "B+", 3.3], [13, "B", 3.0], [12, "B-", 2.7],
  [11, "C+", 2.3], [10, "C", 2.0], [9, "C-", 1.7], [8, "D", 1.3], [7, "E", 1.0], [0, "F", 0],
];
const MENTION_FROM = [3.7, 3.3, 2.7, 2.0, 1.0, 0];

export const gradeOf = (score: number) => GRADES.find(([min]) => score >= min)!;

// Credits earned, MGP/4 (unit grade points weighted by credits) and the mention index.
export function transcriptSummary(final: Pick<Final, "teachingUnits">) {
  let points = 0;
  let earned = 0;
  let total = 0;
  for (const u of final.teachingUnits) {
    points += gradeOf(u.average)[2] * u.credits;
    earned += u.creditsEarned;
    total += u.credits;
  }
  const mgp = total ? points / total : 0;
  return { earned, total, mgp, mention: MENTION_FROM.findIndex((min) => mgp >= min) };
}

export const ROMAN = ["", "I", "II", "III", "IV", "V", "VI"];
