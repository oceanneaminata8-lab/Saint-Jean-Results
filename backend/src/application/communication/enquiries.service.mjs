// Use cases: a student reports a suspected mark error; the Results Officer answers.
import { requireThat } from "../../shared/errors.mjs";
import { identifier, text } from "../../shared/validation.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { toApi } from "../../container.mjs";
import { audit, notify } from "../shared.mjs";

export async function create(ctx, actor, body) {
  const message = text(body.message, "description", 2000);
  return ctx.tx(async (session) => {
    const mark = await ctx.repos.marks.findOne(
      { _id: identifier(body.markId, "mark"), studentId: actor.studentId, status: "PUBLISHED" },
      { session },
    );
    requireThat(mark, 403, "Select one of your own published marks.");
    const row = await ctx.repos.enquiries.insert(
      { _id: ctx.id(), studentId: actor.studentId, markId: mark._id, message, status: "OPEN" },
      { session },
    );
    await audit(ctx, session, actor, "MARK_ISSUE_REPORTED", row._id, null, { markId: mark._id });
    return { id: row._id };
  });
}

export async function list(ctx, user) {
  const rows = await ctx.repos.enquiries.find(user.role === ROLES.STUDENT ? { studentId: user.studentId } : {}, {
    sort: { createdAt: -1 },
    limit: 500,
  });
  if (user.role === ROLES.STUDENT) return rows.map(toApi);
  const students = await ctx.repos.students.findByIds(rows.map((r) => r.studentId), { projection: { matricule: 1, name: 1 } });
  const marks = await ctx.repos.marks.findByIds(rows.map((r) => r.markId));
  return rows.map((r) => ({
    ...toApi(r),
    student: toApi(students.find((s) => s._id === r.studentId)),
    mark: toApi(marks.find((m) => m._id === r.markId)),
  }));
}

export async function resolve(ctx, actor, enquiryId, body) {
  const response = text(body.response, "response", 2000);
  return ctx.tx(async (session) => {
    const row = await ctx.repos.enquiries.findOneAndUpdate(
      { _id: identifier(enquiryId, "enquiry"), status: "OPEN" },
      { $set: { response, status: "RESOLVED", resolvedBy: actor._id, resolvedAt: ctx.now() } },
      { session },
    );
    requireThat(row, 404, "Open report not found.");
    await notify(ctx, session, row.studentId, "Your mark enquiry has a response", response);
    await audit(ctx, session, actor, "MARK_ISSUE_RESOLVED", row._id, null, { status: "RESOLVED" });
    return { ok: true };
  });
}
