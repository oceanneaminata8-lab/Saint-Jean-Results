// Cross-cutting application helpers: audit entries, notifications, emails,
// rate limits. Each runs inside the caller's transaction when given a session.
import { HttpError } from "../shared/errors.mjs";
import { pick, sectionLang } from "../shared/i18n.mjs";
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

// The language a student reads the app in: the account's choice, else the section's.
export async function studentLanguage(ctx, session, studentId) {
  const user = await ctx.repos.users.findByStudentId(studentId, { session });
  if (user?.language) return user.language;
  const student = await ctx.repos.students.findById(studentId, { session, projection: { section: 1 } });
  return sectionLang(student?.section);
}

// `kind` says what the update is about; `link` is the screen it opens ({ screen, params }).
// `title` and `body` are plain text or { en, fr }; the student's language picks one.
export async function notify(ctx, session, studentId, title, body, kind = null, link = null) {
  const lang = await studentLanguage(ctx, session, studentId);
  return ctx.repos.notifications.insert(
    { _id: ctx.id(), studentId, title: pick(title, lang), body: pick(body, lang), read: false, push: "PENDING", ...(kind ? { kind } : {}), ...(link ? { link } : {}) },
    { session },
  );
}

// `details` feeds the HTML template (expiry time, programme card); it never holds the code.
// `subject` and `body` are plain text or { en, fr }; `lang` is the recipient's language.
export function queueMail(ctx, session, to, subject, body, details = null, lang = "en") {
  return ctx.repos.mailOutbox.queue({ id: ctx.id(), to, subject: pick(subject, lang), body: pick(body, lang), details, lang }, { session });
}

const WINDOW_MS = 15 * 60 * 1000;
export async function consumeRateLimit(ctx, key, max, message = "Too many attempts. Try again in 15 minutes.") {
  const row = await ctx.repos.rateLimits.hit(digest(key), WINDOW_MS);
  if (row.count > max) throw new HttpError(429, message, "RATE_LIMITED");
}
