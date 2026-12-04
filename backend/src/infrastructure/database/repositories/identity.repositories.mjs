// Identity context repositories.
import { EphemeralRepository, Repository } from "./base.repository.mjs";

export class UserRepository extends Repository {
  constructor(db, clock) {
    super(db, "users", clock);
  }
  findByEmail(email, options) {
    return this.findOne({ email }, options);
  }
  findByStudentId(studentId, options) {
    return this.findOne({ studentId }, options);
  }
  countActiveByRole(role, options) {
    return this.count({ role, status: "ACTIVE" }, options);
  }
  // Revokes every JWT of the account (FR4).
  bumpTokenVersion(id, options) {
    return this.updateOne({ _id: id }, { $inc: { tokenVersion: 1 } }, options);
  }
}

export class RefreshTokenRepository extends EphemeralRepository {
  constructor(db, clock) {
    super(db, "refreshTokens", clock);
  }
  revokeAllOf(userId, options) {
    return this.deleteMany({ userId }, options);
  }
}

export class VerificationRepository extends EphemeralRepository {
  constructor(db, clock) {
    super(db, "verificationChallenges", clock);
  }
  findRecent(email, purpose, since, options) {
    return this.findOne({ email, purpose, consumed: false, createdAt: { $gt: since } }, options);
  }
  supersede(email, purpose, options) {
    return this.updateMany({ email, purpose }, { $set: { consumed: true } }, options);
  }
  consumeAllOfUser(userId, options) {
    return this.updateMany({ userId }, { $set: { consumed: true } }, options);
  }
  // Counts an attempt atomically, even when the code turns out to be wrong.
  registerAttempt(id, now, maxAttempts) {
    return this.findOneAndUpdate(
      { _id: id, consumed: false, verified: false, attempts: { $lt: maxAttempts }, expiresAt: { $gt: now } },
      { $inc: { attempts: 1 } },
    );
  }
}

export class RateLimitRepository extends EphemeralRepository {
  constructor(db, clock) {
    super(db, "rateLimits", clock);
  }
  async hit(key, windowMs) {
    const now = this.now();
    await this.deleteOne({ _id: key, resetAt: { $lte: now } });
    return this.collection.findOneAndUpdate(
      { _id: key },
      { $inc: { count: 1 }, $setOnInsert: { resetAt: new Date(now.getTime() + windowMs), createdAt: now } },
      { upsert: true, returnDocument: "after" },
    );
  }
}
