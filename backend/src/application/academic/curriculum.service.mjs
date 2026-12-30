import { createHash } from "node:crypto";
// Use cases: consult a programme's curriculum, and open the course offerings of
// an academic year for every cohort that follows the programme (each cohort gets
// the two curriculum semesters of its level that year) and enrol its students.
import { requireThat } from "../../shared/errors.mjs";
import { identifier } from "../../shared/validation.mjs";
import {
  buildOfferings,
  curriculumSemesterOf,
  followsProgram,
  isStudyLevel,
  levelInYear,
  semesterTotals,
} from "../../domain/academic/curriculum.mjs";
import { defaultAssessmentsFor } from "../../domain/academic/course.mjs";
import { toApi } from "../../container.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { audit, notify } from "../shared.mjs";
import { assertProgramScope, assertWholeProgram } from "./programScope.mjs";

// Students see their own programme once the administration has made it available.
export async function programFor(ctx, user, programId, { allowArchived = false } = {}) {
  const program = await ctx.repos.programs.findById(identifier(programId, "programme"));
  requireThat(program, 404, "Programme not found.");
  assertProgramScope(user, program._id);
  if (user.role === ROLES.STUDENT) {
    const student = await ctx.repos.students.findById(user.studentId);
    requireThat(student?.programId === program._id, 403, "This is not your programme.", "FORBIDDEN");
    if (!allowArchived)
      requireThat(program.status === "PUBLISHED", 403, "The programme has not yet been made available by the administration.", "PROGRAMME_NOT_PUBLISHED");
  }
  return program;
}

export async function setPublication(ctx, actor, programId, body) {
  const published = body.published === true;
  return ctx.tx(async (session) => {
    const program = await ctx.repos.programs.findById(identifier(programId, "programme"), { session });
    requireThat(program, 404, "Programme not found.");
    assertWholeProgram(actor, program._id);
    const changes = published
      ? { status: "PUBLISHED", publishedAt: ctx.now(), publishedBy: actor._id }
      : { status: "DRAFT", publishedAt: null, publishedBy: null };
    await ctx.repos.programs.updateById(program._id, changes, { session });
    if (published && program.status !== "PUBLISHED")
      for (const s of await ctx.repos.students.find({ programId: program._id, enrolmentStatus: "ACTIVE" }, { session, projection: { _id: 1 } }))
        await notify(ctx, session, s._id, { en: "Your programme is available", fr: "Votre programme est disponible" }, { en: `${program.degree}, ${program.option ?? program.name} (version ${program.version})`, fr: `${program.degree}, ${program.option ?? program.name} (version ${program.version})` }, "PROGRAMME", { screen: "Tabs", params: { screen: "Programme" } });
    await audit(ctx, session, actor, published ? "PROGRAMME_PUBLISHED" : "PROGRAMME_WITHDRAWN", program._id, { status: program.status }, changes);
    return { ok: true, status: changes.status };
  });
}

export async function getCurriculum(ctx, user, programId) {
  const program = await programFor(ctx, user, programId);
  const units = await ctx.repos.teachingUnits.findForProgram(program._id);
  return { program: toApi(program), semesters: curriculumSemesters(units) };
}

function curriculumSemesters(units) {
  const semesters = [...new Set(units.map((u) => u.curriculumSemester))].sort((a, b) => a - b);
  return semesters.map((s) => ({
    curriculumSemester: s,
    level: Math.ceil(s / 2),
    ...semesterTotals(units, s),
    teachingUnits: units.filter((u) => u.curriculumSemester === s).map(toApi),
  }));
}

export const MAX_PROGRAMME_PDF = 15 * 1024 * 1024;

// Publishes the programme of an academic year. With `pdf` (the official document uploaded by the
// administration) students download that file; without it they get the PDF generated from the curriculum.
export async function createProgrammeVersion(ctx, actor, programId, body, pdf = null) {
  if (pdf) {
    requireThat(Buffer.isBuffer(pdf) && pdf.length > 0, 422, "Choose the programme PDF to upload.");
    requireThat(pdf.length <= MAX_PROGRAMME_PDF, 413, "The PDF is larger than 15 MB.");
    requireThat(pdf.subarray(0, 5).toString("latin1") === "%PDF-", 422, "The file is not a PDF.", "NOT_A_PDF");
  }
  return ctx.tx(async (session) => {
    const program = await ctx.repos.programs.findById(identifier(programId, "programme"), { session });
    const year = await ctx.repos.years.findById(identifier(body.yearId, "academic year"), { session });
    requireThat(program && year, 422, "Select a valid programme and academic year.");
    assertWholeProgram(actor, program._id);
    const units = await ctx.repos.teachingUnits.findForProgram(program._id, { session });
    const existing = await ctx.repos.programmeVersions.find({ programId: program._id, academicYearId: year._id }, { session });
    const revision = existing.reduce((highest, version) => Math.max(highest, version.revision), 0) + 1;
    await ctx.repos.programmeVersions.updateMany(
      { programId: program._id, academicYearId: year._id, current: true },
      { $set: { current: false } },
      { session },
    );
    const { _id, createdAt: _createdAt, updatedAt: _updatedAt, ...metadata } = program;
    const version = {
      _id: ctx.id(),
      programId: program._id,
      academicYearId: year._id,
      yearLabel: year.label,
      revision,
      programSnapshot: { id: _id, ...metadata },
      semesters: curriculumSemesters(units),
      status: "PUBLISHED",
      current: true,
      publishedAt: ctx.now(),
      publishedBy: actor._id,
      document: pdf
        ? {
            fileName: String(body.fileName || `${program.code}-${year.label}.pdf`).replace(/[^\w .()-]/g, "_").slice(0, 120),
            size: pdf.length,
            sha256: createHash("sha256").update(pdf).digest("hex"),
          }
        : null,
    };
    await ctx.repos.programmeVersions.insert(version, { session });
    if (pdf) await ctx.repos.programmeDocuments.insert({ _id: version._id, ...version.document, data: pdf, uploadedBy: actor._id }, { session });
    await audit(ctx, session, actor, "PROGRAMME_VERSION_PUBLISHED", version._id, null, {
      programId: program._id,
      yearId: year._id,
      yearLabel: year.label,
      revision,
      document: version.document,
    });
    return {
      id: version._id,
      hasDocument: !!version.document,
      programId: version.programId,
      academicYearId: version.academicYearId,
      yearLabel: version.yearLabel,
      revision: version.revision,
      current: version.current,
      publishedAt: version.publishedAt,
    };
  });
}

export async function listProgrammeVersions(ctx, user, programId) {
  const program = await programFor(ctx, user, programId, { allowArchived: true });
  const rows = await ctx.repos.programmeVersions.find(
    { programId: program._id, status: "PUBLISHED" },
    { sort: { yearLabel: -1, revision: -1 } },
  );
  return rows.map((row) => ({
    id: row._id,
    hasDocument: !!row.document,
    programId: row.programId,
    academicYearId: row.academicYearId,
    yearLabel: row.yearLabel,
    revision: row.revision,
    current: row.current,
    publishedAt: row.publishedAt,
  }));
}

export async function getProgrammeVersion(ctx, user, versionId) {
  const version = await ctx.repos.programmeVersions.findById(identifier(versionId, "programme version"));
  requireThat(version && version.status === "PUBLISHED", 404, "Programme version not found.");
  await programFor(ctx, user, version.programId, { allowArchived: true });
  return {
    id: version._id,
    program: version.programSnapshot,
    academicYearId: version.academicYearId,
    academicYearLabel: version.yearLabel,
    revision: version.revision,
    semesters: version.semesters,
    document: version.document ?? null,
  };
}

// The cohorts (batches) of a programme with their level in a given year.
export async function cohortsInYear(ctx, session, program, year) {
  const batches = await ctx.repos.batches.find({ programId: program._id }, { session });
  const intakeYears = await ctx.repos.years.findByIds(batches.map((b) => b.yearId), { session });
  return batches
    .map((batch) => {
      const intake = intakeYears.find((y) => y._id === batch.yearId);
      return { batch, intake, level: intake ? levelInYear(intake.label, year.label) : 0 };
    })
    .filter((c) => c.intake && followsProgram(program, c.intake.label) && isStudyLevel(program, c.level));
}

// Idempotent: existing offerings are kept; missing ones are created with the
// default assessments; active students of each cohort are enrolled.
export async function openOfferingsInSession(ctx, session, actor, program, year) {
  const { semesters, teachingUnits, courses, assessments, students } = ctx.repos;
  const yearSemesters = (await semesters.find({ yearId: year._id }, { session })).sort((a, b) => a.number - b.number);
  requireThat(yearSemesters.length, 422, "Create the semesters of this academic year first.");
  const cohorts = await cohortsInYear(ctx, session, program, year);
  let created = 0;
  let enrolled = 0;
  const summary = [];
  for (const cohort of cohorts) {
    const units = await teachingUnits.findForSemesters(
      program._id,
      yearSemesters.map((s) => curriculumSemesterOf(cohort.level, s.number)),
      { session },
    );
    const offerings = buildOfferings({ program, teachingUnits: units, year, semesters: yearSemesters, level: cohort.level }).map((course) => ({
      ...course,
      batchIds: [cohort.batch._id],
    }));
    const existing = new Set(await courses.distinct("_id", { _id: { $in: offerings.map((o) => o._id) } }, { session }));
    const fresh = offerings.filter((o) => !existing.has(o._id));
    await courses.insertMany(fresh, { session });
    for (const offering of offerings.filter((o) => existing.has(o._id)))
      await courses.updateOne({ _id: offering._id }, { $addToSet: { batchIds: cohort.batch._id } }, { session });
    await assessments.insertMany(
      fresh.flatMap((course) => defaultAssessmentsFor(course._id, (order) => `${course._id}:${order + 1}`, course.level)),
      { session },
    );
    created += fresh.length;
    // Enrol into the NEW offerings only (a course removed from a student is never
    // re-added), and only students who had joined the cohort by that year.
    if (fresh.length) {
      const freshIds = fresh.map((o) => o._id);
      const joinedBy = (await ctx.repos.years.find({}, { session }))
        .filter((y) => y.label <= year.label)
        .map((y) => y._id);
      const members = await students.find(
        { batchId: cohort.batch._id, enrolmentStatus: "ACTIVE", joinedYearId: { $in: joinedBy }, courseIds: { $nin: freshIds } },
        { session, projection: { _id: 1 } },
      );
      if (members.length) {
        await students.updateMany({ _id: { $in: members.map((m) => m._id) } }, { $addToSet: { courseIds: { $each: freshIds } } }, { session });
        // Their course set changed: results of these semesters must be recalculated.
        for (const m of members) await ctx.repos.finalResults.invalidateStudent(m._id, yearSemesters.map((s) => s._id), { session });
      }
      enrolled += members.length;
    }
    summary.push({ cohort: cohort.batch.label, level: cohort.level, courses: offerings.length, created: fresh.length });
  }
  await audit(ctx, session, actor, "COURSE_OFFERINGS_OPENED", `${program._id}:${year._id}`, null, { cohorts: summary });
  return { created, enrolled, cohorts: summary };
}

export async function openOfferings(ctx, actor, programId, body) {
  return ctx.tx(async (session) => {
    const program = await ctx.repos.programs.findById(identifier(programId, "programme"), { session });
    const year = await ctx.repos.years.findById(identifier(body.yearId, "academic year"), { session });
    requireThat(program && year, 422, "Select a valid programme and academic year.");
    assertWholeProgram(actor, program._id);
    return openOfferingsInSession(ctx, session, actor, program, year);
  });
}
