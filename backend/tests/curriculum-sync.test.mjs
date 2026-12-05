import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helpers.mjs";
import { GRID_TOTALS, PROGRAM, TEACHING_UNITS } from "../src/infrastructure/database/curriculum/lp-adde-2019.mjs";
import { synchronizeOfficialCurriculum } from "../src/application/academic/officialCurriculumSync.service.mjs";

test("official catalogue course and semester totals match the teaching grid", () => {
  const courses = TEACHING_UNITS.flatMap((unit) => unit.courses);
  assert.equal(TEACHING_UNITS.length, 25);
  assert.equal(courses.length, 56);
  assert.equal(new Set(courses.map((course) => course.code)).size, courses.length);

  for (const unit of TEACHING_UNITS)
    assert.equal(unit.courses.reduce((total, course) => total + course.coefficient, 0), unit.credits, unit.code);

  for (const [semester, expected] of Object.entries(GRID_TOTALS)) {
    const units = TEACHING_UNITS.filter((unit) => unit.curriculumSemester === Number(semester));
    const semesterCourses = units.flatMap((unit) => unit.courses);
    assert.equal(units.reduce((total, unit) => total + unit.credits, 0), expected.credits, `S${semester} credits`);
    for (const key of ["cm", "td", "tp", "ti", "total"])
      assert.equal(semesterCourses.reduce((total, course) => total + (course.hours?.[key] ?? 0), 0), expected[key], `S${semester} ${key}`);
  }
});

test("official curriculum sync updates active offerings while preserving history and records", async (t) => {
  const f = await fixture(t);
  const unitId = `${PROGRAM._id}:LP212`;
  const currentCourseId = "INP2133-2026";
  const historicalCourseId = "INP2133-2025";
  const currentBefore = await f.db.collection("courses").findOne({ _id: currentCourseId });
  const historicalBefore = await f.db.collection("courses").findOne({ _id: historicalCourseId });
  assert.ok(currentBefore);
  assert.ok(historicalBefore);

  await f.db.collection("teachingUnits").updateOne(
    { _id: unitId, "courses.code": "INP2133" },
    {
      $set: {
        title: "Outdated unit title",
        credits: 12,
        "courses.$.title": "Outdated course title",
        "courses.$.coefficient": 8,
      },
    },
  );
  await f.db.collection("courses").updateOne(
    { _id: currentCourseId },
    {
      $set: {
        title: "Outdated course title",
        coefficient: 8,
        teachingUnit: { ...currentBefore.teachingUnit, title: "Outdated unit title", credits: 12 },
      },
    },
  );
  await f.db.collection("courses").updateOne({ _id: historicalCourseId }, { $set: { title: "Historical title" } });
  // Administrator additions that the sync must keep: an extra course in the unit and a new intake year.
  const officialCourseBefore = TEACHING_UNITS.find((unit) => unit.code === "LP212").courses.find((course) => course.code === "INP2133");
  await f.db.collection("teachingUnits").updateOne(
    { _id: unitId },
    { $push: { courses: { ...officialCourseBefore, code: "CUSTOM1", title: "Custom course" } } },
  );
  await f.db.collection("programs").updateOne({ _id: PROGRAM._id }, { $addToSet: { intakes: "2030–2031" } });

  const studentBefore = await f.db.collection("students").findOne({ _id: "brice" });
  const marksBefore = await f.db.collection("marks").countDocuments({ courseId: currentCourseId });
  const assessmentsBefore = await f.db.collection("assessments").countDocuments({ courseId: currentCourseId });

  const result = await synchronizeOfficialCurriculum(f.ctx);
  const officialUnit = TEACHING_UNITS.find((unit) => unit.code === "LP212");
  const officialCourse = officialUnit.courses.find((course) => course.code === "INP2133");
  const unitAfter = await f.db.collection("teachingUnits").findOne({ _id: unitId });
  const currentAfter = await f.db.collection("courses").findOne({ _id: currentCourseId });
  const historicalAfter = await f.db.collection("courses").findOne({ _id: historicalCourseId });
  const studentAfter = await f.db.collection("students").findOne({ _id: "brice" });

  assert.equal(unitAfter.title, officialUnit.title);
  assert.equal(unitAfter.credits, officialUnit.credits);
  assert.deepEqual(unitAfter.courses.find((course) => course.code === officialCourse.code), officialCourse);
  assert.equal(currentAfter.title, officialCourse.title);
  assert.equal(currentAfter.coefficient, officialCourse.coefficient);
  assert.deepEqual(currentAfter.hours, officialCourse.hours);
  assert.deepEqual(currentAfter.teachingUnit, {
    id: unitId,
    code: officialUnit.code,
    title: officialUnit.title,
    credits: officialUnit.credits,
  });
  assert.deepEqual(currentAfter.teacherIds, currentBefore.teacherIds);
  assert.deepEqual(currentAfter.batchIds, currentBefore.batchIds);
  assert.equal(historicalAfter.title, "Historical title");
  assert.ok(unitAfter.courses.some((course) => course.code === "CUSTOM1"), "custom course kept");
  assert.ok((await f.db.collection("programs").findOne({ _id: PROGRAM._id })).intakes.includes("2030–2031"), "added intake kept");
  assert.deepEqual(studentAfter.courseIds, studentBefore.courseIds);
  assert.equal(await f.db.collection("marks").countDocuments({ courseId: currentCourseId }), marksBefore);
  assert.equal(await f.db.collection("assessments").countDocuments({ courseId: currentCourseId }), assessmentsBefore);
  assert.equal(result.offeringsUpdated, 1);
  assert.equal(result.resultsInvalidated, 1);

  const repeated = await synchronizeOfficialCurriculum(f.ctx);
  assert.equal(repeated.programCreated, false);
  assert.equal(repeated.teachingUnitsCreated, 0);
  assert.equal(repeated.teachingUnitsUpdated, 0);
  assert.equal(repeated.offeringsUpdated, 0);
});

test("official curriculum sync leaves offerings that would change level or semester for review", async (t) => {
  const f = await fixture(t);
  const courseId = "INP2133-2026";
  const before = await f.db.collection("courses").findOne({ _id: courseId });
  const misplaced = before.curriculumSemester === 1 ? 2 : before.curriculumSemester - 1;
  await f.db.collection("courses").updateOne({ _id: courseId }, { $set: { curriculumSemester: misplaced, title: "Outdated course title" } });

  const result = await synchronizeOfficialCurriculum(f.ctx);
  const after = await f.db.collection("courses").findOne({ _id: courseId });

  assert.deepEqual(result.needsReview, [courseId]);
  assert.equal(after.curriculumSemester, misplaced);
  assert.equal(after.title, "Outdated course title");
});
