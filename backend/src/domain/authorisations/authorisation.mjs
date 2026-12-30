// Authorisations bounded context — Mark modification authorisation (FR17):
// one single mark, one single user, a limited period, consumed by one modification.
export const GRANT_MS = 24 * 3600 * 1000;
export const DECISIONS = Object.freeze({ PENDING: "PENDING", GRANTED: "GRANTED", DENIED: "DENIED" });
export const ORIGINS = Object.freeze({ TEACHER_REQUEST: "TEACHER_REQUEST", RETURNED_BY_OFFICER: "RETURNED_BY_OFFICER" });

// FR17 rule: grantedTo = user AND decision = GRANTED AND used = false AND expiresAt > NOW.
export const isUsable = (grant, userId, markId, now) =>
  !!grant &&
  grant.markId === markId &&
  grant.requestedBy === userId &&
  grant.decision === DECISIONS.GRANTED &&
  grant.used === false &&
  grant.expiresAt > now;

export function newAuthorisation({ id, mark, requestedBy, requestedName, reason, grantedBy, origin, now }) {
  const granted = !!grantedBy;
  return {
    _id: id,
    markId: mark._id,
    courseId: mark.courseId,
    requestedBy,
    requestedName,
    reason,
    decision: granted ? DECISIONS.GRANTED : DECISIONS.PENDING,
    grantedBy: grantedBy ?? null,
    decidedAt: granted ? now : null,
    expiresAt: granted ? new Date(now.getTime() + GRANT_MS) : null,
    used: false,
    // "active" backs the unique index "one active authorisation per mark" (Table 14).
    active: true,
    origin,
    createdAt: now,
  };
}

export function decision(value, actorId, now, reason) {
  return {
    decision: value,
    decisionReason: reason,
    grantedBy: actorId,
    decidedAt: now,
    expiresAt: value === DECISIONS.GRANTED ? new Date(now.getTime() + GRANT_MS) : null,
    active: value === DECISIONS.GRANTED,
  };
}
