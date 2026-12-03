// Results bounded context — Attestation of rank. After a complete semester (every
// member of the class has a PUBLISHED final result and a PUBLISHED position), an
// attestation is issued for each student of the class; the Administrator signs
// it. A signed attestation is never edited: if a correction later changes the
// ranking, it is SUPERSEDED and a new one must be issued and signed.
import { createHmac, randomBytes } from "node:crypto";
import { requireThat } from "../../shared/errors.mjs";

export const ATTESTATION_STATUS = Object.freeze({
  PENDING_SIGNATURE: "PENDING_SIGNATURE",
  SIGNED: "SIGNED",
  SUPERSEDED: "SUPERSEDED",
});

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newReference = () =>
  `SJI-RA-${[...randomBytes(10)].map((b) => ALPHABET[b % ALPHABET.length]).join("")}`;

// "Complete semester": the whole class has published finals and published positions.
export function assertCompleteSemester(finals, classSize) {
  requireThat(classSize > 0, 422, "No students in this class for this semester.");
  requireThat(
    finals.length === classSize && finals.every((f) => f.status === "PUBLISHED" && f.rankingStatus === "PUBLISHED"),
    409,
    "The semester is not complete for this class: publish the final results and the positions of every student first.",
    "SEMESTER_NOT_COMPLETE",
  );
}

// Still describes the official result? (position, average and ranking time unchanged)
export const matchesFinal = (attestation, final) =>
  !!final &&
  final.status === "PUBLISHED" &&
  final.rankingStatus === "PUBLISHED" &&
  final.position === attestation.snapshot.position &&
  final.total === attestation.snapshot.total &&
  final.finalAverage === attestation.snapshot.finalAverage &&
  final.rankedAt?.getTime?.() === new Date(attestation.snapshot.rankedAt).getTime();

const canonical = (a) =>
  JSON.stringify({
    reference: a.reference,
    snapshot: a.snapshot,
    signedBy: a.signedBy,
    signedByName: a.signedByName,
    signatoryTitle: a.signatoryTitle,
    signedAt: new Date(a.signedAt).toISOString(),
  });

// Tamper-evident electronic signature: HMAC of the signed content with the server secret.
export const signatureOf = (secret, attestation) => createHmac("sha256", secret).update(canonical(attestation)).digest("hex");
