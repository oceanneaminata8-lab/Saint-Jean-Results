// Use case: open the resit session (rattrapage) of a class. Students sit again the courses they
// failed inside the teaching units they did not validate; teachers then enter those marks as usual.
import { requireThat } from "../../shared/errors.mjs";
import { resitCourses } from "../../domain/results/finalMark.mjs";
import { audit, notify } from "../shared.mjs";
import { classOf } from "./ranking.service.mjs";

export async function open(ctx, actor, body) {
  return ctx.tx(async (session) => {
    const { semester, batch, studentIds } = await classOf(ctx, session, body);
    const { finalResults, assessments } = ctx.repos;
    const finals = await finalResults.find({ semesterId: semester._id, studentId: { $in: studentIds } }, { session });
    requireThat(
      finals.length === studentIds.length && finals.every((f) => f.status === "PUBLISHED"),
      409,
      "Publish the final results of the whole class before opening the resit session.",
    );
    const byCourse = new Map();
    for (const final of finals)
      for (const courseId of resitCourses(final)) byCourse.set(courseId, [...(byCourse.get(courseId) ?? []), final.studentId]);
    requireThat(byCourse.size > 0, 409, "Every student of this class validated the semester: no resit is needed.");
    const existing = await assessments.findResits([...byCourse.keys()], { session });
    const added = new Set();
    for (const [courseId, ids] of byCourse) {
      const resit = existing.find((a) => a.courseId === courseId);
      const fresh = ids.filter((id) => !resit?.studentIds.includes(id));
      if (!fresh.length) continue;
      fresh.forEach((id) => added.add(id));
      if (resit) await assessments.updateById(resit._id, { studentIds: [...resit.studentIds, ...fresh] }, { session });
      else
        await assessments.insert(
          { _id: `${courseId}:resit`, courseId, type: "RESIT", label: "Resit session", weight: 0, order: 9, studentIds: fresh },
          { session },
        );
    }
    for (const studentId of added)
      await notify(
        ctx,
        session,
        studentId,
        { en: "Resit session open", fr: "Session de rattrapage ouverte" },
        { en: `You have courses to resit in ${semester.name}.`, fr: `Vous avez des cours à rattraper : ${semester.name}.` },
        "RESULT",
        { screen: "NormalSession" },
      );
    await audit(ctx, session, actor, "RESIT_OPENED", `${batch._id}:${semester._id}`, null, { students: added.size, courses: [...byCourse.keys()] });
    return { students: new Set([...byCourse.values()].flat()).size, courses: byCourse.size, added: added.size };
  });
}
