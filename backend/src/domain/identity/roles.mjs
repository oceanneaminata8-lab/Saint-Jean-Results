// Roles (FR1) and the role-based access control matrix of the TRS, Table 5.
// The authorize() middleware is the single place where these are enforced.
export const ROLES = Object.freeze({
  STUDENT: "STUDENT",
  TEACHER: "TEACHER",
  RESULTS_OFFICER: "RESULTS_OFFICER",
  COURSE_ADMIN: "COURSE_ADMIN",
  ADMIN: "ADMIN",
});
export const STAFF_ROLES = [ROLES.TEACHER, ROLES.RESULTS_OFFICER, ROLES.COURSE_ADMIN, ROLES.ADMIN];
export const ROLE_LABELS = {
  STUDENT: "Student",
  TEACHER: "Teacher",
  RESULTS_OFFICER: "Results Officer",
  COURSE_ADMIN: "Course Administrator",
  ADMIN: "Administrator",
};

const { STUDENT, TEACHER, RESULTS_OFFICER, COURSE_ADMIN, ADMIN } = ROLES;

export const PERMISSIONS = Object.freeze({
  // Consult own published results
  "results:own": [STUDENT],
  "enquiries:create": [STUDENT],
  // Enter CA / Normal Session marks (assigned courses only; checked in service)
  "marks:enter": [TEACHER],
  "marks:read": [TEACHER, RESULTS_OFFICER],
  // Correct a mark: officer directly, teacher only with an authorisation (FR14, FR17)
  "marks:correct": [TEACHER, RESULTS_OFFICER],
  "authorisations:request": [TEACHER],
  // Validate and publish results
  "marks:review": [RESULTS_OFFICER],
  // Compute final marks and ranking
  "finals:manage": [RESULTS_OFFICER],
  // Each office answers only the reports filed to it (checked in the service).
  "enquiries:resolve": [RESULTS_OFFICER, ADMIN, COURSE_ADMIN],
  // Manage user accounts and status: officer = academic status only
  "students:status": [RESULTS_OFFICER, ADMIN],
  "students:read": [TEACHER, RESULTS_OFFICER, COURSE_ADMIN, ADMIN],
  "students:manage": [ADMIN],
  "accounts:manage": [ADMIN],
  // Manage years, semesters, programmes, cohorts
  "academic:manage": [ADMIN],
  // Course Administrator: the curriculum and course offerings; assign teachers
  // and approve teacher-proposed assessment plans.
  "courses:manage": [COURSE_ADMIN, ADMIN],
  // Make the programme available to students (administrative authority).
  "programme:publish": [ADMIN],
  // Rank attestations: issued per class after a complete semester, signed by the Administrator.
  "attestations:issue": [RESULTS_OFFICER, ADMIN],
  "attestations:read": [RESULTS_OFFICER, ADMIN],
  "attestations:sign": [ADMIN],
  // Open the transcript of any student in the administrator's scope
  "transcripts:read": [ADMIN],
  // Consult audit trail
  "audit:read": [ADMIN],
  // Grant or deny a mark-modification authorisation
  "authorisations:decide": [ADMIN],
  "authorisations:read": [TEACHER, ADMIN],
  // Delete a user account: never (no route exists)
});

export const can = (role, permission) =>
  (PERMISSIONS[permission] || []).includes(role);
