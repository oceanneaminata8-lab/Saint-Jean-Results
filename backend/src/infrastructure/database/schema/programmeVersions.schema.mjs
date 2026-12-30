import { collection, bool, date, int, str, enumOf, object } from "./types.mjs";

export const programmeVersions = collection({
  name: "programmeVersions",
  description: "Published, immutable programme and curriculum snapshots for an academic year.",
  required: ["programId", "academicYearId", "yearLabel", "revision", "programSnapshot", "semesters", "status", "current", "publishedAt", "publishedBy"],
  properties: {
    programId: str("→ programs._id"),
    academicYearId: str("→ academicYears._id"),
    yearLabel: str("Academic year displayed on the document"),
    revision: int("Revision number for this programme and academic year", { minimum: 1 }),
    programSnapshot: { bsonType: "object", description: "Programme metadata captured when published" },
    semesters: { bsonType: "array", items: { bsonType: "object" }, description: "Immutable curriculum grouped by semester" },
    status: enumOf(["PUBLISHED"], "Only published snapshots are available"),
    current: bool("Latest published revision for this academic year"),
    publishedAt: date("Publication time"),
    publishedBy: str("→ users._id of the administrator"),
    document: object("Official PDF uploaded by the administration: { fileName, size, sha256 } (bytes in programmeDocuments)"),
  },
  indexes: [
    [{ programId: 1, academicYearId: 1, revision: 1 }, { unique: true }],
    [{ programId: 1, academicYearId: 1, current: 1 }],
  ],
});

// The official programme PDF of a version (same _id as the version); served instead of the generated one.
export const programmeDocuments = collection({
  name: "programmeDocuments",
  description: "Official programme PDFs uploaded by the administration, one per programme version.",
  required: ["fileName", "size", "sha256", "data", "uploadedBy"],
  properties: {
    fileName: str("Original file name"),
    size: int("Bytes", { minimum: 1 }),
    sha256: str("Content digest"),
    data: { bsonType: "binData", description: "PDF bytes (limit 15 MB)" },
    uploadedBy: str("→ users._id of the administrator"),
  },
});
