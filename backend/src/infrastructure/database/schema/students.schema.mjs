// Students context: official institutional student records (FR2, FR12).
import { collection, str, strOrNull, int, enumOf, refs } from "./types.mjs";

export const students = collection({
  name: "students",
  description: "Official student records; the matricule and name identify a student, the email is added once verified (FR2, FR3).",
  required: ["matricule", "name", "programId", "batchId", "joinedYearId", "level", "enrolmentStatus", "statusPublication", "courseIds"],
  properties: {
    matricule: {
      ...str("Unique registration number; new records use YYYYLNNN, e.g. 2425L001"),
      pattern: "^(?:\\d{4}L\\d{3}|ISJ\\d{2}-[A-Z0-9]+-\\d{4})$",
    },
    email: { bsonType: "string", pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$", description: "Verified email, set when the student registers; unique when present" },
    name: str("Full name"),
    firstName: strOrNull("First name(s)"),
    lastName: strOrNull("Last name(s)"),
    sex: enumOf(["M", "F"], "Sex, printed on the transcript"),
    birthDate: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Date of birth, YYYY-MM-DD" },
    birthPlace: str("Place of birth"),
    section: enumOf(["ANGLOPHONE", "FRANCOPHONE"], "Language section the student chose when registering"),
    joinedYearId: str("→ academicYears._id of the year the student entered the cohort"),
    programId: str("→ programs._id"),
    batchId: str("→ batches._id"),
    level: int("Level when the record was created or last moved (the current level is derived from the cohort)", { minimum: 1, maximum: 6 }),
    enrolmentStatus: enumOf(["ACTIVE", "SUSPENDED", "WITHDRAWN"], "Enrolment / academic status (FR12)"),
    statusPublication: enumOf(["DRAFT", "PUBLISHED"], "Whether the student can see the status"),
    penalties: { bsonType: "array", description: "Discipline penalties printed on the transcript: {semesterId, points, reason}" },
    courseIds: refs("→ courses._id of enrolled courses"),
  },
  indexes: [
    [{ matricule: 1 }, { unique: true }],
    // Partial: records without an email yet must not collide with each other.
    [{ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } }],
    [{ batchId: 1, enrolmentStatus: 1 }],
    [{ courseIds: 1, enrolmentStatus: 1 }],
  ],
});
