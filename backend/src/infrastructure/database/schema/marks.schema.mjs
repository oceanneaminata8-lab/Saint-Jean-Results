// Marks context: marks and mark-modification authorisations (FR7–FR10, FR14, FR15, FR17).
import { collection, str, strOrNull, bool, int, numOrNull, enumOf, date, dateOrNull, MARK_STATUSES } from "./types.mjs";

export const marks = collection({
  name: "marks",
  description: "One student's score for one assessment of one course.",
  required: ["studentId", "courseId", "assessmentId", "academicYearId", "semesterId", "status", "version", "everSubmitted", "enteredBy", "enteredAt"],
  properties: {
    studentId: str("→ students._id"),
    courseId: str("→ courses._id"),
    assessmentId: str("→ assessments._id"),
    academicYearId: str("→ academicYears._id (denormalised for FR9 queries)"),
    semesterId: str("→ semesters._id (denormalised for FR9 queries)"),
    score: numOrNull("0 ≤ score ≤ course.maxScore", { minimum: 0, maximum: 100 }),
    absent: bool("RESIT only: the student did not sit it (score null)"),
    status: enumOf(MARK_STATUSES, "State machine, Figure 8"),
    version: int("Optimistic-concurrency version", { minimum: 1 }),
    everSubmitted: bool("Has been submitted at least once"),
    enteredBy: str("→ users._id of the teacher"),
    enteredAt: date("First entry"),
    returnReason: strOrNull("Reason given when returned to DRAFT"),
    correctionReason: strOrNull("Reason of the last correction"),
    correctedBy: strOrNull("→ users._id of the last corrector"),
  },
  indexes: [
    [{ studentId: 1, courseId: 1, assessmentId: 1 }, { unique: true }],
    [{ studentId: 1, academicYearId: 1, semesterId: 1, status: 1 }],
    [{ courseId: 1, assessmentId: 1 }],
    [{ semesterId: 1, status: 1 }],
  ],
});

export const markModificationAuthorisations = collection({
  name: "markModificationAuthorisations",
  description: "Administrator authorisation for one teacher to modify one submitted mark once within 24 h (FR17).",
  required: ["markId", "courseId", "requestedBy", "reason", "decision", "used", "active", "origin"],
  properties: {
    markId: str("→ marks._id"),
    courseId: str("→ courses._id"),
    requestedBy: str("→ users._id (the teacher the grant is for)"),
    requestedName: str("Teacher name at request time"),
    grantedBy: strOrNull("→ users._id of the deciding administrator (or returning officer)"),
    reason: str("Justification"),
    decisionReason: strOrNull("Administrator's reason for granting or denying a teacher request"),
    decision: enumOf(["PENDING", "GRANTED", "DENIED"], "Decision"),
    decidedAt: dateOrNull("Decision time"),
    expiresAt: dateOrNull("Grant expiry (24 h)"),
    used: bool("Consumed by a modification"),
    usedAt: dateOrNull("Consumption time"),
    active: bool("Pending, or granted and unused (unique per mark)"),
    origin: enumOf(["TEACHER_REQUEST", "RETURNED_BY_OFFICER"], "How it was created"),
  },
  indexes: [
    [{ markId: 1, decision: 1 }],
    [{ requestedBy: 1, courseId: 1, decision: 1 }],
    [{ markId: 1 }, { unique: true, partialFilterExpression: { active: true }, name: "one_active_per_mark" }],
  ],
});
