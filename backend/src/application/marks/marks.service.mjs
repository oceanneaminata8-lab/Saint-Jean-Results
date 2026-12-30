// Use cases: enter CA / Normal Session marks (UC7, FR7, FR10), submit, review
// and publish (UC10, FR8, FR15), and correct (FR14). Rules: domain/marks/mark.mjs.
import { requireThat, forbidden } from "../../shared/errors.mjs";
import { identifier, identifiers, score, text } from "../../shared/validation.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import {
  MARK_STATUS,
  REVIEW,
  assertCompleteList,
  assertReview,
  assertVersion,
  isFreshDraft,
  newDraftMark,
  statusAfterCorrection,
  teacherNeedsAuthorisation,
} from "../../domain/marks/mark.mjs";
import { ORIGINS } from "../../domain/authorisations/authorisation.mjs";
import { toApi } from "../../container.mjs";
import { audit, notify, queueMail, studentLanguage } from "../shared.mjs";
import { courseFor } from "../academic/courses.service.mjs";
import { consumeGrant, createAuthorisation, findUsableGrant } from "./authorisations.service.mjs";

async function assessmentOf(ctx, session, course, assessmentId) {
  const assessment = await ctx.repos.assessments.findInCourse(identifier(assessmentId, "assessment"), course._id, { session });
  requireThat(assessment, 422, "Unknown assessment for this course.");
  return assessment;
}

// Who gets a mark: the enrolled students; for a resit, only those admitted to it.
async function rosterOf(ctx, session, course, assessment) {
  const enrolled = await ctx.repos.students.findEnrolledIn(course._id, { session });
  return assessment.type === "RESIT" ? enrolled.filter((s) => assessment.studentIds.includes(s._id)) : enrolled;
}

// Mark sheet: every enrolled student of the course with their mark.
export async function sheet(ctx, user, query) {
  const course = await courseFor(ctx, undefined, user, query.courseId);
  const assessment = await assessmentOf(ctx, undefined, course, query.assessmentId);
  const [students, marks] = await Promise.all([
    rosterOf(ctx, undefined, course, assessment),
    ctx.repos.marks.findForAssessment(course._id, assessment._id),
  ]);
  const grants = user.role === ROLES.TEACHER ? await ctx.repos.authorisations.findUsableGrantsIn(course._id, user._id, ctx.now()) : [];
  return {
    course: toApi(course),
    assessment: toApi(assessment),
    rows: students.map((s) => {
      const mark = marks.find((m) => m.studentId === s._id);
      return { student: toApi(s), mark: mark ? toApi(mark) : null, authorised: !!mark && grants.some((g) => g.markId === mark._id) };
    }),
  };
}

// Review queue (GET /marks?status=SUBMITTED, Figure 6) and teacher overview.
export async function listMarks(ctx, user, query = {}) {
  const filter = {};
  if (query.status) filter.status = identifier(query.status, "status");
  if (query.courseId) filter.courseId = (await courseFor(ctx, undefined, user, query.courseId))._id;
  else if (user.role === ROLES.TEACHER) filter.courseId = { $in: await ctx.repos.courses.idsAssignedTo(user._id) };
  if (query.assessmentId) filter.assessmentId = identifier(query.assessmentId, "assessment");
  if (query.semesterId) filter.semesterId = identifier(query.semesterId, "semester");
  return (await ctx.repos.marks.find(filter, { limit: 5000 })).map(toApi);
}

// FR7: partial drafts that the teacher can resume (UC7, 3a). All-or-nothing.
export async function saveDrafts(ctx, user, body) {
  requireThat(Array.isArray(body.scores) && body.scores.length > 0 && body.scores.length <= 500, 422, "Provide 1–500 student marks.");
  return ctx.tx(async (session) => {
    const { marks } = ctx.repos;
    const course = await courseFor(ctx, session, user, body.courseId);
    const assessment = await assessmentOf(ctx, session, course, body.assessmentId);
    const enrolled = await rosterOf(ctx, session, course, assessment);
    const seen = new Set();
    for (const row of body.scores) {
      const studentId = identifier(row.studentId, "student");
      requireThat(!seen.has(studentId), 422, "A student is repeated in this list.");
      seen.add(studentId);
      requireThat(enrolled.some((s) => s._id === studentId), 422, "A student is not actively enrolled in this course.");
      const absent = row.absent === true;
      requireThat(!absent || assessment.type === "RESIT", 422, "Only a resit accepts an absence.");
      const value = absent ? null : score(row.score, course.maxScore);
      const existing = await marks.findOneFor(studentId, course._id, assessment._id, { session });
      if (!existing) {
        requireThat(!row.version, 409, "The mark no longer exists. Refresh before saving.");
        const mark = await marks.insert(
          newDraftMark({ id: ctx.id(), studentId, course, assessmentId: assessment._id, score: value, absent, enteredBy: user._id, now: ctx.now() }),
          { session },
        );
        await audit(ctx, session, user, "MARK_CREATED", mark._id, null, mark);
        continue;
      }
      assertVersion(existing, row.version);
      requireThat(existing.status === MARK_STATUS.DRAFT, 403, "Use an authorised correction to change a submitted mark.");
      // A returned draft was already submitted: changing it consumes an authorisation (FR17).
      if (!isFreshDraft(existing)) {
        const grant = await findUsableGrant(ctx, session, user, existing._id);
        if (!grant) throw forbidden("An active administrator authorisation for this mark is required.");
        await consumeGrant(ctx, session, user, grant);
      }
      if (existing.score === value && !!existing.absent === absent) continue;
      await marks.updateVersioned(existing, { score: value, absent }, { session });
      await audit(ctx, session, user, "MARK_DRAFT_SAVED", existing._id, existing, { ...existing, score: value, absent });
    }
    return { saved: body.scores.length };
  });
}

// DRAFT → SUBMITTED for a complete list.
export async function submit(ctx, user, body) {
  return ctx.tx(async (session) => {
    const course = await courseFor(ctx, session, user, body.courseId);
    const assessment = await assessmentOf(ctx, session, course, body.assessmentId);
    const enrolled = await rosterOf(ctx, session, course, assessment);
    const marks = await ctx.repos.marks.find(
      { courseId: course._id, assessmentId: assessment._id, studentId: { $in: enrolled.map((s) => s._id) } },
      { session },
    );
    assertCompleteList(enrolled.length, marks);
    const drafts = marks.filter((m) => m.status === MARK_STATUS.DRAFT);
    requireThat(drafts.length > 0, 409, "There are no draft marks to submit.");
    for (const mark of drafts) {
      const changes = { status: MARK_STATUS.SUBMITTED, everSubmitted: true, submittedAt: ctx.now() };
      await ctx.repos.marks.updateVersioned(mark, changes, { session });
      await audit(ctx, session, user, "MARK_SUBMITTED", mark._id, mark, { ...mark, ...changes });
    }
    return { submitted: drafts.length };
  });
}

// Results Officer: validate, return with a reason, or publish.
export async function review(ctx, user, body, to) {
  const ids = identifiers(body.ids, "marks");
  const reason = to === MARK_STATUS.DRAFT ? text(body.reason, "return reason", 1000) : undefined;
  return ctx.tx(async (session) => {
    const { marks, users, courses, assessments, students } = ctx.repos;
    const rows = await marks.findByIds(ids, { session });
    requireThat(rows.length === ids.length, 404, "Mark not found.");
    const mailed = new Set();
    for (const mark of rows) {
      assertReview(mark, to);
      const changes = { status: to };
      if (to === MARK_STATUS.PUBLISHED) changes.publishedAt = ctx.now();
      if (reason) changes.returnReason = reason;
      await marks.updateVersioned(mark, changes, { session });
      await audit(ctx, session, user, REVIEW[to].action, mark._id, mark, { ...mark, ...changes });
      if (to === MARK_STATUS.DRAFT) {
        // Appendix A2: a returned mark comes with an authorisation for its teacher.
        const teacher = await users.findById(mark.enteredBy, { session });
        const grant = await createAuthorisation(ctx, session, {
          mark,
          requestedBy: mark.enteredBy,
          requestedName: teacher?.name ?? "Teacher",
          grantedBy: user._id,
          reason,
          origin: ORIGINS.RETURNED_BY_OFFICER,
        });
        await audit(ctx, session, user, "CORRECTION_GRANTED", grant._id, null, toApi(grant));
      }
      if (to === MARK_STATUS.PUBLISHED) {
        const [course, assessment] = await Promise.all([
          courses.findById(mark.courseId, { session }),
          assessments.findById(mark.assessmentId, { session }),
        ]);
        await notify(ctx, session, mark.studentId, { en: "New result published", fr: "Nouveau résultat publié" }, `${course?.title} · ${assessment?.label}`, "RESULT", {
          screen: "CourseResults",
          params: { courseId: mark.courseId },
        });
        if (!mailed.has(mark.studentId)) {
          mailed.add(mark.studentId);
          const student = await students.findById(mark.studentId, { session });
          await queueMail(
            ctx,
            session,
            student.email,
            { en: "A new result is available", fr: "Un nouveau résultat est disponible" },
            {
              en: "An academic result has been published. Sign in to Saint Jean Results to view your private result.",
              fr: "Un résultat académique a été publié. Connectez-vous à Saint Jean Résultats pour consulter votre résultat personnel.",
            },
            null,
            await studentLanguage(ctx, session, mark.studentId),
          );
        }
      }
    }
    return { updated: rows.length };
  });
}

// FR14: the Results Officer corrects directly; a teacher needs a usable authorisation.
export async function correct(ctx, user, markId, body) {
  return ctx.tx(async (session) => {
    const mark = await ctx.repos.marks.findById(identifier(markId, "mark"), { session });
    requireThat(mark, 404, "Mark not found.");
    const course = await courseFor(ctx, session, user, mark.courseId);
    assertVersion(mark, body.version);
    const value = score(body.score, course.maxScore);
    const reason = text(body.reason, "correction reason", 1000);
    let grant = null;
    if (user.role === ROLES.TEACHER && teacherNeedsAuthorisation(mark)) {
      grant = await findUsableGrant(ctx, session, user, mark._id);
      if (!grant) throw forbidden("An active administrator authorisation for this mark is required.");
      await consumeGrant(ctx, session, user, grant);
    }
    const changes = { score: value, absent: false, status: statusAfterCorrection(user.role, mark.status), correctionReason: reason, correctedBy: user._id };
    await ctx.repos.marks.updateVersioned(mark, changes, { session });
    // The final result and the batch positions are no longer official (FR11, FR13).
    await ctx.repos.finalResults.invalidateStudent(mark.studentId, mark.semesterId, { session });
    await audit(ctx, session, user, "MARK_CORRECTED", mark._id, mark, { ...mark, ...changes, reason, authorisationId: grant?._id ?? null });
    return { ok: true };
  });
}
