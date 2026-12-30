// Types of the REST API (server/src/modules/*). Roles and states follow the TRS.
import { tr } from "../core/i18n/lang.ts";
export type Role = "STUDENT" | "TEACHER" | "RESULTS_OFFICER" | "COURSE_ADMIN" | "ADMIN";
// Getters: each read returns the label in the current app language.
export const ROLE_LABEL: Record<Role, string> = {
  get STUDENT() { return tr("Student", "Étudiant"); },
  get TEACHER() { return tr("Teacher", "Enseignant"); },
  get RESULTS_OFFICER() { return tr("Results Officer", "Responsable des résultats"); },
  get COURSE_ADMIN() { return tr("Course Administrator", "Administrateur des cours"); },
  get ADMIN() { return tr("Administrator", "Administrateur"); },
};
export type Stage = "DRAFT" | "SUBMITTED" | "VALIDATED" | "PUBLISHED";

export type User = {
  id: string;
  name: string;
  email: string;
  profilePicture?: string | null;
  role: Role;
  roles?: Role[]; // roles the account can act as (profile switch)
  status: "ACTIVE" | "DISABLED";
  studentId: string | null;
  managedProgramIds?: string[] | null;
  managedLevels?: number[]; // empty = every level
  managedBatchIds?: string[]; // empty = every batch
  verified: boolean;
  invitationActive?: boolean;
  language?: "en" | "fr" | null;
};
export type AdminScope = { managedProgramIds: string[]; managedLevels: number[]; managedBatchIds: string[] };
export type NotificationKind = "RESULT" | "FINAL" | "POSITION" | "ATTESTATION" | "PROGRAMME" | "REPORT";
export type Notification = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  kind?: NotificationKind | null;
  // Screen the update opens when tapped.
  link?: { screen: string; params?: Record<string, unknown> } | null;
};
export type Me = {
  user: User;
  student: { id: string; matricule: string; batchId: string; programId: string; level: number } | null;
  notifications: Notification[];
  emailMode: string;
};
export type Session = { accessToken: string; refreshToken: string; expiresIn: number; user: User };

export type Year = { id: string; label: string; current: boolean };
export type Semester = { id: string; yearId: string; number: number; name: string; current: boolean };
export type Program = {
  id: string;
  code: string;
  name: string;
  degree: string;
  track?: string;
  field?: string;
  language?: "ANGLOPHONE" | "FRANCOPHONE" | "UNASSIGNED";
  major?: string;
  specialization?: string;
  option?: string;
  version?: string;
  supervision?: string;
  scientificResponsibility?: string;
  durationYears: number;
  intakes: string[];
  status: "DRAFT" | "PUBLISHED";
  publishedAt?: string | null;
};
export type Hours = { cm: number | null; td: number | null; tp: number | null; ti: number | null; total: number | null };
export type CurriculumCourse = { code: string; title: string; coefficient: number; hours: Hours | null; keywords?: string[] };
export type TeachingUnit = {
  id: string;
  programId: string;
  code: string;
  title: string;
  credits: number;
  curriculumSemester: number;
  level: number;
  courses: CurriculumCourse[];
};
export type TeachingUnitRef = { id: string; code: string; title: string; credits: number };
// Narrative part of the official programme document, in the requested language.
export type ProgrammeSection = { id: string; heading: string; paragraphs?: string[]; items?: string[] };
export type CourseDescription = { objectives: string[]; prerequisites: string[]; content: string[]; methods: string[]; keywords: string; references: string[] };
export type ProgrammeContent = { presentation: ProgrammeSection[]; descriptions: Record<string, CourseDescription> };
export type Curriculum = {
  program: Program;
  semesters: { curriculumSemester: number; level: number; credits: number; hours: Hours; teachingUnits: TeachingUnit[] }[];
  content?: ProgrammeContent | null;
};
export type ProgrammeVersion = {
  id: string;
  programId: string;
  academicYearId: string;
  yearLabel: string;
  revision: number;
  current: boolean;
  publishedAt: string;
  hasDocument?: boolean; // the official PDF uploaded by the administration
};
export type ProgrammeVersionCurriculum = Curriculum & {
  id: string;
  academicYearId: string;
  academicYearLabel: string;
  revision: number;
};
export type Batch = { id: string; label: string; programId: string; yearId: string };
export type Academic = {
  years: Year[];
  semesters: Semester[];
  programs: Program[];
  batches: Batch[];
  current: { yearId: string | null; semesterId: string | null };
};

export type Assessment = {
  id: string;
  courseId: string;
  type: "CA" | "MEDIAN" | "NORMAL_SESSION" | "RESIT";
  label: string;
  weight: number;
  order: number;
  method?: string | null;
  procedure?: string | null;
  proposal?: {
    method: string;
    procedure: string;
    weight: number;
    proposedBy: string;
    proposedAt: string;
    status: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
    reviewedBy?: string | null;
    reviewedAt?: string | null;
    reviewReason?: string | null;
  } | null;
};
export type Course = {
  id: string;
  code: string;
  title: string;
  coefficient: number;
  maxScore: number;
  hours: Hours | null;
  level: number;
  curriculumSemester: number;
  teachingUnit: TeachingUnitRef;
  semesterId: string;
  academicYearId: string;
  programId: string;
  teacherIds: string[];
  batchIds?: string[];
  assessments: Assessment[];
  resit?: { id: string; label: string } | null; // set once the resit session is open
};
export type Mark = {
  id: string;
  studentId: string;
  courseId: string;
  assessmentId: string;
  academicYearId: string;
  semesterId: string;
  score: number | null;
  absent?: boolean; // resit only
  status: Stage;
  everSubmitted: boolean;
  version: number;
  updatedAt: string;
  returnReason?: string;
};
export type ResultMark = {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  coefficient: number;
  teachingUnit: TeachingUnitRef;
  curriculumSemester: number;
  assessmentId: string;
  assessmentLabel: string;
  assessmentType: "CA" | "MEDIAN" | "NORMAL_SESSION" | "RESIT";
  semesterId: string;
  score: number | null;
  absent?: boolean; // resit only
  maxScore: number;
  status: Stage;
  version: number;
};
export type Final = {
  id: string;
  yearId: string;
  semesterId: string;
  batchId: string;
  finalAverage: number;
  courses: { courseId: string; code: string; title: string; coefficient: number; teachingUnitId: string | null; score: number; session?: "RESIT" }[];
  teachingUnits: (TeachingUnitRef & { average: number; validated: boolean; creditsEarned: number; courses: Final["courses"] })[];
  creditsEarned: number;
  creditsTotal: number;
  status: "DRAFT" | "VALIDATED" | "PUBLISHED";
  computedAt: string;
};
export type OfficerFinal = Final & {
  studentId: string;
  student: { id: string; matricule: string; name: string };
  position: number | null;
  total: number | null;
  rankingStatus: "NONE" | "DRAFT" | "VALIDATED" | "PUBLISHED";
};
export type MyResults = { marks: ResultMark[]; finals: Final[]; penalties?: { semesterId: string; points: number }[] };
export type TranscriptRow = { semesterId: string; semesterNumber: number; yearLabel: string; finalAverage: number; creditsEarned: number; creditsTotal: number };
export type Position = { semesterId: string; batchId: string; position: number; total: number; finalAverage: number };
export type StudentStatus = {
  matricule: string;
  name: string;
  email: string;
  programId: string | null;
  programCode: string;
  program: string;
  degree: string;
  sex?: "M" | "F" | null;
  birthDate?: string | null;
  birthPlace?: string | null;
  language?: "ANGLOPHONE" | "FRANCOPHONE" | "UNASSIGNED";
  level: number | null;
  intake: string | null;
  programmeCompleted?: boolean;
  batch: string;
  currentCurriculumSemester: number | null;
  statusPublication: "DRAFT" | "PUBLISHED";
  enrolmentStatus: string | null;
};
export type StudentRecord = {
  id: string;
  matricule: string;
  name: string;
  email?: string;
  programId?: string;
  batchId: string;
  joinedYearId?: string;
  level?: number;
  section?: "ANGLOPHONE" | "FRANCOPHONE";
  enrolmentStatus: "ACTIVE" | "SUSPENDED" | "WITHDRAWN";
  statusPublication?: "DRAFT" | "PUBLISHED";
  courseIds: string[];
  penalties?: { semesterId: string; points: number; reason: string }[];
  accountId?: string | null;
  accountStatus?: "ACTIVE" | "DISABLED" | "NOT_REGISTERED";
  profilePicture?: string | null;
};
export type SheetRow = { student: { id: string; matricule: string; name: string }; mark: Mark | null; authorised: boolean };
export type Sheet = { course: Course; assessment: Assessment; rows: SheetRow[] };
export type Authorisation = {
  id: string;
  markId: string;
  requestedBy: string;
  requestedName: string;
  reason: string;
  decisionReason?: string | null;
  decision: "PENDING" | "GRANTED" | "DENIED";
  expiresAt: string | null;
  used: boolean;
  expired: boolean;
  origin: "TEACHER_REQUEST" | "RETURNED_BY_OFFICER";
  createdAt: string;
  mark?: {
    id: string;
    score: number | null;
    status: Stage;
    version: number;
    courseId: string;
    assessmentId: string;
    assessment?: string;
    student?: { id: string; matricule: string; name: string };
    course?: { id: string; code: string; title: string };
  };
};
export type ReportCategory = "MARK" | "RECORD" | "COURSE";
export type ReportItemCourse = { id: string; code: string; title: string };
export type Enquiry = {
  id: string;
  reference?: string | null;
  studentId: string;
  category: ReportCategory;
  office: Role;
  message: string;
  status: "OPEN" | "RESOLVED";
  response?: string;
  resolvedAt?: string | null;
  createdAt: string;
  marks: { markId: string; course: ReportItemCourse | null; assessment: string | null; score: number | null; maxScore: number }[];
  courses: ReportItemCourse[];
  attachment?: { fileName: string; mimeType: string; size: number } | null;
  student?: { id: string; matricule: string; name: string } | null;
};
export type OwnCourse = { id: string; code: string; title: string; curriculumSemester?: number };
export type AuditLog = {
  id: string;
  userId: string;
  userName: string;
  role: string;
  action: string;
  resourceId: string;
  oldValue: unknown;
  newValue: unknown;
  timestamp: string;
  result: string;
};
export type Mail = { id: string; to: string; subject: string; body: string; status: string; createdAt: string };
export type Challenge = { challengeId: string; message: string; developmentCode?: string };
export type Purpose = "register" | "reset" | "invite";
export type Section = "ANGLOPHONE" | "FRANCOPHONE";
export type RegisterDetails = { matricule: string; name: string; batchYear: string; section: Section };

export type Attestation = {
  id: string;
  reference: string;
  studentId: string;
  batchId: string;
  semesterId: string;
  status: "PENDING_SIGNATURE" | "SIGNED" | "SUPERSEDED";
  upToDate: boolean;
  snapshot: {
    name: string;
    matricule: string;
    programme: string;
    degree: string;
    cohort: string;
    level: number;
    yearLabel: string;
    semesterName: string;
    curriculumSemester: number;
    position: number;
    total: number;
    finalAverage: number;
    creditsEarned: number;
    creditsTotal: number;
  };
  issuedAt: string;
  signedByName: string | null;
  signatoryTitle: string | null;
  signedAt: string | null;
};
