// Use cases: request, grant/deny and consume mark-modification authorisations (FR17).
// Every request, grant, denial and use is audited (FR16).
import { requireThat } from "../../shared/errors.mjs";
import { identifier, oneOf, text } from "../../shared/validation.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { DECISIONS, ORIGINS, decision, newAuthorisation, GRANT_MS } from "../../domain/authorisations/authorisation.mjs";
import { toApi } from "../../container.mjs";
import { audit, queueMail } from "../shared.mjs";
import { courseFor } from "../academic/courses.service.mjs";
import { assertProgramScope } from "../academic/programScope.mjs";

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
    const course = await courseFor(ctx, session, actor, mark.courseId);
    requireThat(mark.everSubmitted, 422, "Draft marks do not need correction permission.");
    const student = await ctx.repos.students.findById(mark.studentId, { session });
    requireThat(student, 404, "Student record not found.");
    const administrators = await ctx.repos.users.find(
      {
        role: ROLES.ADMIN,
        status: "ACTIVE",
        $or: [
          { managedProgramIds: { $exists: false } },
          { managedProgramIds: null },
          { managedProgramIds: { $in: [course.programId, "*"] } },
        ],
      },
      { session, projection: { email: 1, name: 1 } },
    );
    requireThat(administrators.length > 0, 409, "No active administrator is assigned to this programme.", "NO_PROGRAM_ADMINISTRATOR");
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
    const year = await ctx.repos.years.findById(course.academicYearId, { session });
    const batch = await ctx.repos.batches.findById(student.batchId, { session });
    for (const administrator of administrators)
      await queueMail(
        ctx,
        session,
        administrator.email,
        `Teacher mark-correction request · ${course.code}`,
        [
          `A teacher has requested permission to correct a submitted mark.`,
          `Request: ${row._id}`,
          `Teacher: ${actor.name} (${actor.email})`,
          `Course ${course.code}: ${course.title} · ${year?.label ?? "academic year unavailable"}`,
          `Class: ${batch?.label ?? "batch unavailable"}`,
          `Student: ${student.name} · matricule ${student.matricule}`,
          `Current mark: ${mark.score ?? "not recorded"}`,
          `Teacher's justification: ${reason}`,
          `Sign in to Saint Jean Results and review the request before granting or denying access.`,
        ].join("\n"),
      );
    return { id: row._id };
  });
}

export async function decide(ctx, actor, authorisationId, body) {
  const value = oneOf(body.decision, [DECISIONS.GRANTED, DECISIONS.DENIED], "decision");
  const decisionReason = text(body.decisionReason, "decision explanation", 1000);
  return ctx.tx(async (session) => {
    const before = await ctx.repos.authorisations.findOne(
      { _id: identifier(authorisationId, "request"), decision: DECISIONS.PENDING },
      { session },
    );
    requireThat(before, 409, "This request is no longer pending.");
    const course = await ctx.repos.courses.findById(before.courseId, { session });
    requireThat(course, 404, "Course not found.");
    assertProgramScope(actor, course.programId);
    const changes = decision(value, actor._id, ctx.now(), decisionReason);
    await ctx.repos.authorisations.updateById(before._id, changes, { session });
    await audit(ctx, session, actor, `CORRECTION_${value}`, before._id, toApi(before), { ...toApi(before), ...changes });
    const teacher = await ctx.repos.users.findById(before.requestedBy, { session });
    requireThat(teacher, 404, "Requesting teacher account not found.");
    await queueMail(
      ctx,
      session,
      teacher.email,
      `Mark-correction request ${value === DECISIONS.GRANTED ? "approved" : "denied"}`,
      [
        `Your request to correct a submitted mark in ${course.code} has been ${value.toLowerCase()}.`,
        `Your justification: ${before.reason}`,
        `Administrator's explanation: ${decisionReason}`,
        value === DECISIONS.GRANTED ? "The permission is valid for one correction within 24 hours." : "No permission was granted; the mark remains unchanged.",
      ].join("\n"),
    );
    return { ok: true };
  });
}

// Administrator: every request. Teacher: their own.
export async function listAuthorisations(ctx, user) {
  const { authorisations, marks, students, courses, assessments } = ctx.repos;
  const rows = await authorisations.find(user.role === ROLES.ADMIN ? {} : { requestedBy: user._id }, { sort: { createdAt: -1 }, limit: 500 });
  const markRows = await marks.findByIds(rows.map((r) => r.markId));
  const courseRows = await courses.findByIds(markRows.map((m) => m.courseId));
  const visibleRows =
    user.role === ROLES.ADMIN && Array.isArray(user.managedProgramIds) && !user.managedProgramIds.includes("*")
      ? rows.filter((r) => user.managedProgramIds.includes(courseRows.find((c) => c._id === r.courseId)?.programId))
      : rows;
  const visibleMarks = markRows.filter((m) => visibleRows.some((r) => r.markId === m._id));
  const [s, a] = await Promise.all([
    students.findByIds(visibleMarks.map((m) => m.studentId), { projection: { matricule: 1, name: 1 } }),
    assessments.findByIds(visibleMarks.map((m) => m.assessmentId), { projection: { label: 1 } }),
  ]);
  return visibleRows.map((r) => {
    const mark = visibleMarks.find((m) => m._id === r.markId);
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
        course: toApi(courseRows.find((x) => x._id === mark.courseId)),
        assessment: a.find((x) => x._id === mark.assessmentId)?.label,
      },
    };
  });
}
