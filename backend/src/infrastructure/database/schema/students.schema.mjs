// Students context: official institutional student records (FR2, FR12).
import { collection, str, strOrNull, int, enumOf, refs } from "./types.mjs";

export const students = collection({
  name: "students",
  description: "Official student records; the matricule/email pair identifies a student (FR2, FR3).",
  required: ["matricule", "email", "name", "programId", "batchId", "joinedYearId", "level", "enrolmentStatus", "statusPublication", "courseIds"],
  properties: {
    matricule: {
      ...str("Unique registration number; new records use YYYYLNNN, e.g. 2425L001"),
      pattern: "^(?:\\d{4}L\\d{3}|ISJ\\d{2}-[A-Z0-9]+-\\d{4})$",
    },
    email: { bsonType: "string", pattern: "^[a-z]+(-[a-z]+)*\\.[a-z]+(-[a-z]+)*@saintjeaningenieur\\.org$", description: "firstname.lastname@saintjeaningenieur.org, unique" },
    name: str("Full name"),
    firstName: strOrNull("First name(s)"),
    lastName: strOrNull("Last name(s)"),
    joinedYearId: str("→ academicYears._id of the year the student entered the cohort"),
    programId: str("→ programs._id"),
    batchId: str("→ batches._id"),
    level: int("Level when the record was created or last moved (the current level is derived from the cohort)", { minimum: 1, maximum: 6 }),
    enrolmentStatus: enumOf(["ACTIVE", "SUSPENDED", "WITHDRAWN"], "Enrolment / academic status (FR12)"),
    statusPublication: enumOf(["DRAFT", "PUBLISHED"], "Whether the student can see the status"),
    courseIds: refs("→ courses._id of enrolled courses"),
  },
  indexes: [
    [{ matricule: 1 }, { unique: true }],
    [{ email: 1 }, { unique: true }],
    [{ batchId: 1, enrolmentStatus: 1 }],
    [{ courseIds: 1, enrolmentStatus: 1 }],
  ],
});
