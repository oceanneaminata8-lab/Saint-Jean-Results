// Use cases: request, grant/deny and consume mark-modification authorisations (FR17).
// Every request, grant, denial and use is audited (FR16).
import { requireThat } from "../../shared/errors.mjs";
import { identifier, oneOf, text } from "../../shared/validation.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { DECISIONS, ORIGINS, decision, newAuthorisation, GRANT_MS } from "../../domain/authorisations/authorisation.mjs";
import { toApi } from "../../container.mjs";
import { audit } from "../shared.mjs";
import { courseFor } from "../academic/courses.service.mjs";

export function findUsableGrant(ctx, session, user, markId) {
  return ctx.repos.authorisations.findUsableGrant(markId, user._id, ctx.now(), { session });
}

export async function consumeGrant(ctx, session, actor, grant) {
  const result = await ctx.repos.authorisations.consume(grant._id, ctx.now(), { session });
  requireThat(result.modifiedCount === 1, 409, "This authorisation has already been used.");
  await audit(ctx, session, actor, "AUTHORISATION_USED", grant._id, null, { markId: grant.markId });
}

// Creates a request (no grantedBy) or a direct grant (returned list, Appendix A2).
export async function createAuthorisation(ctx, session, { mark, requestedBy, requestedName, grantedBy, reason, origin }) {
  const repo = ctx.repos.authorisations;
  await repo.retireExpired(mark._id, ctx.now(), { session });
  if (grantedBy) {
    // A pending teacher request for the same mark becomes the grant.
    const pending = await repo.findOneAndUpdate(
      { markId: mark._id, active: true, decision: DECISIONS.PENDING },
      { $set: { decision: DECISIONS.GRANTED, grantedBy, decidedAt: ctx.now(), expiresAt: new Date(ctx.clock() + GRANT_MS) } },
      { session },
    );
    if (pending) return pending;
  }
  return repo.insert(newAuthorisation({ id: ctx.id(), mark, requestedBy, requestedName, reason, grantedBy, origin, now: ctx.now() }), {
    session,
  });
}

export async function requestModification(ctx, actor, markId, body) {
  const reason = text(body.reason, "justification", 1000);
  return ctx.tx(async (session) => {
    const mark = await ctx.repos.marks.findById(identifier(markId, "mark"), { session });
    requireThat(mark, 404, "Mark not found.");
    await courseFor(ctx, session, actor, mark.courseId);
    requireThat(mark.everSubmitted, 422, "Draft marks do not need correction permission.");
    await ctx.repos.authorisations.retireExpired(mark._id, ctx.now(), { session });
    requireThat(!(await ctx.repos.authorisations.findActiveForMark(mark._id, { session })), 409, "An active request already exists.");
    const row = await createAuthorisation(ctx, session, {
      mark,
      requestedBy: actor._id,
      requestedName: actor.name,
      reason,
      origin: ORIGINS.TEACHER_REQUEST,
    });
    await audit(ctx, session, actor, "CORRECTION_REQUESTED", row._id, null, toApi(row));
    return { id: row._id };
  });
}

export async function decide(ctx, actor, authorisationId, body) {
  const value = oneOf(body.decision, [DECISIONS.GRANTED, DECISIONS.DENIED], "decision");
  return ctx.tx(async (session) => {
    const before = await ctx.repos.authorisations.findOne(
      { _id: identifier(authorisationId, "request"), decision: DECISIONS.PENDING },
      { session },
    );
    requireThat(before, 409, "This request is no longer pending.");
    const changes = decision(value, actor._id, ctx.now());
    await ctx.repos.authorisations.updateById(before._id, changes, { session });
    await audit(ctx, session, actor, `CORRECTION_${value}`, before._id, toApi(before), { ...toApi(before), ...changes });
    return { ok: true };
  });
}

// Administrator: every request. Teacher: their own.
export async function listAuthorisations(ctx, user) {
  const { authorisations, marks, students, courses, assessments } = ctx.repos;
  const rows = await authorisations.find(user.role === ROLES.ADMIN ? {} : { requestedBy: user._id }, { sort: { createdAt: -1 }, limit: 500 });
  const markRows = await marks.findByIds(rows.map((r) => r.markId));
  const [s, c, a] = await Promise.all([
    students.findByIds(markRows.map((m) => m.studentId), { projection: { matricule: 1, name: 1 } }),
    courses.findByIds(markRows.map((m) => m.courseId), { projection: { code: 1, title: 1 } }),
    assessments.findByIds(markRows.map((m) => m.assessmentId), { projection: { label: 1 } }),
  ]);
  return rows.map((r) => {
    const mark = markRows.find((m) => m._id === r.markId);
    return {
      ...toApi(r),
      expired: r.decision === DECISIONS.GRANTED && !r.used && r.expiresAt <= ctx.now(),
      mark: mark && {
        id: mark._id,
        score: mark.score,
        status: mark.status,
        version: mark.version,
        courseId: mark.courseId,
        assessmentId: mark.assessmentId,
        student: toApi(s.find((x) => x._id === mark.studentId)),
        course: toApi(c.find((x) => x._id === mark.courseId)),
        assessment: a.find((x) => x._id === mark.assessmentId)?.label,
      },
    };
  });
}
