import { collection, bool, date, int, str, enumOf } from "./types.mjs";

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
  },
  indexes: [
    [{ programId: 1, academicYearId: 1, revision: 1 }, { unique: true }],
    [{ programId: 1, academicYearId: 1, current: 1 }],
  ],
});
