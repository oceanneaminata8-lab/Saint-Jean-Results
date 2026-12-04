// Results context: attestations of rank (per student, per class, per semester).
import { collection, str, strOrNull, bool, enumOf, date, dateOrNull, object } from "./types.mjs";

export const rankAttestations = collection({
  name: "rankAttestations",
  description: "Attestation of rank issued after a complete semester for one student of a class, signed by the Administrator.",
  required: ["reference", "studentId", "batchId", "semesterId", "finalResultId", "snapshot", "status", "current", "issuedBy", "issuedAt"],
  properties: {
    reference: str("Public reference printed on the document, e.g. SJI-RA-7KQ2…"),
    studentId: str("→ students._id"),
    batchId: str("→ batches._id (the class)"),
    semesterId: str("→ semesters._id"),
    finalResultId: str("→ finalResults._id"),
    snapshot: object("Content at issue time: name, matricule, programme, degree, cohort, level, year, semester, position, total, finalAverage, credits"),
    status: enumOf(["PENDING_SIGNATURE", "SIGNED", "SUPERSEDED"], "Lifecycle"),
    current: bool("Latest attestation of this student for this semester"),
    issuedBy: str("→ users._id"),
    issuedAt: date("Issue time"),
    signedBy: strOrNull("→ users._id of the signing Administrator"),
    signedByName: strOrNull("Name of the signatory"),
    signatoryTitle: strOrNull("Title of the signatory, e.g. Director of Academic Affairs"),
    signedAt: dateOrNull("Signature time"),
    signature: strOrNull("HMAC-SHA256 of the signed content"),
    supersededAt: dateOrNull("When a correction made it obsolete"),
  },
  indexes: [
    [{ reference: 1 }, { unique: true }],
    [{ studentId: 1, semesterId: 1 }, { unique: true, partialFilterExpression: { current: true }, name: "one_current_per_student_semester" }],
    [{ batchId: 1, semesterId: 1, status: 1 }],
  ],
});
