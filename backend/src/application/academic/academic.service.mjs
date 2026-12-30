// Use cases: manage academic years and semesters (FR5), programmes and batches.
import { requireThat } from "../../shared/errors.mjs";
import { identifier, integer, oneOf, text } from "../../shared/validation.mjs";
import { newAcademicYear, parseYearLabel, semestersOf } from "../../domain/academic/academicYear.mjs";
import { assertIntake, cohortLabel } from "../../domain/academic/curriculum.mjs";
import { toApi } from "../../container.mjs";
import { audit } from "../shared.mjs";
import { assertWholeProgram, isNarrowed, managedBatches } from "./programScope.mjs";

export async function overview(ctx, user) {
  const { years, semesters, programs, batches } = ctx.repos;
  const scoped = user.role === "ADMIN" && Array.isArray(user.managedProgramIds) && !user.managedProgramIds.includes("*");
  const scope = await managedBatches(ctx, user);
  const [y, s, p, b] = await Promise.all([
    years.find(),
    semesters.find(),
    programs.find(scoped ? { _id: { $in: user.managedProgramIds } } : {}),
    batches.find(scope ? { _id: { $in: scope } } : {}),
  ]);
  y.sort((a, c) => c.label.localeCompare(a.label));
  s.sort((a, c) => a.number - c.number);
  return {
    years: y.map(toApi),
    semesters: s.map(toApi),
    programs: p.map(toApi),
    batches: b.map(toApi),
    current: { yearId: y.find((x) => x.current)?._id ?? null, semesterId: s.find((x) => x.current)?._id ?? null },
  };
}

export const list = async (ctx, repository, user) => {
  const scoped = user.role === "ADMIN" && Array.isArray(user.managedProgramIds) && !user.managedProgramIds.includes("*");
  const scope = repository === "batches" ? await managedBatches(ctx, user) : null;
  const filter = scoped && repository === "programs" ? { _id: { $in: user.managedProgramIds } } : scope ? { _id: { $in: scope } } : {};
  return (await ctx.repos[repository].find(filter)).map(toApi);
};

export async function createYear(ctx, actor, body) {
  const year = newAcademicYear(ctx.id(), body.label);
  return ctx.tx(async (session) => {
    await ctx.repos.years.insert(year, { session });
    const semesters = await ctx.repos.semesters.insertMany(semestersOf(year, ctx.id), { session });
    await audit(ctx, session, actor, "ACADEMIC_YEAR_CREATED", year._id, null, { label: year.label });
    return { year: toApi(year), semesters: semesters.map(toApi) };
  });
}

export async function setCurrentSemester(ctx, actor, semesterId) {
  return ctx.tx(async (session) => {
    const semester = await ctx.repos.semesters.findById(identifier(semesterId, "semester"), { session });
    requireThat(semester, 404, "Semester not found.");
    await ctx.repos.semesters.makeCurrent(semester, ctx.repos.years, { session });
    await audit(ctx, session, actor, "CURRENT_SEMESTER_SET", semester._id);
    return { ok: true };
  });
}

export async function createProgram(ctx, actor, body) {
  requireThat((!Array.isArray(actor.managedProgramIds) || actor.managedProgramIds.includes("*")) && !isNarrowed(actor), 403, "Only an unrestricted administrator can create a programme.");
  requireThat(Array.isArray(body.intakes ?? []), 422, "List the intake years that follow the programme.");
  const program = {
    _id: ctx.id(),
    code: text(body.code, "programme code", 30).toUpperCase(),
    name: text(body.name, "programme"),
    degree: text(body.degree ?? "Bachelor's Degree", "degree"),
    durationYears: integer(body.durationYears ?? 3, "Duration", 1, 6),
    intakes: (body.intakes ?? []).map((label) => parseYearLabel(label).label),
    language: body.language === undefined ? "UNASSIGNED" : oneOf(body.language, ["ANGLOPHONE", "FRANCOPHONE", "UNASSIGNED"], "language stream"),
    status: "DRAFT",
    publishedAt: null,
    publishedBy: null,
  };
  return ctx.tx(async (session) => {
    await ctx.repos.programs.insert(program, { session });
    await audit(ctx, session, actor, "PROGRAM_CREATED", program._id, null, program);
    return toApi(program);
  });
}

export async function setProgramLanguage(ctx, actor, programId, body) {
  const language = oneOf(body.language, ["ANGLOPHONE", "FRANCOPHONE", "UNASSIGNED"], "language stream");
  return ctx.tx(async (session) => {
    const program = await ctx.repos.programs.findById(identifier(programId, "programme"), { session });
    requireThat(program, 404, "Programme not found.");
    assertWholeProgram(actor, program._id);
    await ctx.repos.programs.updateById(program._id, { language }, { session });
    await audit(ctx, session, actor, "PROGRAM_LANGUAGE_UPDATED", program._id, { language: program.language ?? "UNASSIGNED" }, { language });
    return { ok: true, language };
  });
}

export async function createBatch(ctx, actor, body) {
  return ctx.tx(async (session) => {
    const program = await ctx.repos.programs.findById(identifier(body.programId, "programme"), { session });
    const year = await ctx.repos.years.findById(identifier(body.yearId, "academic year"), { session });
    requireThat(program && year, 422, "Select a valid programme and year of admission.");
    assertWholeProgram(actor, program._id);
    assertIntake(program, year.label);
    const batch = {
      _id: ctx.id(),
      label: body.label ? text(body.label, "cohort", 40).toUpperCase() : cohortLabel(program, year.label),
      programId: program._id,
      yearId: year._id,
    };
    await ctx.repos.batches.insert(batch, { session });
    await audit(ctx, session, actor, "BATCH_CREATED", batch._id, null, batch);
    return toApi(batch);
  });
}
