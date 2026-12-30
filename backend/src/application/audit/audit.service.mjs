// Use case: consult the audit trail (FR16). A limited administrator reads their own actions and those
// on the students, courses, classes and programmes they manage; anything else stays hidden from them.
import { courseScopeFilter, managedBatches } from "../academic/programScope.mjs";

const PAGE = 500;
// shortcut: a limited administrator searches the 10,000 latest matching entries, store the batch on each entry if older ones are needed.
const MAX_PAGES = 20;

export async function listAudit(ctx, actor, query) {
  const scope = await managedBatches(ctx, actor);
  if (!scope) return ctx.repos.audit.latest(query);
  const found = [];
  for (let page = 0; page < MAX_PAGES && found.length < query.limit; page++) {
    const rows = await ctx.repos.audit.latest({ ...query, limit: PAGE, skip: page * PAGE });
    const visible = await visibleResources(ctx, actor, scope, rows);
    found.push(...rows.filter((r) => r.userId === actor._id || visible(r.resourceId)));
    if (rows.length < PAGE) break;
  }
  return found.slice(0, query.limit);
}

// Resource ids are a record id, or "record:semester", "record:year", "record:course code".
const base = (id) => id.split(":")[0];

async function visibleResources(ctx, actor, scope, rows) {
  const r = ctx.repos;
  const ids = [...new Set(rows.flatMap((row) => [row.resourceId, base(row.resourceId)]))];
  const only = (fields) => ({ projection: fields });
  const at = { _id: { $in: ids } };
  const [marks, attestations, enquiries, users, requests, courses, units, versions] = await Promise.all([
    r.marks.find(at, only({ studentId: 1 })),
    r.attestations.find(at, only({ batchId: 1 })),
    r.enquiries.find(at, only({ studentId: 1 })),
    r.users.find({ ...at, studentId: { $type: "string" } }, only({ studentId: 1 })),
    r.authorisations.find(at, only({ markId: 1 })),
    r.courses.find({ $and: [at, courseScopeFilter(actor)] }, only({ _id: 1 })),
    r.teachingUnits.find(at, only({ programId: 1 })),
    r.programmeVersions.find(at, only({ programId: 1 })),
  ]);
  const requested = await r.marks.find({ _id: { $in: requests.map((q) => q.markId) } }, only({ studentId: 1 }));
  const studentOf = new Map([
    ...ids.map((id) => [id, id]),
    ...[...marks, ...enquiries, ...users].map((d) => [d._id, d.studentId]),
    ...requests.map((q) => [q._id, requested.find((m) => m._id === q.markId)?.studentId]),
  ]);
  const students = new Set(
    (await r.students.find({ _id: { $in: [...studentOf.values()].filter(Boolean) }, batchId: { $in: scope } }, only({ _id: 1 }))).map((s) => s._id),
  );
  const own = actor.managedProgramIds;
  const program = (id) => !Array.isArray(own) || own.includes("*") || own.includes(id);
  const programs = await r.programs.find(at, only({ _id: 1 }));
  const visible = new Set([
    ...scope,
    ...courses.map((c) => c._id),
    ...attestations.filter((a) => scope.includes(a.batchId)).map((a) => a._id),
    ...[...units, ...versions].filter((d) => program(d.programId)).map((d) => d._id),
    ...programs.filter((p) => program(p._id)).map((p) => p._id),
    ...[...studentOf].filter(([, studentId]) => students.has(studentId)).map(([id]) => id),
  ]);
  return (id) => visible.has(id) || visible.has(base(id));
}
