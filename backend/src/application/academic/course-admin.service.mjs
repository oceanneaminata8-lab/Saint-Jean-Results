// Use cases of the Course Administrator: the curriculum is dynamic (teaching
// units and their courses can be added, edited and removed) and course
// offerings can be deleted while no mark exists. Past academic years are never
// rewritten: edits propagate to offerings of the current and future years only.
import { requireThat } from "../../shared/errors.mjs";
import { identifier, integer, text } from "../../shared/validation.mjs";
import { yearStart } from "../../domain/academic/curriculum.mjs";
import { toApi } from "../../container.mjs";
import { audit, invalidateOfferingResults } from "../shared.mjs";
import { assertCourseScope, assertWholeProgram } from "./programScope.mjs";

const courseCode = (value) => {
  const code = text(value, "course code", 20).toUpperCase();
  requireThat(/^[A-Z0-9]+$/.test(code), 422, "Course codes use letters and digits only (e.g. INP3286).");
  return code;
};
const optionalHours = (value) => {
  if (value === undefined || value === null) return null;
  requireThat(typeof value === "object" && !Array.isArray(value), 422, "Give the hours as {cm, td, tp, ti, total}.");
  return Object.fromEntries(
    ["cm", "td", "tp", "ti", "total"].map((k) => [k, value[k] === null || value[k] === undefined || value[k] === "" ? null : integer(Number(value[k]), `${k.toUpperCase()} hours`, 0, 2000)]),
  );
};
const keywords = (value) =>
  Array.isArray(value) ? value.slice(0, 30).map((k) => text(k, "keyword", 80)) : [];

// Offerings of the current and future academic years (history stays as it was).
async function currentAndFutureYearIds(ctx, session) {
  const current = await ctx.repos.semesters.findCurrent({ session });
  const years = await ctx.repos.years.find({}, { session });
  // Without a current semester, only the latest year follows (history is never rewritten).
  const from = current ? yearStart(years.find((y) => y._id === current.yearId)?.label) : Math.max(...years.map((y) => yearStart(y.label)));
  return years.filter((y) => yearStart(y.label) >= from).map((y) => y._id);
}

async function loadUnit(ctx, session, unitId) {
  const unit = await ctx.repos.teachingUnits.findById(identifier(unitId, "teaching unit"), { session });
  requireThat(unit, 404, "Teaching unit not found.");
  return unit;
}

// ---- Teaching units

export async function addTeachingUnit(ctx, actor, programId, body) {
  return ctx.tx(async (session) => {
    const program = await ctx.repos.programs.findById(identifier(programId, "programme"), { session });
    requireThat(program, 404, "Programme not found.");
    assertWholeProgram(actor, program._id);
    const code = text(body.code, "teaching unit code", 20).toUpperCase();
    requireThat(/^[A-Z0-9]+$/.test(code), 422, "Teaching unit codes use letters and digits only (e.g. LP313).");
    const curriculumSemester = integer(body.curriculumSemester, "Curriculum semester", 1, program.durationYears * 2);
    const unit = {
      _id: `${program._id}:${code}`,
      programId: program._id,
      code,
      title: text(body.title, "teaching unit title"),
      credits: integer(body.credits, "Credits", 1, 30),
      curriculumSemester,
      level: Math.ceil(curriculumSemester / 2),
      courses: [],
    };
    await ctx.repos.teachingUnits.insert(unit, { session });
    await audit(ctx, session, actor, "TEACHING_UNIT_CREATED", unit._id, null, unit);
    return toApi(unit);
  });
}

export async function updateTeachingUnit(ctx, actor, unitId, body) {
  return ctx.tx(async (session) => {
    const unit = await loadUnit(ctx, session, unitId);
    assertWholeProgram(actor, unit.programId);
    const changes = {};
    if (body.title !== undefined) changes.title = text(body.title, "teaching unit title");
    if (body.credits !== undefined) changes.credits = integer(body.credits, "Credits", 1, 30);
    await ctx.repos.teachingUnits.updateById(unit._id, changes, { session });
    // Keep the denormalised TU of current and future offerings in step.
    const set = Object.fromEntries(Object.entries(changes).map(([k, v]) => [`teachingUnit.${k}`, v]));
    if (Object.keys(set).length) {
      const filter = { "teachingUnit.id": unit._id, academicYearId: { $in: await currentAndFutureYearIds(ctx, session) } };
      await ctx.repos.courses.updateMany(filter, { $set: set }, { session });
      // Credits weight the semester average: recompute the results that used them.
      if (changes.credits !== undefined && changes.credits !== unit.credits)
        await invalidateOfferingResults(ctx, session, await ctx.repos.courses.find(filter, { session }));
    }
    await audit(ctx, session, actor, "TEACHING_UNIT_UPDATED", unit._id, unit, { ...unit, ...changes });
    return { ok: true };
  });
}

export async function deleteTeachingUnit(ctx, actor, unitId) {
  return ctx.tx(async (session) => {
    const unit = await loadUnit(ctx, session, unitId);
    assertWholeProgram(actor, unit.programId);
    requireThat(!unit.courses.length, 409, "Remove the courses of this teaching unit first.");
    requireThat(!(await ctx.repos.courses.count({ "teachingUnit.id": unit._id }, { session })), 409, "This teaching unit has course offerings; delete them first.");
    await ctx.repos.teachingUnits.deleteById(unit._id, { session });
    await audit(ctx, session, actor, "TEACHING_UNIT_DELETED", unit._id, unit, null);
    return { ok: true };
  });
}

// ---- Courses of the curriculum (templates)

export async function addCurriculumCourse(ctx, actor, unitId, body) {
  return ctx.tx(async (session) => {
    const unit = await loadUnit(ctx, session, unitId);
    assertWholeProgram(actor, unit.programId);
    const code = courseCode(body.code);
    // Course codes are institution-wide (an offering id is code-year), so unique across programmes.
    const clash = await ctx.repos.teachingUnits.findOne({ "courses.code": code }, { session });
    requireThat(!clash, 409, `${code} already exists in ${clash?.code ?? "a programme"}.`);
    const course = {
      code,
      title: text(body.title, "course title"),
      coefficient: integer(Number(body.coefficient), "Coefficient", 1, 30),
      hours: optionalHours(body.hours),
      keywords: keywords(body.keywords),
    };
    await ctx.repos.teachingUnits.updateOne({ _id: unit._id }, { $push: { courses: course } }, { session });
    await audit(ctx, session, actor, "CURRICULUM_COURSE_ADDED", `${unit._id}:${code}`, null, course);
    return course;
  });
}

export async function updateCurriculumCourse(ctx, actor, unitId, code, body) {
  return ctx.tx(async (session) => {
    const unit = await loadUnit(ctx, session, unitId);
    assertWholeProgram(actor, unit.programId);
    const target = courseCode(code);
    const before = unit.courses.find((c) => c.code === target);
    requireThat(before, 404, `${target} is not a course of ${unit.code}.`);
    const after = { ...before };
    if (body.title !== undefined) after.title = text(body.title, "course title");
    if (body.coefficient !== undefined) after.coefficient = integer(Number(body.coefficient), "Coefficient", 1, 30);
    if (body.hours !== undefined) after.hours = optionalHours(body.hours);
    if (body.keywords !== undefined) after.keywords = keywords(body.keywords);
    await ctx.repos.teachingUnits.updateOne(
      { _id: unit._id, "courses.code": target },
      { $set: { "courses.$": after } },
      { session },
    );
    // Current and future offerings follow; their final results must be recalculated.
    const offerings = await ctx.repos.courses.find(
      { code: target, "teachingUnit.id": unit._id, academicYearId: { $in: await currentAndFutureYearIds(ctx, session) } },
      { session },
    );
    for (const offering of offerings) {
      await ctx.repos.courses.updateById(offering._id, { title: after.title, coefficient: after.coefficient, hours: after.hours }, { session });
      if (after.coefficient !== before.coefficient) await invalidateOfferingResults(ctx, session, [offering]);
    }
    await audit(ctx, session, actor, "CURRICULUM_COURSE_UPDATED", `${unit._id}:${target}`, before, after);
    return { ok: true, offeringsUpdated: offerings.length };
  });
}

// Removes the course from the programme. Existing offerings (and their marks) stay.
export async function removeCurriculumCourse(ctx, actor, unitId, code) {
  return ctx.tx(async (session) => {
    const unit = await loadUnit(ctx, session, unitId);
    assertWholeProgram(actor, unit.programId);
    const target = courseCode(code);
    const before = unit.courses.find((c) => c.code === target);
    requireThat(before, 404, `${target} is not a course of ${unit.code}.`);
    await ctx.repos.teachingUnits.updateOne({ _id: unit._id }, { $pull: { courses: { code: target } } }, { session });
    await audit(ctx, session, actor, "CURRICULUM_COURSE_REMOVED", `${unit._id}:${target}`, before, null);
    return { ok: true };
  });
}

// ---- Course offerings

// Deletes an offering while no mark has been entered (results history is never lost).
export async function deleteCourse(ctx, actor, courseId) {
  return ctx.tx(async (session) => {
    const course = await ctx.repos.courses.findById(identifier(courseId, "course"), { session });
    requireThat(course, 404, "Course not found.");
    assertCourseScope(actor, course);
    const marks = await ctx.repos.marks.count({ courseId: course._id }, { session });
    requireThat(!marks, 409, `${course.code} already has ${marks} mark(s); a course with results cannot be deleted.`, "COURSE_HAS_MARKS");
    const enrolled = await ctx.repos.students.find({ courseIds: course._id }, { session, projection: { _id: 1 } });
    await ctx.repos.students.updateMany({ courseIds: course._id }, { $pull: { courseIds: course._id } }, { session });
    for (const s of enrolled) await ctx.repos.finalResults.invalidateStudent(s._id, course.semesterId, { session });
    await ctx.repos.assessments.deleteForCourse(course._id, { session });
    await ctx.repos.courses.deleteById(course._id, { session });
    await audit(ctx, session, actor, "COURSE_DELETED", course._id, course, null);
    return { ok: true, unenrolled: enrolled.length };
  });
}
