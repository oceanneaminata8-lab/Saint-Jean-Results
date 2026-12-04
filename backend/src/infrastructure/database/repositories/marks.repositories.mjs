// Marks context repositories.
import { Repository } from "./base.repository.mjs";

export class MarkRepository extends Repository {
  constructor(db, clock) {
    super(db, "marks", clock);
  }
  findForAssessment(courseId, assessmentId, options) {
    return this.find({ courseId, assessmentId }, options);
  }
  findOneFor(studentId, courseId, assessmentId, options) {
    return this.findOne({ studentId, courseId, assessmentId }, options);
  }
  // FR9: db.marks.find({studentId, academicYearId, semesterId, status: 'PUBLISHED'})
  findPublishedOf(studentId, filter = {}, options) {
    return this.find({ studentId, status: "PUBLISHED", ...filter }, options);
  }
  // Optimistic concurrency: the update applies only to the version that was read.
  updateVersioned(mark, set, options) {
    return this.updateOne({ _id: mark._id, version: mark.version }, { $set: { ...set, version: mark.version + 1 } }, options);
  }
}

export class AuthorisationRepository extends Repository {
  constructor(db, clock) {
    super(db, "markModificationAuthorisations", clock);
  }
  // FR17: markId, grantedTo, decision GRANTED, used false, expiresAt > NOW.
  findUsableGrant(markId, userId, now, options) {
    return this.findOne({ markId, requestedBy: userId, decision: "GRANTED", used: false, expiresAt: { $gt: now } }, options);
  }
  findActiveForMark(markId, options) {
    return this.findOne({ markId, active: true }, options);
  }
  findUsableGrantsIn(courseId, userId, now, options) {
    return this.find({ requestedBy: userId, courseId, decision: "GRANTED", used: false, expiresAt: { $gt: now } }, options);
  }
  retireExpired(markId, now, options) {
    return this.updateMany(
      { markId, active: true, decision: "GRANTED", expiresAt: { $lte: now } },
      { $set: { active: false } },
      options,
    );
  }
  consume(id, now, options) {
    return this.updateOne({ _id: id, used: false }, { $set: { used: true, usedAt: now, active: false } }, options);
  }
}
