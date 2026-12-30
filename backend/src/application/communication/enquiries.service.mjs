// Use cases: a student files a report (about one or more marks or courses, with an optional proof);
// the office in charge of that type of report answers. Each report has a reference number.
import { randomBytes } from "node:crypto";
import { forbidden, requireThat } from "../../shared/errors.mjs";
import { identifier, oneOf, text } from "../../shared/validation.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { toApi } from "../../container.mjs";
import { audit, notify } from "../shared.mjs";
import { managedBatches } from "../academic/programScope.mjs";

// Each type of report is filed to the office in charge of it.
export const OFFICE = Object.freeze({ MARK: ROLES.RESULTS_OFFICER, RECORD: ROLES.ADMIN, COURSE: ROLES.COURSE_ADMIN });
const LABEL = {
  MARK: { en: "mark", fr: "sur une note" },
  RECORD: { en: "record", fr: "sur votre dossier" },
  COURSE: { en: "course", fr: "sur un cours" },
};
export const MAX_ATTACHMENT = 5 * 1024 * 1024;
const MAX_ITEMS = 20;
// Accepted proofs, recognised by their first bytes (the declared type is not trusted).
const SIGNATURES = [
  ["application/pdf", [0x25, 0x50, 0x44, 0x46, 0x2d]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
];
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newReference = (year) => `RPT-${year}-${[...randomBytes(6)].map((b) => ALPHABET[b % ALPHABET.length]).join("")}`;

// Reports filed before categories existed are mark reports.
const categoriesOf = (role) => Object.keys(OFFICE).filter((c) => OFFICE[c] === role);
const filedTo = (role) => {
  const own = categoriesOf(role);
  return own.includes("MARK") ? { $or: [{ category: { $in: own } }, { category: { $exists: false } }] } : { category: { $in: own } };
};
// An administrator reads the reports of the students they manage.
async function scopeFilter(ctx, user, session) {
  const scope = await managedBatches(ctx, user, session);
  return scope ? { studentId: { $in: await ctx.repos.students.distinct("_id", { batchId: { $in: scope } }, { session }) } } : {};
}
// Old rows hold a single markId / courseId.
const markIdsOf = (r) => r.markIds ?? (r.markId ? [r.markId] : []);
const courseIdsOf = (r) => r.courseIds ?? (r.courseId ? [r.courseId] : []);

// The selected ids (new list, or the single id older clients send), at most MAX_ITEMS.
function selection(list, single, label) {
  const values = [...(Array.isArray(list) ? list : []), ...(single ? [single] : [])];
  requireThat(values.length <= MAX_ITEMS, 422, "Select at most 20 items for one report.");
  return [...new Set(values.map((v) => identifier(v, label)))];
}

export async function create(ctx, actor, body) {
  const message = text(body.message, "description", 2000);
  const category = body.category === undefined ? "MARK" : oneOf(body.category, Object.keys(OFFICE), "report type");
  const markIds = category === "MARK" ? selection(body.markIds, body.markId, "mark") : [];
  const courseIds = category === "COURSE" ? selection(body.courseIds, body.courseId, "course") : [];
  return ctx.tx(async (session) => {
    if (category === "MARK") {
      requireThat(markIds.length, 422, "Select at least one of your published marks.");
      const own = await ctx.repos.marks.find({ _id: { $in: markIds }, studentId: actor.studentId, status: "PUBLISHED" }, { session, projection: { _id: 1 } });
      requireThat(own.length === markIds.length, 403, "Select one of your own published marks.");
    }
    if (courseIds.length) {
      const student = await ctx.repos.students.findById(actor.studentId, { session });
      requireThat(courseIds.every((id) => student?.courseIds.includes(id)), 403, "Select one of your own courses.");
    }
    const reference = newReference(ctx.now().getFullYear());
    const row = await ctx.repos.enquiries.insert(
      { _id: ctx.id(), reference, studentId: actor.studentId, category, markIds, courseIds, message, status: "OPEN", attachment: null },
      { session },
    );
    await audit(ctx, session, actor, "STUDENT_REPORT_FILED", row._id, null, { reference, category, office: OFFICE[category], markIds, courseIds });
    return { id: row._id, reference, category, office: OFFICE[category] };
  });
}

// The student adds the optional proof to an open report of theirs (once).
export async function attach(ctx, actor, enquiryId, file, fileName) {
  requireThat(Buffer.isBuffer(file) && file.length > 0, 422, "Choose the file to attach.");
  requireThat(file.length <= MAX_ATTACHMENT, 413, "The attachment is larger than 5 MB.");
  const mimeType = SIGNATURES.find(([, sig]) => sig.every((b, i) => file[i] === b))?.[0];
  requireThat(mimeType, 422, "Attach a PDF, JPEG or PNG file.", "UNSUPPORTED_FILE");
  const name = String(fileName || "proof").replace(/[^\w .()-]/g, "_").slice(0, 120);
  return ctx.tx(async (session) => {
    const row = await ctx.repos.enquiries.findOne({ _id: identifier(enquiryId, "report"), studentId: actor.studentId }, { session });
    requireThat(row, 404, "Report not found.");
    requireThat(row.status === "OPEN" && !row.attachment, 409, "A proof can be attached only once, while the report is open.");
    const attachment = { fileName: name, mimeType, size: file.length };
    await ctx.repos.reportAttachments.insert({ _id: row._id, ...attachment, data: file }, { session });
    await ctx.repos.enquiries.updateById(row._id, { attachment }, { session });
    await audit(ctx, session, actor, "STUDENT_REPORT_PROOF_ATTACHED", row._id, null, attachment);
    return { ok: true, attachment };
  });
}

// A report the user may read: their own (student) or one filed to their office.
async function readable(ctx, user, enquiryId) {
  const filter = user.role === ROLES.STUDENT ? { studentId: user.studentId } : filedTo(user.role);
  if (user.role !== ROLES.STUDENT && !categoriesOf(user.role).length) throw forbidden();
  const row = await ctx.repos.enquiries.findOne({ _id: identifier(enquiryId, "report"), ...filter, ...(await scopeFilter(ctx, user)) });
  requireThat(row, 404, "Report not found.");
  return row;
}

export async function attachmentOf(ctx, user, enquiryId) {
  const row = await readable(ctx, user, enquiryId);
  const file = row.attachment && (await ctx.repos.reportAttachments.findById(row._id));
  requireThat(file, 404, "This report has no attachment.");
  return file;
}

// Reports with what they are about: marks (course, assessment, score) and courses.
async function detailed(ctx, rows, withStudents) {
  const marks = await ctx.repos.marks.findByIds(rows.flatMap(markIdsOf));
  const courses = await ctx.repos.courses.findByIds([...new Set([...rows.flatMap(courseIdsOf), ...marks.map((m) => m.courseId)])], {
    projection: { code: 1, title: 1, maxScore: 1 },
  });
  const assessments = await ctx.repos.assessments.findByIds([...new Set(marks.map((m) => m.assessmentId))], { projection: { label: 1 } });
  const students = withStudents
    ? await ctx.repos.students.findByIds([...new Set(rows.map((r) => r.studentId))], { projection: { matricule: 1, name: 1 } })
    : [];
  const course = (id) => {
    const c = courses.find((x) => x._id === id);
    return c ? { id: c._id, code: c.code, title: c.title } : null;
  };
  return rows.map((r) => {
    const items = markIdsOf(r).map((id) => {
      const m = marks.find((x) => x._id === id);
      return {
        markId: id,
        course: m ? course(m.courseId) : null,
        assessment: assessments.find((a) => a._id === m?.assessmentId)?.label ?? null,
        score: m?.score ?? null,
        maxScore: courses.find((c) => c._id === m?.courseId)?.maxScore ?? 20,
      };
    });
    const category = r.category ?? "MARK";
    return {
      ...toApi(r),
      reference: r.reference ?? null,
      category,
      office: OFFICE[category],
      marks: items,
      courses: courseIdsOf(r).map(course).filter(Boolean),
      attachment: r.attachment ?? null,
      ...(withStudents ? { student: toApi(students.find((s) => s._id === r.studentId)) ?? null } : {}),
    };
  });
}

export async function list(ctx, user) {
  const filter = user.role === ROLES.STUDENT ? { studentId: user.studentId } : filedTo(user.role);
  const rows = await ctx.repos.enquiries.find({ ...filter, ...(await scopeFilter(ctx, user)) }, { sort: { createdAt: -1 }, limit: 500 });
  return detailed(ctx, rows, user.role !== ROLES.STUDENT);
}

// Everything the report document shows.
export async function forDocument(ctx, user, enquiryId) {
  const row = await readable(ctx, user, enquiryId);
  const [report] = await detailed(ctx, [row], true);
  const student = await ctx.repos.students.findById(row.studentId, { projection: { matricule: 1, name: 1, programId: 1, batchId: 1 } });
  const [program, batch] = await Promise.all([
    student?.programId ? ctx.repos.programs.findById(student.programId, { projection: { code: 1, name: 1, option: 1, degree: 1 } }) : null,
    student?.batchId ? ctx.repos.batches.findById(student.batchId, { projection: { label: 1 } }) : null,
  ]);
  return { ...report, student: { name: student?.name, matricule: student?.matricule }, program: program ? toApi(program) : null, batch: batch?.label ?? null };
}

export async function resolve(ctx, actor, enquiryId, body) {
  const response = text(body.response, "response", 2000);
  return ctx.tx(async (session) => {
    const row = await ctx.repos.enquiries.findOneAndUpdate(
      { _id: identifier(enquiryId, "enquiry"), status: "OPEN", ...filedTo(actor.role), ...(await scopeFilter(ctx, actor, session)) },
      { $set: { response, status: "RESOLVED", resolvedBy: actor._id, resolvedAt: ctx.now() } },
      { session },
    );
    requireThat(row, 404, "Open report not found among the reports filed to your office.");
    const category = row.category ?? "MARK";
    const ref = row.reference ? ` (${row.reference})` : "";
    await notify(ctx, session, row.studentId, { en: `Your ${LABEL[category].en} report${ref} has a response`, fr: `Votre signalement ${LABEL[category].fr}${ref} a reçu une réponse` }, response, "REPORT", { screen: "ReportIssue", params: { tab: "MINE" } });
    await audit(ctx, session, actor, "STUDENT_REPORT_RESOLVED", row._id, null, { status: "RESOLVED", category });
    return { ok: true };
  });
}
