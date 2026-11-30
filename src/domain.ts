export type Role = "Student" | "Teacher" | "Results Officer" | "Administrator";
export type Stage = "DRAFT" | "SUBMITTED" | "VALIDATED" | "PUBLISHED";
export type Mark = {
  id: string;
  course: string;
  student: string;
  assessment: string;
  score: number;
  stage: Stage;
  semester: number;
  year: string;
};
export type Permit = {
  markId: string;
  reason: string;
  decision: "PENDING" | "GRANTED" | "DENIED";
  expiresAt: number;
  used: boolean;
};
export const courses = [
  { id: "INP3286", name: "Software engineering", credits: 6 },
  { id: "INP3224", name: "Database systems", credits: 5 },
  { id: "INP3206", name: "Computer networks", credits: 4 },
  { id: "MAT3222", name: "Applied mathematics", credits: 4 },
  { id: "INP3216", name: "Operating systems", credits: 5 },
  { id: "COM3204", name: "Professional communication", credits: 3 },
];
export const initialMarks: Mark[] = courses.flatMap((c, i) => [
  {
    id: `${c.id}-ca`,
    course: c.id,
    student: "ISJ26-SE-0142",
    assessment: "CA 1",
    score: [16, 15, 14, 17, 14, 16][i],
    stage: "PUBLISHED" as Stage,
    semester: 1,
    year: "2026–2027",
  },
  {
    id: `${c.id}-exam`,
    course: c.id,
    student: "ISJ26-SE-0142",
    assessment: "Normal session",
    score: [18, 16, 15, 13, 14, 15][i],
    stage: "PUBLISHED" as Stage,
    semester: 1,
    year: "2026–2027",
  },
  {
    id: `${c.id}-ca2`,
    course: c.id,
    student: "ISJ26-SE-0142",
    assessment: "CA 2",
    score: 15,
    stage: (i === 0 ? "DRAFT" : "SUBMITTED") as Stage,
    semester: 1,
    year: "2026–2027",
  },
]);
export const mobileCourse = {
  id: "INP3236",
  name: "Mobile development",
  credits: 4,
};
export const mobileMarks: Mark[] = ["CA 1", "CA 2", "Normal session"].map(
  (assessment, i) => ({
    id: `${mobileCourse.id}-${i}`,
    course: mobileCourse.id,
    student: "ISJ26-SE-0142",
    assessment,
    score: 0,
    stage: "DRAFT",
    semester: 1,
    year: "2026–2027",
  }),
);
export function validScore(value: string): number {
  if (!value.trim()) throw Error("Enter a mark between 0 and 20.");
  const score = Number(value);
  if (!Number.isFinite(score) || score < 0 || score > 20)
    throw Error("Marks must be between 0 and 20.");
  return score;
}
export function transition(mark: Mark, next: Stage, role: Role): Mark {
  const allowed =
    (role === "Teacher" && mark.stage === "DRAFT" && next === "SUBMITTED") ||
    (role === "Results Officer" &&
      mark.stage === "SUBMITTED" &&
      (next === "VALIDATED" || next === "DRAFT")) ||
    (role === "Results Officer" &&
      mark.stage === "VALIDATED" &&
      next === "PUBLISHED");
  if (!allowed) throw Error("This role cannot perform that transition.");
  return { ...mark, stage: next };
}
export function correctMark(
  mark: Mark,
  score: number,
  reason: string,
  role: Role,
  permit?: Permit,
): Mark {
  validScore(String(score));
  if (!reason.trim()) throw Error("A correction reason is required.");
  if (
    role !== "Results Officer" &&
    !(
      role === "Teacher" &&
      (mark.stage === "DRAFT" ||
        (permit?.markId === mark.id &&
          permit.decision === "GRANTED" &&
          !permit.used &&
          permit.expiresAt > Date.now()))
    )
  )
    throw Error("Administrator authorisation is required for this mark.");
  return {
    ...mark,
    score,
    stage:
      role === "Results Officer" && mark.stage === "PUBLISHED"
        ? "VALIDATED"
        : "DRAFT",
  };
}
export function finalScore(ca: number, exam: number, caWeight: number): number {
  if (!Number.isFinite(caWeight) || caWeight < 0 || caWeight > 100)
    throw Error("CA weight must be between 0 and 100.");
  return (ca * caWeight + exam * (100 - caWeight)) / 100;
}
export function publishedResults(
  marks: Mark[],
  student: string,
  year: string,
  semester: number,
): Mark[] {
  return marks.filter(
    (m) =>
      m.student === student &&
      m.stage === "PUBLISHED" &&
      m.year === year &&
      m.semester === semester,
  );
}
