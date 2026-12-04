// Results context: final results and batch positions (FR11, FR13).
import { collection, str, num, numOrNull, enumOf, date, dateOrNull, array, object } from "./types.mjs";

export const finalResults = collection({
  name: "finalResults",
  description: "Final semester result of one student, with its private batch position. _id = studentId:semesterId.",
  required: ["studentId", "yearId", "semesterId", "batchId", "courses", "teachingUnits", "finalAverage", "creditsEarned", "creditsTotal", "inputs", "status", "rankingStatus", "computedAt"],
  properties: {
    studentId: str("→ students._id"),
    yearId: str("→ academicYears._id"),
    semesterId: str("→ semesters._id"),
    batchId: str("→ batches._id (cohort = ranking population)"),
    courses: array("Per-course marks: {courseId, code, title, coefficient, teachingUnitId, score}"),
    teachingUnits: array("Per-TU results: {id, code, title, credits, average, validated, creditsEarned, courses}"),
    finalAverage: num("Semester average /20: TU averages weighted by TU credits"),
    creditsEarned: num("Credits of the validated TUs"),
    creditsTotal: num("Credits of the semester"),
    weights: object("Approved weights used, by assessment label"),
    inputs: array("Marks used: {id, version} — a change invalidates the result"),
    status: enumOf(["DRAFT", "VALIDATED", "PUBLISHED"], "Final result state"),
    computedAt: date("Calculation time"),
    position: numOrNull("Competition position in the batch"),
    total: numOrNull("Batch size"),
    rankingStatus: enumOf(["NONE", "DRAFT", "VALIDATED", "PUBLISHED"], "Position state"),
    rankedAt: dateOrNull("Ranking time"),
    rankedFinalComputedAt: dateOrNull("computedAt of the final result the position was based on"),
  },
  indexes: [
    [{ studentId: 1, semesterId: 1 }, { unique: true }],
    [{ semesterId: 1, batchId: 1, finalAverage: -1 }],
    [{ batchId: 1, rankingStatus: 1 }],
  ],
});
