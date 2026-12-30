// One typed function per REST endpoint (TRS Table 15).
import { currentLang, tr, type Lang } from "../i18n/i18n";
import { Platform } from "react-native";
import type { DocumentPickerAsset } from "expo-document-picker";
import { API_URL, ApiError, actingRoleHeader, freshAccessToken, request } from "./client";
import type * as T from "../../domain/types";

const q = (params: Record<string, string | undefined>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "") as [string, string][];
  return entries.length ? `?${new URLSearchParams(entries)}` : "";
};

// Authentication (FR1–FR3)
export const auth = {
  login: (email: string, password: string) => request<T.Session>("/auth/login", "POST", { email, password }, false),
  logout: (refreshToken: string | null) => request("/auth/logout", "POST", { refreshToken }, false),
  requestCode: (purpose: T.Purpose, email: string, student?: T.RegisterDetails) =>
    request<T.Challenge>(
      purpose === "register" ? "/auth/register" : purpose === "invite" ? "/auth/invitation" : "/auth/forgot-password",
      "POST",
      { email, ...(purpose === "register" ? student : {}) },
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
  setLanguage: (language: "en" | "fr") => request("/me/language", "PATCH", { language }),
  setPushToken: (token: string, enabled: boolean) => request("/me/push-token", "POST", { token, enabled }),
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
  uploadProgrammePdf: (programId: string, yearId: string) => uploadProgrammePdf(programId, yearId),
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
  courses: () => request<T.OwnCourse[]>("/students/me/courses"),
  reportIssue: (body: { category: T.ReportCategory; markIds?: string[]; courseIds?: string[]; message: string }) =>
    request<{ id: string; reference: string; office: T.Role }>("/enquiries", "POST", body),
  downloadStatement: (semesterId: string, fileLabel: string, lang?: Lang) =>
    downloadPdf(`/students/me/statement.pdf${q({ semester: semesterId })}`, `Saint-Jean-results-${fileLabel}.pdf`, tr("Your result statement", "Votre relevé de résultats"), lang),
  attestations: () => request<T.Attestation[]>("/students/me/attestations"),
};

type UploadMessages = { tooLarge: string; wrongType: string; failed: string };
export type PickedFile = { asset: DocumentPickerAsset; contentType: string };

// Lets the user pick one file and checks its size and type. Returns null when cancelled.
async function pickFile(types: string[], maxBytes: number, messages: UploadMessages): Promise<PickedFile | null> {
  const picker = await import("expo-document-picker");
  const picked = await picker.getDocumentAsync({ type: types, copyToCacheDirectory: true, multiple: false });
  if (picked.canceled) return null;
  const file = picked.assets[0];
  if (file.size && file.size > maxBytes) throw Error(messages.tooLarge);
  const lower = file.name.toLowerCase();
  const contentType = types.find((t) => t === file.mimeType) ?? (lower.endsWith(".pdf") ? "application/pdf" : lower.endsWith(".png") ? "image/png" : /\.jpe?g$/.test(lower) ? "image/jpeg" : "");
  if (!types.includes(contentType)) throw Error(messages.wrongType);
  return { asset: file, contentType };
}

// Sends a picked file as the raw request body.
async function uploadFile(path: (fileName: string) => string, { asset: file, contentType }: PickedFile, failed: string): Promise<unknown> {
  const url = `${API_URL}${path(file.name)}`;
  const headers = { Authorization: `Bearer ${await freshAccessToken()}`, "Content-Type": contentType, ...actingRoleHeader(), "Accept-Language": currentLang() };
  let status: number;
  let text: string;
  if (Platform.OS === "web") {
    const response = await fetch(url, { method: "POST", headers, body: file.file ?? (await (await fetch(file.uri)).blob()) });
    status = response.status;
    text = await response.text();
  } else {
    const fs = await import("expo-file-system/legacy");
    const response = await fs.uploadAsync(url, file.uri, { httpMethod: "POST", uploadType: fs.FileSystemUploadType.BINARY_CONTENT, headers });
    status = response.status;
    text = response.body;
  }
  const data = (() => { try { return JSON.parse(text); } catch { return {}; } })();
  if (status < 200 || status >= 300) throw new ApiError(data.error?.message || failed, status, data.error?.code || "UPLOAD_FAILED");
  return data;
}

// Pick then upload. Returns null when cancelled.
async function pickAndUpload(path: (fileName: string) => string, types: string[], maxBytes: number, messages: UploadMessages): Promise<unknown | null> {
  const file = await pickFile(types, maxBytes, messages);
  return file && uploadFile(path, file, messages.failed);
}

// Picks the official programme PDF and publishes it for one academic year. Returns null when cancelled.
function uploadProgrammePdf(programId: string, yearId: string) {
  return pickAndUpload(
    (name) => `/programs/${programId}/versions/document?yearId=${encodeURIComponent(yearId)}&fileName=${encodeURIComponent(name)}`,
    ["application/pdf"],
    15 * 1024 * 1024,
    {
      tooLarge: tr("The PDF is larger than 15 MB.", "Le PDF dépasse 15 Mo."),
      wrongType: tr("Choose a PDF file.", "Choisissez un fichier PDF."),
      failed: tr("The programme PDF could not be uploaded.", "Le PDF du programme n'a pas pu être téléversé."),
    },
  ) as Promise<T.ProgrammeVersion | null>;
}

// Downloads a protected PDF in the chosen language (default: the app's): browser download on web, share sheet on Android.
export async function downloadPdf(path: string, fileName: string, dialogTitle: string, lang: Lang = currentLang(), mimeType = "application/pdf") {
  const url = `${API_URL}${path}${path.includes("?") ? "&" : "?"}lang=${lang}`;
  const token = await freshAccessToken();
  if (Platform.OS === "web") {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}`, ...actingRoleHeader(), "Accept-Language": lang } });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ApiError(error.error?.message || tr("The document is unavailable.", "Le document est indisponible."), response.status, "PDF_FAILED");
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
  if (!fs.cacheDirectory) throw Error(tr("A download folder is not available on this device.", "Aucun dossier de téléchargement n'est disponible sur cet appareil."));
  const result = await fs.downloadAsync(url, `${fs.cacheDirectory}${fileName}`, { headers: { Authorization: `Bearer ${token}`, ...actingRoleHeader(), "Accept-Language": lang } });
  if (result.status !== 200) throw Error(tr("The document could not be downloaded.", "Le document n'a pas pu être téléchargé."));
  if (!(await sharing.isAvailableAsync())) throw Error(tr("This device does not support sharing the document.", "Cet appareil ne permet pas de partager le document."));
  await sharing.shareAsync(result.uri, { mimeType, dialogTitle });
}

// Programme publication and the dynamic curriculum (Administrator / Course Administrator).
export const programme = {
  setPublished: (programId: string, published: boolean) =>
    request<{ status: string }>(`/programs/${programId}/publication`, "PATCH", { published }),
  downloadPdf: (programId: string, code: string, lang?: Lang) => downloadPdf(`/programs/${programId}/programme.pdf`, `${code}-programme-${lang ?? currentLang()}.pdf`, tr("Programme", "Programme"), lang),
  downloadVersionPdf: (version: T.ProgrammeVersion, code: string, lang?: Lang) =>
    downloadPdf(
      `/programme-versions/${version.id}/programme.pdf`,
      `${code}-${version.yearLabel}-programme-r${version.revision}-${lang ?? currentLang()}.pdf`,
      tr("Programme", "Programme"),
      lang,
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
  awaitingSignature: () => request<{ count: number }>("/attestations/awaiting-signature"),
  list: (semesterId: string, batchId: string) => request<T.Attestation[]>(`/attestations${q({ semesterId, batchId })}`),
  issue: (semesterId: string, batchId: string) =>
    request<{ issued: number; unchanged: number }>("/attestations/issue", "POST", { semesterId, batchId }),
  sign: (ids: string[], signatoryTitle: string) => request<{ signed: number }>("/attestations/sign", "PATCH", { ids, signatoryTitle }),
  downloadPdf: (a: T.Attestation, lang?: Lang) => downloadPdf(`/attestations/${a.id}/pdf`, `Attestation-of-rank-${a.reference}.pdf`, tr("Attestation of rank", "Attestation de rang"), lang),
};

// Staff: students and accounts (FR4, FR12)
export const students = {
  list: (params: { courseId?: string; batchId?: string } = {}) => request<T.StudentRecord[]>(`/students${q(params)}`),
  update: (
    id: string,
    body: Partial<{ name: string; matricule: string; email: string; enrolmentStatus: string; statusPublished: boolean; courseIds: string[]; batchId: string; section: "ANGLOPHONE" | "FRANCOPHONE"; penalty: { semesterId: string; points: number; reason: string } }>,
  ) => request(`/students/${id}`, "PATCH", body),
  transcripts: (id: string) => request<T.TranscriptRow[]>(`/students/${id}/transcripts`),
  downloadTranscript: (student: { id: string; matricule: string }, row: T.TranscriptRow, lang?: Lang) =>
    downloadPdf(
      `/students/${student.id}/transcript.pdf${q({ semester: row.semesterId })}`,
      `Transcript-${student.matricule}-${row.yearLabel.replace("–", "-")}-S${row.semesterNumber}.pdf`,
      tr("Academic transcript", "Relevé de notes"),
      lang,
    ),
  import: (records: Record<string, unknown>[]) => request<{ imported: number }>("/students/import", "POST", { records }),
};
export const users = {
  list: (role?: T.Role) => request<T.User[]>(`/users${q({ role })}`),
  setEnabled: (id: string, enabled: boolean) => request(`/users/${id}/${enabled ? "enable" : "disable"}`, "PATCH", {}),
  teachers: () => request<{ id: string; name: string; email: string }[]>("/teachers"),
  invite: (name: string, email: string, role: T.Role, scope?: T.AdminScope) =>
    request("/staff/invite", "POST", { name, email, role, ...scope }),
  setManagedPrograms: (id: string, scope: T.AdminScope) => request(`/users/${id}/programs`, "PATCH", scope),
};

// Marks (FR7, FR8, FR10, FR14, FR15, FR17)
export const marks = {
  list: (params: { status?: T.Stage; courseId?: string; semesterId?: string }) => request<T.Mark[]>(`/marks${q(params)}`),
  sheet: (courseId: string, assessmentId: string) => request<T.Sheet>(`/marks/sheet${q({ courseId, assessmentId })}`),
  saveDrafts: (courseId: string, assessmentId: string, scores: { studentId: string; score: number | null; absent?: boolean; version: number }[]) =>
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
  openResits: (semesterId: string, batchId: string) =>
    request<{ students: number; courses: number; added: number }>("/results/resits", "POST", { semesterId, batchId }),
  computeRanking: (semesterId: string, batchId: string) => request("/rankings/compute", "POST", { semesterId, batchId }),
  publishRanking: (semesterId: string, batchId: string) => request("/rankings/publish", "POST", { semesterId, batchId }),
};

const PROOF_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const PROOF_MAX = 5 * 1024 * 1024;
const proofMessages = (): UploadMessages => ({
  tooLarge: tr("The attachment is larger than 5 MB.", "La pièce jointe dépasse 5 Mo."),
  wrongType: tr("Attach a PDF, JPEG or PNG file.", "Joignez un fichier PDF, JPEG ou PNG."),
  failed: tr("The attachment could not be sent.", "La pièce jointe n'a pas pu être envoyée."),
});

export const enquiries = {
  list: () => request<T.Enquiry[]>("/enquiries"),
  resolve: (id: string, response: string) => request(`/enquiries/${id}`, "PATCH", { response }),
  // Optional proof (PDF, JPEG or PNG, up to 5 MB): chosen before filing, or later for an open report.
  pickProof: () => pickFile(PROOF_TYPES, PROOF_MAX, proofMessages()),
  // Uploads the chosen file, or lets the user pick one. Returns null when cancelled.
  attachProof: (id: string, file?: PickedFile) => {
    const path = (name: string) => `/enquiries/${id}/attachment?fileName=${encodeURIComponent(name)}`;
    return file ? uploadFile(path, file, proofMessages().failed) : pickAndUpload(path, PROOF_TYPES, PROOF_MAX, proofMessages());
  },
  downloadReport: (e: T.Enquiry, lang?: Lang) => downloadPdf(`/enquiries/${e.id}/report.pdf`, `${e.reference ?? e.id}.pdf`, tr("Report form", "Fiche de signalement"), lang),
  downloadProof: (e: T.Enquiry) =>
    downloadPdf(`/enquiries/${e.id}/attachment`, e.attachment?.fileName ?? "proof", tr("Proof attached", "Pièce justificative"), undefined, e.attachment?.mimeType),
};
export const audit = { list: (limit = 200) => request<T.AuditLog[]>(`/audit-logs${q({ limit: String(limit) })}`) };
export const devMailbox = () => request<{ messages: T.Mail[] }>("/dev/mailbox");
