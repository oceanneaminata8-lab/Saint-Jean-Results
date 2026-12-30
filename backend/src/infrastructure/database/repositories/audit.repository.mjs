// Audit trail repository (FR16, NFR9). It extends ReadRepository, which has
// no update or delete methods: the audit trail is append-only by construction.
import { ReadRepository } from "./base.repository.mjs";

const SECRET_FIELDS = ["passwordHash", "tokenVersion", "codeHash", "activationHash"];
const scrub = (value) =>
  value === undefined || value === null
    ? null
    : JSON.parse(JSON.stringify(value, (key, v) => (SECRET_FIELDS.includes(key) ? undefined : v)));

export class AuditRepository extends ReadRepository {
  constructor(db, clock) {
    super(db, "auditLogs", clock);
  }
  // AUDIT_LOG(userId, action, resourceId, oldValue, newValue, timestamp)
  record({ id, actor, action, resourceId, oldValue = null, newValue = null, result = "SUCCESS" }, options) {
    return this.insert(
      {
        _id: id,
        userId: actor._id,
        userName: actor.name,
        role: actor.role,
        action,
        resourceId: String(resourceId),
        oldValue: scrub(oldValue),
        newValue: scrub(newValue),
        timestamp: this.now(),
        result,
      },
      options,
    );
  }
  latest({ action, resourceId, before, limit = 200, skip = 0 } = {}) {
    const filter = {};
    if (action) filter.action = action;
    if (resourceId) filter.resourceId = resourceId;
    if (before) filter.timestamp = { $lt: before };
    return this.collection.find(filter).sort({ timestamp: -1, _id: 1 }).skip(skip).limit(limit).toArray();
  }
}
