// Use cases: course management (FR6), teacher assignment, assessment weights (FR11).
import { requireThat } from "../../shared/errors.mjs";
import { identifier, integer, text } from "../../shared/validation.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { assertCourseAccess, checkWeights, defaultAssessmentsFor } from "../../domain/academic/course.mjs";
import { offeringId } from "../../domain/academic/curriculum.mjs";
import { cohortsInYear } from "./curriculum.service.mjs";
import { toApi } from "../../container.mjs";
import { audit, invalidateOfferingResults } from "../shared.mjs";
import { assertCourseScope, courseScopeFilter } from "./programScope.mjs";

// Loads a course and applies FR6 (teachers: assigned courses only).
export async function courseFor(ctx, session, user, courseId) {
  const course = await ctx.repos.courses.findById(identifier(courseId, "course"), { session });
  requireThat(course, 404, "Course not found.");
  assertCourseAccess(course, user);
  return course;
}

// `resit` is set once the resit session is open: for staff, and for the students admitted to it only.
async function withAssessments(ctx, courses, user) {
  const ids = courses.map((c) => c._id);
  const [assessments, resits] = await Promise.all([ctx.repos.assessments.findForCourses(ids), ctx.repos.assessments.findResits(ids)]);
  const resitOf = (courseId) => {
    const r = resits.find((a) => a.courseId === courseId && (user.role !== ROLES.STUDENT || a.studentIds.includes(user.studentId)));
    return r ? { id: r._id, label: r.label } : null;
  };
  return courses.map((c) => ({
    ...toApi(c),
    assessments: assessments.filter((a) => a.courseId === c._id).map((a) => toApi(a)),
    resit: resitOf(c._id),
  }));
}

// Students: enrolled courses. Teachers: assigned courses. Other staff: all.
export async function listCourses(ctx, user, query = {}) {
  const filter = {};
  if (query.semesterId) filter.semesterId = identifier(query.semesterId, "semester");
  if (query.batchId) filter.batchIds = identifier(query.batchId, "batch");
  if (user.role === ROLES.TEACHER) filter.teacherIds = user._id;
  if (user.role === ROLES.STUDENT) filter._id = { $in: (await ctx.repos.students.findById(user.studentId))?.courseIds ?? [] };
  // Arranged like the programme: curriculum semester, teaching unit, course code.
  const courses = await ctx.repos.courses.find({ $and: [filter, courseScopeFilter(user)] }, { sort: { curriculumSemester: 1, "teachingUnit.code": 1, code: 1 } });
  return withAssessments(ctx, courses, user);
}

// Opens one curriculum course in a semester (the usual way is openOfferings,
// which opens a whole year for every cohort). The course must exist in the
// teaching unit, so offerings always match the official programme.
export async function createCourse(ctx, actor, body) {
  return ctx.tx(async (session) => {
    const semester = await ctx.repos.semesters.findById(identifier(body.semesterId, "semester"), { session });
    const unit = await ctx.repos.teachingUnits.findById(identifier(body.teachingUnitId, "teaching unit"), { session });
    requireThat(semester && unit, 422, "Select a valid semester and teaching unit.");
    const year = await ctx.repos.years.findById(semester.yearId, { session });
    const code = text(body.code, "course code", 30).toUpperCase();
    const template = unit.courses.find((c) => c.code === code);
    requireThat(template, 422, `${code} is not a course of ${unit.code}.`);
    requireThat(
      (unit.curriculumSemester - 1) % 2 === semester.number - 1,
      422,
      `${unit.code} belongs to S${unit.curriculumSemester}; open it in semester ${((unit.curriculumSemester - 1) % 2) + 1} of a year.`,
    );
    const course = {
      _id: offeringId(code, year.label),
      code,
      title: template.title,
      coefficient: template.coefficient,
      maxScore: integer(body.maxScore ?? 20, "Maximum score", 1, 100),
      hours: template.hours,
      semesterId: semester._id,
      academicYearId: semester.yearId,
      programId: unit.programId,
      level: unit.level,
      curriculumSemester: unit.curriculumSemester,
      teachingUnit: { id: unit._id, code: unit.code, title: unit.title, credits: unit.credits },
      teacherIds: [],
      batchIds: [],
    };
    // The class taking it: cohorts at the course's level that year (members who had joined by then).
    const program = await ctx.repos.programs.findById(unit.programId, { session });
    const cohorts = program ? (await cohortsInYear(ctx, session, program, year)).filter((c) => c.level === unit.level) : [];
    course.batchIds = cohorts.map((cohort) => cohort.batch._id);
    assertCourseScope(actor, course);
    await ctx.repos.courses.insert(course, { session });
    await ctx.repos.assessments.insertMany(defaultAssessmentsFor(course._id, (order) => `${course._id}:${order + 1}`, course.level), { session });
    const joinedBy = (await ctx.repos.years.find({}, { session })).filter((y) => y.label <= year.label).map((y) => y._id);
    const members = await ctx.repos.students.find(
      { batchId: { $in: cohorts.map((c) => c.batch._id) }, enrolmentStatus: "ACTIVE", joinedYearId: { $in: joinedBy }, courseIds: { $ne: course._id } },
      { session, projection: { _id: 1 } },
    );
    if (members.length) {
      await ctx.repos.students.updateMany({ _id: { $in: members.map((m) => m._id) } }, { $addToSet: { courseIds: course._id } }, { session });
      // Their course set for this semester changed: final results must be recalculated.
      for (const m of members) await ctx.repos.finalResults.invalidateStudent(m._id, semester._id, { session });
    }
    await audit(ctx, session, actor, "COURSE_CREATED", course._id, null, { ...course, enrolled: members.length });
    return { ...toApi(course), enrolled: members.length };
  });
}

export async function updateCourse(ctx, actor, courseId, body) {
  return ctx.tx(async (session) => {
    const course = await courseFor(ctx, session, actor, courseId);
    assertCourseScope(actor, course);
    const changes = {};
    if (body.title !== undefined) changes.title = text(body.title, "course title");
    if (body.coefficient !== undefined) changes.coefficient = integer(body.coefficient, "Coefficient", 1, 30);
    if (body.teacherIds !== undefined) {
      requireThat(Array.isArray(body.teacherIds) && body.teacherIds.length <= 5, 422, "Select up to five teachers.");
      const ids = [...new Set(body.teacherIds.map((t) => identifier(t, "teacher")))];
      const count = await ctx.repos.users.count({ _id: { $in: ids }, role: ROLES.TEACHER, status: "ACTIVE" }, { session });
      requireThat(count === ids.length, 422, "Select active teachers.");
      changes.teacherIds = ids;
    }
    if (body.batchIds !== undefined) {
      requireThat(Array.isArray(body.batchIds) && body.batchIds.length <= 100, 422, "Select up to 100 batches.");
      const batchIds = [...new Set(body.batchIds.map((id) => identifier(id, "batch")))].sort();
      const currentBatchIds = [...new Set(course.batchIds ?? [])].sort();
      const year = await ctx.repos.years.findById(course.academicYearId, { session });
      const program = await ctx.repos.programs.findById(course.programId, { session });
      const validCohorts = year && program ? await cohortsInYear(ctx, session, program, year) : [];
      requireThat(
        batchIds.every((id) => validCohorts.some((cohort) => cohort.batch._id === id && cohort.level === course.level)),
        422,
        "Select batches in this programme and level for the course's academic year.",
      );
      if (actor.role === ROLES.ADMIN && actor.managedBatchIds?.length)
        requireThat(
          [...batchIds, ...currentBatchIds].every((id) => (batchIds.includes(id) && currentBatchIds.includes(id)) || actor.managedBatchIds.includes(id)),
          403,
          "A selected batch is outside your administrator scope.",
        );

      if (JSON.stringify(batchIds) !== JSON.stringify(currentBatchIds)) {
        const currentEnrollment = await ctx.repos.students.find(
          { courseIds: course._id },
          { session, projection: { _id: 1, batchId: 1 } },
        );
        const selectedBatches = new Set(batchIds);
        const priorEnrollment = currentEnrollment.filter((student) => !selectedBatches.has(student.batchId));
        if (priorEnrollment.length) {
          const marks = await ctx.repos.marks.count({ courseId: course._id, studentId: { $in: priorEnrollment.map((s) => s._id) } }, { session });
          requireThat(!marks, 409, "A batch with recorded marks cannot be removed from this course.", "COURSE_BATCH_HAS_MARKS");
        }

        const admittedYears = year
          ? (await ctx.repos.years.find({}, { session })).filter((candidate) => candidate.label <= year.label).map((candidate) => candidate._id)
          : [];
        const nextEnrollment = batchIds.length
          ? await ctx.repos.students.find(
              { batchId: { $in: batchIds }, enrolmentStatus: "ACTIVE", joinedYearId: { $in: admittedYears } },
              { session, projection: { _id: 1, batchId: 1 } },
            )
          : [];
        const removedIds = priorEnrollment.map((s) => s._id);
        if (removedIds.length) {
          await ctx.repos.students.updateMany({ _id: { $in: removedIds } }, { $pull: { courseIds: course._id } }, { session });
          for (const student of priorEnrollment) {
            await ctx.repos.finalResults.invalidateStudent(student._id, course.semesterId, { session });
            await ctx.repos.finalResults.invalidateRanking(student.batchId, course.semesterId, { session });
          }
        }
        const alreadyEnrolled = new Set(currentEnrollment.map((student) => student._id));
        const newlyEnrolled = nextEnrollment.filter((student) => !alreadyEnrolled.has(student._id)).map((student) => student._id);
        if (newlyEnrolled.length) {
          await ctx.repos.students.updateMany({ _id: { $in: newlyEnrolled } }, { $addToSet: { courseIds: course._id } }, { session });
          for (const student of nextEnrollment.filter((s) => newlyEnrolled.includes(s._id))) {
            await ctx.repos.finalResults.invalidateStudent(student._id, course.semesterId, { session });
            await ctx.repos.finalResults.invalidateRanking(student.batchId, course.semesterId, { session });
          }
        }
        changes.batchIds = batchIds;
      }
    }
    await ctx.repos.courses.updateById(course._id, changes, { session });
    if (changes.coefficient !== undefined && changes.coefficient !== course.coefficient) await invalidateOfferingResults(ctx, session, [course]);
    await audit(ctx, session, actor, "COURSE_UPDATED", course._id, course, { ...course, ...changes });
    return { ok: true };
  });
}

export async function listAssessments(ctx, user, courseId) {
  const course = await courseFor(ctx, undefined, user, courseId);
  return (await ctx.repos.assessments.findForCourses([course._id])).map((assessment) => toApi(assessment));
}

export async function proposeAssessmentPlan(ctx, actor, courseId, body) {
  return ctx.tx(async (session) => {
    const course = await courseFor(ctx, session, actor, courseId);
    requireThat(actor.role === ROLES.TEACHER, 403, "Only an assigned teacher can propose an assessment plan.");
    const assessments = await ctx.repos.assessments.findForCourses([course._id], { session });
    requireThat(Array.isArray(body.assessments) && body.assessments.length === assessments.length, 422, "Provide a method, procedure and weight for every assessment.");
    requireThat(!assessments.some((assessment) => assessment.proposal?.status === "PENDING"), 409, "Wait for the administrator to review the current proposal.");

    const proposedById = new Map();
    for (const row of body.assessments) {
      const assessmentId = identifier(row.assessmentId, "assessment");
      requireThat(!proposedById.has(assessmentId), 422, "An assessment is repeated in this proposal.");
      const weight = row.weight;
      requireThat(typeof weight === "number" && Number.isFinite(weight) && weight >= 0 && weight <= 100, 422, "Assessment weights must be between 0 and 100.");
      proposedById.set(assessmentId, {
        method: text(row.method, "evaluation method", 120),
        procedure: text(row.procedure, "evaluation procedure", 1000),
        weight,
      });
    }
    requireThat(assessments.every((assessment) => proposedById.has(assessment._id)), 422, "Include every assessment in the proposal.");
    checkWeights(Object.fromEntries(assessments.map((assessment) => [assessment._id, proposedById.get(assessment._id).weight])));

    const proposedAt = ctx.now();
    for (const assessment of assessments) {
      const proposal = { ...proposedById.get(assessment._id), proposedBy: actor._id, proposedAt, status: "PENDING" };
      await ctx.repos.assessments.updateById(assessment._id, { proposal }, { session });
    }
    await audit(ctx, session, actor, "ASSESSMENT_PLAN_PROPOSED", course._id, null, {
      assessments: assessments.map((assessment) => ({ assessmentId: assessment._id, ...proposedById.get(assessment._id) })),
    });
    return { ok: true };
  });
}

export async function reviewAssessmentPlan(ctx, actor, courseId, body) {
  requireThat(["APPROVE", "REQUEST_CHANGES"].includes(body.action), 422, "Choose whether to approve the plan or request changes.");
  const reason = body.action === "REQUEST_CHANGES" ? text(body.reason, "change request", 1000) : undefined;
  return ctx.tx(async (session) => {
    const course = await courseFor(ctx, session, actor, courseId);
    assertCourseScope(actor, course);
    const assessments = await ctx.repos.assessments.findForCourses([course._id], { session });
    requireThat(assessments.length > 0 && assessments.every((assessment) => assessment.proposal?.status === "PENDING"), 409, "A complete pending assessment proposal is required.");
    checkWeights(Object.fromEntries(assessments.map((assessment) => [assessment._id, assessment.proposal.weight])));
    const reviewedAt = ctx.now();
    let weightsChanged = false;
    const reviewedProposals = [];
    for (const assessment of assessments) {
      const proposal = {
        ...assessment.proposal,
        status: body.action === "APPROVE" ? "APPROVED" : "CHANGES_REQUESTED",
        reviewedBy: actor._id,
        reviewedAt,
        reviewReason: reason ?? null,
      };
      const changes = { proposal };
      if (body.action === "APPROVE") {
        changes.method = assessment.proposal.method;
        changes.procedure = assessment.proposal.procedure;
        changes.weight = assessment.proposal.weight;
        weightsChanged ||= assessment.weight !== assessment.proposal.weight;
      }
      await ctx.repos.assessments.updateById(assessment._id, changes, { session });
      reviewedProposals.push({ assessmentId: assessment._id, ...proposal });
    }
    if (body.action === "APPROVE" && weightsChanged) await invalidateOfferingResults(ctx, session, [course]);
    await audit(ctx, session, actor, body.action === "APPROVE" ? "ASSESSMENT_PLAN_APPROVED" : "ASSESSMENT_PLAN_CHANGES_REQUESTED", course._id, null, {
      reason: reason ?? null,
      assessments: reviewedProposals,
    });
    return { ok: true };
  });
}
