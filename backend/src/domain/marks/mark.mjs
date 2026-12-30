// Marks bounded context — the Mark aggregate and its state machine
// (FR7, FR14, FR15, Figure 8, Appendix A2).
//   –          → DRAFT      Teacher (assigned course, 0 <= score <= max)
//   DRAFT      → SUBMITTED  Teacher (every enrolled student's mark entered)
//   SUBMITTED  → DRAFT      Results Officer (returned; teacher receives an authorisation)
//   SUBMITTED  → VALIDATED  Results Officer
//   VALIDATED  → PUBLISHED  Results Officer
//   PUBLISHED  → VALIDATED  Results Officer (correction; old value kept in audit)
//   VALIDATED|PUBLISHED → DRAFT  Teacher, only with an Administrator authorisation (FR17)
import { requireThat } from "../../shared/errors.mjs";
import { ROLES } from "../identity/roles.mjs";

export const MARK_STATUS = Object.freeze({
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  VALIDATED: "VALIDATED",
  PUBLISHED: "PUBLISHED",
});

// Review transitions performed by the Results Officer.
export const REVIEW = Object.freeze({
  VALIDATED: { from: "SUBMITTED", action: "MARK_VALIDATED" },
  PUBLISHED: { from: "VALIDATED", action: "MARK_PUBLISHED" },
  DRAFT: { from: "SUBMITTED", action: "MARK_RETURNED" },
});

export function newDraftMark({ id, studentId, course, assessmentId, score, absent = false, enteredBy, now }) {
  return {
    _id: id,
    studentId,
    courseId: course._id,
    assessmentId,
    academicYearId: course.academicYearId,
    semesterId: course.semesterId,
    score,
    ...(absent ? { absent } : {}),
    status: MARK_STATUS.DRAFT,
    everSubmitted: false,
    version: 1,
    enteredBy,
    enteredAt: now,
    updatedAt: now,
  };
}

// An absence at a resit is a complete entry without a score; the Normal Session mark then stands.
export const isEntered = (mark) => mark.score !== null || mark.absent === true;

// Optimistic concurrency: every change increments the version (NFR6).
export function assertVersion(mark, version) {
  requireThat(version === mark.version, 409, "This mark has changed. Refresh before saving.");
}

export function assertReview(mark, to) {
  requireThat(mark.status === REVIEW[to].from, 409, "Marks must follow submission, validation and publication in order.");
  requireThat(isEntered(mark), 422, "An empty mark cannot be approved.");
}

// A teacher may type a draft directly only if it was never submitted, unless
// the draft was returned and an authorisation covers it (FR17).
export const isFreshDraft = (mark) => mark.status === MARK_STATUS.DRAFT && !mark.everSubmitted;

// A teacher needs an authorisation for any mark that has been submitted.
export const teacherNeedsAuthorisation = (mark) => mark.everSubmitted || mark.status !== MARK_STATUS.DRAFT;

// FR14 / A2: status after a correction.
export function statusAfterCorrection(role, status) {
  if (role === ROLES.RESULTS_OFFICER) return status === MARK_STATUS.PUBLISHED ? MARK_STATUS.VALIDATED : status;
  return MARK_STATUS.DRAFT;
}

// DRAFT → SUBMITTED needs a complete list (A2: all mandatory scores entered).
export function assertCompleteList(enrolledCount, marks) {
  requireThat(enrolledCount > 0, 422, "No students are enrolled in this course.");
  requireThat(
    marks.length === enrolledCount && marks.every(isEntered),
    422,
    "Enter every enrolled student’s mark before submitting the list.",
  );
}

// FR8: IF mark.status = PUBLISHED AND mark.studentId = authenticated student THEN display.
export const visibleToStudent = (mark, studentId) => mark.status === MARK_STATUS.PUBLISHED && mark.studentId === studentId;
