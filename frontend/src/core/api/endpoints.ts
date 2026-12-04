// One typed function per REST endpoint (TRS Table 15).
import { Platform } from "react-native";
import { API_URL, ApiError, freshAccessToken, request } from "./client";
import type * as T from "../../domain/types";

const q = (params: Record<string, string | undefined>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "") as [string, string][];
  return entries.length ? `?${new URLSearchParams(entries)}` : "";
};

// Authentication (FR1–FR3)
export const auth = {
  login: (email: string, password: string) => request<T.Session>("/auth/login", "POST", { email, password }, false),
  logout: (refreshToken: string | null) => request("/auth/logout", "POST", { refreshToken }, false),
  requestCode: (purpose: T.Purpose, email: string, matricule?: string, batchYear?: string) =>
    request<T.Challenge>(
      purpose === "register" ? "/auth/register" : purpose === "invite" ? "/auth/invitation" : "/auth/forgot-password",
      "POST",
      { email, ...(purpose === "register" ? { matricule, batchYear } : {}) },
      false,
    ),
  verify: (challengeId: string, code: string) =>
    request<{ activationToken: string; purpose: T.Purpose }>("/auth/verify", "POST", { challengeId, code }, false),
  activate: (challengeId: string, activationToken: string, password: string) =>
    request("/auth/activate", "POST", { challengeId, activationToken, password }, false),
  changePassword: (currentPassword: string, newPassword: string) =>
    request("/auth/change-password", "POST", { currentPassword, newPassword }),
};

// Service status: database and email delivery mode (development or smtp).
export const system = {
  health: () => request<{ ok: boolean; emailMode: "development" | "smtp" }>("/health", "GET", undefined, false),
};

export const me = {
  get: () => request<T.Me>("/me"),
  updateProfilePicture: (profilePicture: string | null) =>
    request("/me/profile-picture", "PATCH", { profilePicture }),
  readNotification: (id: string) => request(`/notifications/${id}/read`, "PATCH", {}),
};

// Academic structure (FR5, FR6)
export const academic = {
  overview: () => request<T.Academic>("/academic"),
  createYear: (label: string) => request("/years", "POST", { label }),
  createBatch: (programId: string, yearId: string, label?: string) =>
    request<T.Batch>("/batches", "POST", { programId, yearId, ...(label ? { label } : {}) }),
  setCurrentSemester: (id: string) => request(`/semesters/${id}/current`, "PATCH", {}),
  setProgramLanguage: (id: string, language: NonNullable<T.Program["language"]>) =>
    request(`/programs/${id}/language`, "PATCH", { language }),
  courses: (semesterId?: string, batchId?: string) => request<T.Course[]>(`/courses${q({ semesterId, batchId })}`),
  curriculum: (programId: string) => request<T.Curriculum>(`/programs/${programId}/curriculum`),
  programmeVersions: (programId: string) => request<T.ProgrammeVersion[]>(`/programs/${programId}/versions`),
  programmeVersion: (versionId: string) => request<T.ProgrammeVersionCurriculum>(`/programme-versions/${versionId}`),
  createProgrammeVersion: (programId: string, yearId: string) =>
    request<T.ProgrammeVersion>(`/programs/${programId}/versions`, "POST", { yearId }),
  openOfferings: (programId: string, yearId: string) =>
    request<{ created: number; enrolled: number; cohorts: { cohort: string; level: number; courses: number; created: number }[] }>(
      `/programs/${programId}/offerings`,
      "POST",
      { yearId },
    ),
  createCourse: (body: { code: string; teachingUnitId: string; semesterId: string }) =>
    request<T.Course & { enrolled: number }>("/courses", "POST", body),
  updateCourse: (id: string, body: { title?: string; coefficient?: number; teacherIds?: string[]; batchIds?: string[] }) =>
    request(`/courses/${id}`, "PATCH", body),
  proposeAssessmentPlan: (
    id: string,
    assessments: { assessmentId: string; method: string; procedure: string; weight: number }[],
  ) => request(`/courses/${id}/assessment-proposal`, "POST", { assessments }),
  reviewAssessmentPlan: (id: string, action: "APPROVE" | "REQUEST_CHANGES", reason?: string) =>
    request(`/courses/${id}/assessment-proposal`, "PATCH", { action, ...(reason ? { reason } : {}) }),
  deleteCourse: (id: string) => request<{ unenrolled: number }>(`/courses/${id}`, "DELETE"),
};

// Student's own data (FR8 to FR13, NFR4). Identity comes from the token.
export const student = {
  results: (semester?: string) => request<T.MyResults>(`/students/me/results${q({ semester })}`),
  status: () => request<T.StudentStatus>("/students/me/status"),
  position: (semester?: string) => request<T.Position[]>(`/students/me/position${q({ semester })}`),
  reportIssue: (markId: string, message: string) => request("/enquiries", "POST", { markId, message }),
  downloadStatement: (semesterId: string, fileLabel: string) =>
    downloadPdf(`/students/me/statement.pdf${q({ semester: semesterId })}`, `Saint-Jean-results-${fileLabel}.pdf`, "Your result statement"),
  attestations: () => request<T.Attestation[]>("/students/me/attestations"),
};

// Downloads a protected PDF: browser download on web, share sheet on Android.
export async function downloadPdf(path: string, fileName: string, dialogTitle: string) {
  const url = `${API_URL}${path}`;
  const token = await freshAccessToken();
  if (Platform.OS === "web") {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ApiError(error.error?.message || "The document is unavailable.", response.status, "PDF_FAILED");
    }
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
    return;
  }
  const fs = await import("expo-file-system/legacy");
  const sharing = await import("expo-sharing");
  if (!fs.cacheDirectory) throw Error("A download folder is not available on this device.");
  const result = await fs.downloadAsync(url, `${fs.cacheDirectory}${fileName}`, { headers: { Authorization: `Bearer ${token}` } });
  if (result.status !== 200) throw Error("The document could not be downloaded.");
  if (!(await sharing.isAvailableAsync())) throw Error("This device does not support sharing the document.");
  await sharing.shareAsync(result.uri, { mimeType: "application/pdf", dialogTitle });
}

// Programme publication and the dynamic curriculum (Administrator / Course Administrator).
export const programme = {
  setPublished: (programId: string, published: boolean) =>
    request<{ status: string }>(`/programs/${programId}/publication`, "PATCH", { published }),
  downloadPdf: (programId: string, code: string) => downloadPdf(`/programs/${programId}/programme.pdf`, `${code}-programme.pdf`, "Programme"),
  downloadVersionPdf: (version: T.ProgrammeVersion, code: string) =>
    downloadPdf(
      `/programme-versions/${version.id}/programme.pdf`,
      `${code}-${version.yearLabel}-programme-r${version.revision}.pdf`,
      "Programme",
    ),
  addTeachingUnit: (programId: string, body: { code: string; title: string; credits: number; curriculumSemester: number }) =>
    request(`/programs/${programId}/teaching-units`, "POST", body),
  updateTeachingUnit: (id: string, body: { title?: string; credits?: number }) => request(`/teaching-units/${id}`, "PATCH", body),
  deleteTeachingUnit: (id: string) => request(`/teaching-units/${id}`, "DELETE"),
  addCourse: (unitId: string, body: { code: string; title: string; coefficient: number; hours?: Partial<T.Hours> }) =>
    request(`/teaching-units/${unitId}/courses`, "POST", body),
  updateCourse: (unitId: string, code: string, body: { title?: string; coefficient?: number; hours?: Partial<T.Hours> }) =>
    request(`/teaching-units/${unitId}/courses/${code}`, "PATCH", body),
  removeCourse: (unitId: string, code: string) => request(`/teaching-units/${unitId}/courses/${code}`, "DELETE"),
};

// Attestations of rank (issued per class, signed by the Administrator).
export const attestations = {
  list: (semesterId: string, batchId: string) => request<T.Attestation[]>(`/attestations${q({ semesterId, batchId })}`),
  issue: (semesterId: string, batchId: string) =>
    request<{ issued: number; unchanged: number }>("/attestations/issue", "POST", { semesterId, batchId }),
  sign: (ids: string[], signatoryTitle: string) => request<{ signed: number }>("/attestations/sign", "PATCH", { ids, signatoryTitle }),
  downloadPdf: (a: T.Attestation) => downloadPdf(`/attestations/${a.id}/pdf`, `Attestation-of-rank-${a.reference}.pdf`, "Attestation of rank"),
};

// Staff: students and accounts (FR4, FR12)
export const students = {
  list: (params: { courseId?: string; batchId?: string } = {}) => request<T.StudentRecord[]>(`/students${q(params)}`),
  update: (
    id: string,
    body: Partial<{ name: string; matricule: string; email: string; enrolmentStatus: string; statusPublished: boolean; courseIds: string[]; batchId: string }>,
  ) => request(`/students/${id}`, "PATCH", body),
  import: (records: Record<string, unknown>[]) => request<{ imported: number }>("/students/import", "POST", { records }),
};
export const users = {
  list: (role?: T.Role) => request<T.User[]>(`/users${q({ role })}`),
  setEnabled: (id: string, enabled: boolean) => request(`/users/${id}/${enabled ? "enable" : "disable"}`, "PATCH", {}),
  teachers: () => request<{ id: string; name: string; email: string }[]>("/teachers"),
  invite: (name: string, email: string, role: T.Role, managedProgramIds?: string[]) =>
    request("/staff/invite", "POST", { name, email, role, ...(managedProgramIds ? { managedProgramIds } : {}) }),
  setManagedPrograms: (id: string, managedProgramIds: string[]) =>
    request(`/users/${id}/programs`, "PATCH", { managedProgramIds }),
};

// Marks (FR7, FR8, FR10, FR14, FR15, FR17)
export const marks = {
  list: (params: { status?: T.Stage; courseId?: string; semesterId?: string }) => request<T.Mark[]>(`/marks${q(params)}`),
  sheet: (courseId: string, assessmentId: string) => request<T.Sheet>(`/marks/sheet${q({ courseId, assessmentId })}`),
  saveDrafts: (courseId: string, assessmentId: string, scores: { studentId: string; score: number; version: number }[]) =>
    request<{ saved: number }>("/marks", "POST", { courseId, assessmentId, scores }),
  submit: (courseId: string, assessmentId: string) =>
    request<{ submitted: number }>("/marks/submit", "POST", { courseId, assessmentId }),
  validate: (ids: string[]) => request("/marks/validate", "PATCH", { ids }),
  returnToTeacher: (ids: string[], reason: string) => request("/marks/return", "PATCH", { ids, reason }),
  publish: (ids: string[]) => request("/marks/publish", "PATCH", { ids }),
  correct: (id: string, score: number, reason: string, version: number) =>
    request(`/marks/${id}`, "PATCH", { score, reason, version }),
  requestModification: (id: string, reason: string) => request(`/marks/${id}/modification-requests`, "POST", { reason }),
};
export const authorisations = {
  list: () => request<T.Authorisation[]>("/modification-authorisations"),
  decide: (id: string, decision: "GRANTED" | "DENIED", decisionReason: string) =>
    request(`/modification-authorisations/${id}`, "PATCH", { decision, decisionReason }),
};

// Final results and ranking (FR11, FR13)
export const results = {
  list: (semesterId: string, batchId?: string) => request<T.OfficerFinal[]>(`/results${q({ semesterId, batchId })}`),
  compute: (semesterId: string, batchId?: string) =>
    request("/results/compute", "POST", { semesterId, batchId }),
  validate: (semesterId: string, batchId?: string) => request("/results/validate", "POST", { semesterId, batchId }),
  publish: (semesterId: string, batchId?: string) => request("/results/publish", "POST", { semesterId, batchId }),
  computeRanking: (semesterId: string, batchId: string) => request("/rankings/compute", "POST", { semesterId, batchId }),
  publishRanking: (semesterId: string, batchId: string) => request("/rankings/publish", "POST", { semesterId, batchId }),
};

export const enquiries = {
  list: () => request<T.Enquiry[]>("/enquiries"),
  resolve: (id: string, response: string) => request(`/enquiries/${id}`, "PATCH", { response }),
};
export const audit = { list: (limit = 200) => request<T.AuditLog[]>(`/audit-logs${q({ limit: String(limit) })}`) };
export const devMailbox = () => request<{ messages: T.Mail[] }>("/dev/mailbox");
