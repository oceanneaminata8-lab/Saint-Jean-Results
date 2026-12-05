// Students bounded context — Student record, enrolment and academic status (FR2, FR12).
export const ENROLMENT_STATUSES = Object.freeze(["ACTIVE", "SUSPENDED", "WITHDRAWN"]);
export const PUBLICATION = Object.freeze({ DRAFT: "DRAFT", PUBLISHED: "PUBLISHED" });

export function matriculePrefixForIntake(intakeLabel) {
  const years = String(intakeLabel).match(/\d{4}/g);
  if (!years || years.length !== 2) return null;
  return `${years[0].slice(-2)}${years[1].slice(-2)}L`;
}

export function isMatriculeForIntake(matricule, intakeLabel) {
  const prefix = matriculePrefixForIntake(intakeLabel);
  return !!prefix && new RegExp(`^${prefix}\\d{3}$`).test(matricule);
}

// Names match whatever the case, accents, spacing or order of first and last name.
const nameKey = (value) =>
  String(value)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
    .sort()
    .join(" ");
export const sameName = (a, b) => nameKey(a) !== "" && nameKey(a) === nameKey(b);

// FR2: only an ACTIVE official record can register.
export const canRegister = (student) => student?.enrolmentStatus === "ACTIVE";

// FR12: IF statusPublication = PUBLISHED THEN display enrolment status.
export const visibleEnrolmentStatus = (student) =>
  student.statusPublication === PUBLICATION.PUBLISHED ? student.enrolmentStatus : null;

// A change of enrolment status hides it again until it is re-published.
export function enrolmentChanges(student, nextStatus) {
  return nextStatus === student.enrolmentStatus
    ? { enrolmentStatus: nextStatus }
    : { enrolmentStatus: nextStatus, statusPublication: PUBLICATION.DRAFT };
}

// joinedYearId: the year the student entered the cohort (later than the cohort's
// admission year for a student admitted directly into L2/L3). Earlier years of the
// cohort are never opened or ranked for this student.
// The record carries no email: the student proves theirs by the code sent at registration.
export function newStudentRecord({ id, matricule, name, firstName, lastName, programId, batchId, level, courseIds, joinedYearId }) {
  return {
    _id: id,
    matricule,
    name,
    firstName: firstName ?? null,
    lastName: lastName ?? null,
    joinedYearId,
    programId,
    batchId,
    level,
    enrolmentStatus: "ACTIVE",
    statusPublication: PUBLICATION.PUBLISHED,
    courseIds,
  };
}
