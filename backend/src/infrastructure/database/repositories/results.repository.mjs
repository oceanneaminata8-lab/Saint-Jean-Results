// Results context repository (final results and positions).
import { Repository } from "./base.repository.mjs";

// semesters: one semester id or an array of ids (required — history is never rewritten).
const inSemesters = (semesters) => (Array.isArray(semesters) ? { $in: semesters } : semesters);

export class FinalResultRepository extends Repository {
  constructor(db, clock) {
    super(db, "finalResults", clock);
  }
  findForPeriod(semesterId, batchId, options) {
    return this.find(batchId ? { semesterId, batchId } : { semesterId }, options);
  }
  findPublishedOf(studentId, filter = {}, options) {
    return this.find({ studentId, status: "PUBLISHED", ...filter }, options);
  }
  // A changed input makes the result and every position of its cohort unofficial
  // for the given semester(s).
  async invalidateStudent(studentId, semesters, options) {
    const filter = { studentId, semesterId: inSemesters(semesters) };
    const own = await this.findOne(filter, options);
    await this.updateMany(filter, { $set: { status: "DRAFT", rankingStatus: "NONE", position: null } }, options);
    if (own) await this.invalidateRanking(own.batchId, semesters, options);
  }
  invalidateRanking(batchId, semesters, options) {
    return this.updateMany(
      { batchId, semesterId: inSemesters(semesters), rankingStatus: { $ne: "NONE" } },
      { $set: { rankingStatus: "DRAFT" } },
      options,
    );
  }
}

// Attestations of rank. No delete: an obsolete attestation is marked SUPERSEDED.
export class AttestationRepository extends Repository {
  constructor(db, clock) {
    super(db, "rankAttestations", clock);
  }
  findCurrentFor(semesterId, batchId, options) {
    return this.find({ semesterId, batchId, current: true }, { sort: { "snapshot.position": 1 }, ...options });
  }
  findByReference(reference, options) {
    return this.findOne({ reference }, options);
  }
}
