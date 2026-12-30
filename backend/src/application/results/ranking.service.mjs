// Use cases: compute and publish the final batch position (FR13).
import { requireThat } from "../../shared/errors.mjs";
import { identifier } from "../../shared/validation.mjs";
import { TIE_RULE, competitionRanks, isPublishable } from "../../domain/ranking/competitionRanking.mjs";
import { RANKING_STATUS } from "../../domain/results/finalMark.mjs";
import { audit, notify } from "../shared.mjs";

// The class of a semester: active members of the cohort enrolled in a course of
// that semester (a student who joined the cohort later is not part of the
// earlier semesters' ranking population).
export async function classOf(ctx, session, body) {
  const semester = await ctx.repos.semesters.findById(identifier(body.semesterId, "semester"), { session });
  const batch = await ctx.repos.batches.findById(identifier(body.batchId, "batch"), { session });
  requireThat(semester && batch, 422, "Select a valid semester and batch.");
  const courseIds = await ctx.repos.courses.distinct("_id", { semesterId: semester._id }, { session });
  const population = await ctx.repos.students.find(
    { batchId: batch._id, enrolmentStatus: "ACTIVE", courseIds: { $in: courseIds } },
    { session, projection: { _id: 1 } },
  );
  requireThat(population.length > 0, 422, "No students in this class for this semester.");
  return { semester, batch, studentIds: population.map((s) => s._id) };
}
const batchScope = classOf;

export async function compute(ctx, actor, body) {
  return ctx.tx(async (session) => {
    const { semester, batch, studentIds } = await batchScope(ctx, session, body);
    const finals = await ctx.repos.finalResults.find(
      { semesterId: semester._id, studentId: { $in: studentIds }, status: "PUBLISHED" },
      { session },
    );
    requireThat(finals.length === studentIds.length, 422, "Publish final results for the entire batch before calculating positions.");
    for (const row of competitionRanks(finals))
      await ctx.repos.finalResults.updateById(
        row._id,
        {
          position: row.position,
          total: finals.length,
          rankingStatus: RANKING_STATUS.VALIDATED,
          rankedAt: ctx.now(),
          rankedFinalComputedAt: row.computedAt,
        },
        { session },
      );
    await audit(ctx, session, actor, "RANKING_COMPUTED", `${batch._id}:${semester._id}`, null, { students: finals.length, tieRule: TIE_RULE });
    return { computed: finals.length };
  });
}

export async function publish(ctx, actor, body) {
  return ctx.tx(async (session) => {
    const { semester, batch, studentIds } = await batchScope(ctx, session, body);
    const rows = await ctx.repos.finalResults.find({ semesterId: semester._id, studentId: { $in: studentIds } }, { session });
    requireThat(isPublishable(rows, studentIds.length), 409, "Calculate current positions for the complete published batch first.");
    for (const row of rows) {
      await ctx.repos.finalResults.updateById(row._id, { rankingStatus: RANKING_STATUS.PUBLISHED, rankingPublishedAt: ctx.now() }, { session });
      await audit(ctx, session, actor, "POSITION_PUBLISHED", row._id, { rankingStatus: row.rankingStatus }, { rankingStatus: "PUBLISHED", position: row.position });
      await notify(ctx, session, row.studentId, { en: "Your batch position is available", fr: "Votre rang dans la promotion est disponible" }, `${batch.label} · ${semester.name}`, "POSITION", {
        screen: "Tabs",
        params: { screen: "Status" },
      });
    }
    return { published: rows.length };
  });
}
