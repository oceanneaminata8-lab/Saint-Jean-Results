// Cross-cutting application helpers: audit entries, notifications, emails,
// rate limits. Each runs inside the caller's transaction when given a session.
import { HttpError } from "../shared/errors.mjs";
import { digest } from "../infrastructure/security/crypto.mjs";

export const SYSTEM_ACTOR = { _id: "system", name: "System", role: "SYSTEM" };

export function audit(ctx, session, actor, action, resourceId, oldValue = null, newValue = null) {
  return ctx.repos.audit.record({ id: ctx.id(), actor, action, resourceId, oldValue, newValue }, { session });
}

// A changed course parameter (coefficient, weights, credits) makes the final results,
// positions and attestations of every enrolled student unofficial until recomputed.
export async function invalidateOfferingResults(ctx, session, offerings) {
  for (const offering of offerings) {
    const enrolled = await ctx.repos.students.find({ courseIds: offering._id }, { session, projection: { _id: 1 } });
    for (const s of enrolled) await ctx.repos.finalResults.invalidateStudent(s._id, offering.semesterId, { session });
  }
}

export function notify(ctx, session, studentId, title, body) {
  return ctx.repos.notifications.insert({ _id: ctx.id(), studentId, title, body, read: false }, { session });
}

export function queueMail(ctx, session, to, subject, body) {
  return ctx.repos.mailOutbox.queue({ id: ctx.id(), to, subject, body }, { session });
}

const WINDOW_MS = 15 * 60 * 1000;
export async function consumeRateLimit(ctx, key, max, message = "Too many attempts. Try again in 15 minutes.") {
  const row = await ctx.repos.rateLimits.hit(digest(key), WINDOW_MS);
  if (row.count > max) throw new HttpError(429, message, "RATE_LIMITED");
}
