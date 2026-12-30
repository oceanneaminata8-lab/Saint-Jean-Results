// What an administrator may manage: programmes, optionally narrowed to study levels and batches.
// Every check does nothing for the other roles and for an unrestricted administrator.
import { requireThat } from "../../shared/errors.mjs";
import { levelInYear } from "../../domain/academic/curriculum.mjs";

const isAdmin = (actor) => actor.role === "ADMIN";
const limitedTo = (list) => Array.isArray(list) && list.length > 0;
const byProgram = (actor) => isAdmin(actor) && Array.isArray(actor.managedProgramIds) && !actor.managedProgramIds.includes("*");
export const isNarrowed = (actor) => isAdmin(actor) && (limitedTo(actor.managedLevels) || limitedTo(actor.managedBatchIds));

export function assertProgramScope(actor, programId) {
  if (byProgram(actor)) requireThat(actor.managedProgramIds.includes(programId), 403, "This programme is outside your administrator scope.");
}

// Changes that reach every level and batch of a programme (curriculum, publication, new batches).
export function assertWholeProgram(actor, programId) {
  assertProgramScope(actor, programId);
  requireThat(!isNarrowed(actor), 403, "Only an administrator of the whole programme can do this.");
}

export function assertCourseScope(actor, course) {
  assertProgramScope(actor, course.programId);
  if (!isAdmin(actor)) return;
  const level = !limitedTo(actor.managedLevels) || actor.managedLevels.includes(course.level);
  const batch = !limitedTo(actor.managedBatchIds) || (course.batchIds ?? []).some((id) => actor.managedBatchIds.includes(id));
  requireThat(level && batch, 403, "This course is outside your administrator scope.");
}

// Same rule as assertCourseScope, as a query on courses.
export const courseScopeFilter = (actor) => ({
  ...(byProgram(actor) ? { programId: { $in: actor.managedProgramIds } } : {}),
  ...(isAdmin(actor) && limitedTo(actor.managedLevels) ? { level: { $in: actor.managedLevels } } : {}),
  ...(isAdmin(actor) && limitedTo(actor.managedBatchIds) ? { batchIds: { $in: actor.managedBatchIds } } : {}),
});

// The batches an administrator manages; null = no restriction. A batch's level is that of the current year.
export async function managedBatches(ctx, actor, session) {
  if (!byProgram(actor) && !isNarrowed(actor)) return null;
  const batches = await ctx.repos.batches.find(
    {
      ...(byProgram(actor) ? { programId: { $in: actor.managedProgramIds } } : {}),
      ...(limitedTo(actor.managedBatchIds) ? { _id: { $in: actor.managedBatchIds } } : {}),
    },
    { session },
  );
  if (!limitedTo(actor.managedLevels)) return batches.map((b) => b._id);
  const current = await ctx.repos.semesters.findCurrent({ session });
  const years = await ctx.repos.years.find({}, { session });
  const label = (id) => years.find((y) => y._id === id)?.label;
  if (!current) return [];
  return batches.filter((b) => actor.managedLevels.includes(levelInYear(label(b.yearId), label(current.yearId)))).map((b) => b._id);
}

export async function assertBatchScope(ctx, actor, batchId, session, message = "This batch is outside your administrator scope.") {
  const allowed = await managedBatches(ctx, actor, session);
  requireThat(!allowed || allowed.includes(batchId), 403, message);
}
