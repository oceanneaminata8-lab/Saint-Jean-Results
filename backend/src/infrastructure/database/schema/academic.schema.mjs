// Academic context: academic years, semesters, programmes, batches, courses, assessments.
import { collection, str, strOrNull, bool, int, num, enumOf, date, dateOrNull, refs } from "./types.mjs";

export const academicYears = collection({
  name: "academicYears",
  description: "Academic years; each is composed of two semesters (FR5).",
  required: ["label", "startDate", "endDate", "current"],
  properties: {
    label: { bsonType: "string", pattern: "^\\d{4}–\\d{4}$", description: "e.g. 2026–2027, unique" },
    startDate: date("First day"),
    endDate: date("Last day"),
    current: bool("Current academic year"),
  },
  indexes: [[{ label: 1 }, { unique: true }]],
});

export const semesters = collection({
  name: "semesters",
  description: "Semesters of an academic year (FR5).",
  required: ["yearId", "number", "name", "current"],
  properties: {
    yearId: str("→ academicYears._id"),
    number: int("1 or 2", { minimum: 1, maximum: 2 }),
    name: str("Display name"),
    current: bool("Current semester"),
  },
  indexes: [[{ yearId: 1, number: 1 }, { unique: true }]],
});

const hours = {
  bsonType: ["object", "null"],
  description: "Hours: cm lectures, td tutorials, tp practical work, ti independent study, total (null = blank)",
  properties: Object.fromEntries(["cm", "td", "tp", "ti", "total"].map((k) => [k, { bsonType: ["int", "null"] }])),
};

export const programs = collection({
  name: "programs",
  description: "Training programme (class diagram: Program), e.g. the Professional Bachelor's Degree of 02/07/2019.",
  required: ["code", "name", "degree", "durationYears", "intakes", "status"],
  properties: {
    code: str("Short code, unique (e.g. LP-ADDE)"),
    name: str("Programme / option name"),
    degree: str("Degree awarded"),
    track: str("Purpose / track"),
    field: str("Field"),
    language: enumOf(["ANGLOPHONE", "FRANCOPHONE", "UNASSIGNED"], "Language stream for class grouping"),
    major: str("Major (mention)"),
    specialization: str("Specialization (parcours)"),
    option: str("Option"),
    version: str("Version of the official programme document"),
    supervision: str("Academic supervision"),
    scientificResponsibility: str("Scientific and technical responsibility"),
    durationYears: int("Number of levels (years), e.g. 3 for L1–L3", { minimum: 1, maximum: 6 }),
    intakes: { bsonType: "array", items: { bsonType: "string", pattern: "^\\d{4}–\\d{4}$" }, description: "Academic years of admission whose cohorts follow this programme" },
    status: enumOf(["DRAFT", "PUBLISHED"], "PUBLISHED = made available to students by the administration"),
    publishedAt: dateOrNull("When it was made available"),
    publishedBy: strOrNull("→ users._id of the administrator"),
  },
  indexes: [[{ code: 1 }, { unique: true }], [{ name: 1 }, { unique: true }]],
});

export const teachingUnits = collection({
  name: "teachingUnits",
  description: "Curriculum: teaching units (TU / UE) of a programme per curriculum semester S1–S6, with their courses.",
  required: ["programId", "code", "title", "credits", "curriculumSemester", "level", "courses"],
  properties: {
    programId: str("→ programs._id"),
    code: str("TU code, e.g. LP313"),
    title: str("TU title"),
    credits: int("Credits of the TU (earned when validated)", { minimum: 1, maximum: 30 }),
    curriculumSemester: int("Semester of the curriculum, 1–12 (S1–S6 for a licence)", { minimum: 1, maximum: 12 }),
    level: int("Year of study (L1–L3)", { minimum: 1, maximum: 6 }),
    courses: {
      bsonType: "array",
      description: "Courses (ECUE) of the TU",
      items: {
        bsonType: "object",
        required: ["code", "title", "coefficient"],
        properties: {
          code: { bsonType: "string" },
          title: { bsonType: "string" },
          coefficient: { bsonType: "int", minimum: 1, maximum: 30 },
          hours,
          keywords: { bsonType: "array", items: { bsonType: "string" } },
        },
      },
    },
  },
  indexes: [[{ programId: 1, code: 1 }, { unique: true }], [{ programId: 1, curriculumSemester: 1 }]],
});

export const batches = collection({
  name: "batches",
  description: "Cohort (promotion): students of one programme admitted in one academic year — the ranking population (FR13).",
  required: ["label", "programId", "yearId"],
  properties: {
    label: str("e.g. LP-ADDE-2024"),
    programId: str("→ programs._id"),
    yearId: str("→ academicYears._id of the year of admission (intake)"),
  },
  indexes: [[{ label: 1 }, { unique: true }], [{ programId: 1, yearId: 1 }, { unique: true }]],
});

export const courses = collection({
  name: "courses",
  description: "Course offering: one curriculum course taught in one semester of one academic year (FR6).",
  required: ["code", "title", "coefficient", "maxScore", "semesterId", "academicYearId", "programId", "teachingUnit", "level", "curriculumSemester", "teacherIds"],
  properties: {
    code: str("Course code, unique per semester"),
    title: str("Course title"),
    coefficient: int("Coefficient of the course inside its TU", { minimum: 1, maximum: 30 }),
    maxScore: int("Maximum score (FR7)", { minimum: 1, maximum: 100 }),
    hours,
    semesterId: str("→ semesters._id"),
    academicYearId: str("→ academicYears._id"),
    programId: str("→ programs._id"),
    level: int("Year of study of the cohort taking it", { minimum: 1, maximum: 6 }),
    curriculumSemester: int("Curriculum semester S1–S6", { minimum: 1, maximum: 12 }),
    teachingUnit: {
      bsonType: "object",
      required: ["id", "code", "title", "credits"],
      description: "Denormalised TU: {id → teachingUnits._id, code, title, credits}",
      properties: { id: { bsonType: "string" }, code: { bsonType: "string" }, title: { bsonType: "string" }, credits: { bsonType: "int" } },
    },
    teacherIds: refs("→ users._id of assigned teachers"),
    batchIds: refs("→ batches._id whose students are enrolled in this course offering"),
  },
  indexes: [
    [{ code: 1, semesterId: 1 }, { unique: true }],
    [{ teacherIds: 1 }],
    [{ semesterId: 1, programId: 1, level: 1 }],
    [{ "teachingUnit.id": 1 }],
  ],
});

export const assessments = collection({
  name: "assessments",
  description: "Assessments of a course (CA | MEDIAN | NORMAL_SESSION); proposed methods and weights require administrator approval.",
  required: ["courseId", "type", "label", "weight", "order"],
  properties: {
    courseId: str("→ courses._id"),
    type: enumOf(["CA", "MEDIAN", "NORMAL_SESSION", "RESIT"], "Assessment type; RESIT is opened by the Results Officer"),
    label: str("e.g. CA 1"),
    weight: num("Weight in % (0–100)", { minimum: 0, maximum: 100 }),
    order: int("Display order"),
    studentIds: refs("RESIT only → students._id admitted to the resit"),
    method: strOrNull("Approved evaluation method"),
    procedure: strOrNull("Approved evaluation procedure"),
    proposal: {
      bsonType: ["object", "null"],
      required: ["method", "procedure", "weight", "proposedBy", "proposedAt", "status"],
      properties: {
        method: str("Teacher-proposed evaluation method"),
        procedure: str("Teacher-proposed evaluation procedure"),
        weight: num("Teacher-proposed weight in %", { minimum: 0, maximum: 100 }),
        proposedBy: str("→ users._id of proposing teacher"),
        proposedAt: date("Proposal submission time"),
        status: enumOf(["PENDING", "APPROVED", "CHANGES_REQUESTED"], "Administrator review status"),
        reviewedBy: strOrNull("→ users._id of reviewing administrator"),
        reviewedAt: dateOrNull("Administrator decision time"),
        reviewReason: strOrNull("Requested changes"),
      },
    },
  },
  indexes: [[{ courseId: 1, label: 1 }, { unique: true }]],
});
