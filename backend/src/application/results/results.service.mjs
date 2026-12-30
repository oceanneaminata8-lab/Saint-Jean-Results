// Use cases: compute, validate and publish final marks (FR11). Rules: domain/results.
import { requireThat } from "../../shared/errors.mjs";
import { identifier } from "../../shared/validation.mjs";
import { assertCourseWeights } from "../../domain/academic/course.mjs";
import {
  FINAL_STATUS,
  RANKING_STATUS,
  courseMark,
  semesterAverage,
  teachingUnitResults,
  finalResultId,
  inputsAreCurrent,
  previousStatus,
} from "../../domain/results/finalMark.mjs";
import { toApi } from "../../container.mjs";
import { audit, notify } from "../shared.mjs";
import { publicFinal } from "../students/students.service.mjs";

async function period(ctx, session, body) {
  const semester = await ctx.repos.semesters.findById(identifier(body.semesterId, "semester"), { session });
  requireThat(semester, 422, "Select a valid semester.");
  return { semester, batchId: body.batchId ? identifier(body.batchId, "batch") : undefined };
}

export async function listFinals(ctx, query = {}) {
  const semesterId = identifier(query.semesterId, "semester");
  const batchId = query.batchId ? identifier(query.batchId, "batch") : undefined;
  const finals = await ctx.repos.finalResults.findForPeriod(semesterId, batchId);
  const students = await ctx.repos.students.findByIds(finals.map((f) => f.studentId), { projection: { matricule: 1, name: 1 } });
  return finals
    .map((f) => ({
      ...publicFinal(f),
      studentId: f.studentId,
      student: toApi(students.find((s) => s._id === f.studentId)),
      position: f.position ?? null,
      total: f.total ?? null,
      rankingStatus: f.rankingStatus,
    }))
    .sort((a, b) => (a.student?.matricule ?? "").localeCompare(b.student?.matricule ?? ""));
}

export async function compute(ctx, actor, body) {
  requireThat(body.weights === undefined, 422, "Assessment weights must be approved from a teacher proposal.", "WEIGHTS_REQUIRE_APPROVAL");
  return ctx.tx(async (session) => {
    const { semester, batchId } = await period(ctx, session, body);
    const { students, courses, assessments, marks, finalResults } = ctx.repos;
    const enrolled = await students.find({ enrolmentStatus: "ACTIVE", ...(batchId ? { batchId } : {}) }, { session });
    requireThat(enrolled.length > 0, 422, "No students in this batch.");
    const semesterCourses = await courses.find(
      { semesterId: semester._id, _id: { $in: [...new Set(enrolled.flatMap((s) => s.courseIds))] } },
      { session },
    );
    // The class of the semester: students enrolled in a course of this semester (cohorts not
    // studying this semester, and members who joined the cohort later, are left out).
    const population = enrolled.filter((s) => semesterCourses.some((c) => s.courseIds.includes(c._id)));
    requireThat(population.length > 0, 422, "No courses in this semester for these students.");
    const allAssessments = await assessments.findForCourses(semesterCourses.map((c) => c._id), { session });
    const resits = await assessments.findResits(semesterCourses.map((c) => c._id), { session });
    for (const course of semesterCourses) {
      const courseAssessments = allAssessments.filter((assessment) => assessment.courseId === course._id);
      requireThat(
        courseAssessments.every((assessment) => assessment.method && assessment.procedure),
        422,
        `The assessment plan for ${course.code} must be approved before calculation.`,
        "ASSESSMENT_PLAN_NOT_APPROVED",
      );
      assertCourseWeights(course, courseAssessments);
    }
    const allMarks = await marks.find({ semesterId: semester._id, studentId: { $in: population.map((s) => s._id) } }, { session });
    for (const student of population) {
      const own = semesterCourses.filter((c) => student.courseIds.includes(c._id));
      requireThat(own.length > 0, 422, `No courses in this semester for ${student.matricule}.`);
      const parts = own.map((course) =>
        courseMark({ student, course, assessments: [...allAssessments, ...resits].filter((a) => a.courseId === course._id), marks: allMarks }),
      );
      const _id = finalResultId(student._id, semester._id);
      const before = await finalResults.findById(_id, { session });
      const summaries = parts.map((p) => p.summary);
      const units = teachingUnitResults(summaries, own);
      const doc = {
        studentId: student._id,
        yearId: semester.yearId,
        semesterId: semester._id,
        batchId: student.batchId,
        courses: summaries,
        teachingUnits: units,
        finalAverage: semesterAverage(units),
        creditsEarned: units.reduce((a, u) => a + u.creditsEarned, 0),
        creditsTotal: units.reduce((a, u) => a + u.credits, 0),
        weights: Object.fromEntries(allAssessments.filter((a) => a.courseId === own[0]._id).map((a) => [a.label, a.weight])),
        inputs: parts.flatMap((p) => p.inputs),
        status: FINAL_STATUS.DRAFT,
        position: null,
        total: null,
        rankingStatus: RANKING_STATUS.NONE,
        computedAt: ctx.now(),
      };
      await finalResults.replace(_id, doc, { session });
      await audit(ctx, session, actor, "FINAL_COMPUTED", _id, before, doc);
    }
    for (const batch of new Set(population.map((s) => s.batchId))) await finalResults.invalidateRanking(batch, semester._id, { session });
    return { computed: population.length };
  });
}

// DRAFT → VALIDATED → PUBLISHED; refused if an input mark changed since the calculation.
export async function transition(ctx, actor, body, to) {
  return ctx.tx(async (session) => {
    const { semester, batchId } = await period(ctx, session, body);
    const rows = await ctx.repos.finalResults.findForPeriod(semester._id, batchId, { session });
    requireThat(rows.length > 0, 422, "Calculate final marks first.");
    const current = await ctx.repos.marks.findByIds(rows.flatMap((r) => r.inputs.map((i) => i.id)), {
      session,
      projection: { version: 1, status: 1 },
    });
    for (const row of rows) {
      requireThat(row.status === previousStatus(to), 409, "Validate final results before publishing.");
      requireThat(inputsAreCurrent(row, current), 409, "Assessment marks changed. Recalculate the final results.");
      await ctx.repos.finalResults.updateById(row._id, { status: to }, { session });
      await audit(ctx, session, actor, `FINAL_${to}`, row._id, { status: row.status }, { status: to });
      if (to === FINAL_STATUS.PUBLISHED) await notify(ctx, session, row.studentId, { en: "Final results published", fr: "Résultats finaux publiés" }, semester.name, "FINAL", { screen: "FinalResults" });
    }
    return { updated: rows.length };
  });
}
