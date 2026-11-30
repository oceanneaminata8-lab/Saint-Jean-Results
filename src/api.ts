import { Platform } from "react-native";
export type Role = "Student" | "Teacher" | "Results Officer" | "Administrator";
export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "ACTIVE" | "DISABLED";
  studentId?: string;
  verified: boolean;
};
export type Student = {
  id: string;
  name: string;
  email: string;
  matricule: string;
  programme: string;
  level: number;
  batch: string;
  enrolmentStatus: string;
  statusPublished: boolean;
  courseIds: string[];
};
export type Course = {
  id: string;
  name: string;
  credits: number;
  year: string;
  semester: number;
  programme: string;
  level: number;
  teacherIds: string[];
  maxScore: number;
};
export type Mark = {
  id: string;
  course: string;
  studentId: string;
  student: string;
  assessment: string;
  year: string;
  semester: number;
  score: number | null;
  stage: "DRAFT" | "SUBMITTED" | "VALIDATED" | "PUBLISHED";
  everSubmitted: boolean;
  version: number;
  updatedAt: string;
};
export type Final = {
  id: string;
  studentId: string;
  batch: string;
  year: string;
  semester: number;
  average: number;
  courses: { course: string; name: string; credits: number; score: number }[];
  stage: string;
  weights: Record<string, number>;
  computedAt: string;
};
export type Ranking = {
  id: string;
  studentId: string;
  batch: string;
  year: string;
  semester: number;
  position: number;
  total: number;
  average: number;
  stage: string;
  tieRule: string;
};
export type Permit = {
  id: string;
  markId: string;
  requestedBy: string;
  requestedName: string;
  reason: string;
  decision: string;
  used: boolean;
  expiresAt: number;
};
export type Audit = {
  id: string;
  actorName: string;
  role: string;
  action: string;
  resource: string;
  before: unknown;
  after: unknown;
  createdAt: string;
};
export type Notification = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};
export type Issue = {
  id: string;
  studentId: string;
  markId: string;
  message: string;
  status: string;
  response?: string;
};
export type Snapshot = {
  user: User;
  students: Student[];
  courses: Course[];
  marks: Mark[];
  users: User[];
  teachers: User[];
  settings: {
    years: string[];
    currentYear: string;
    currentSemester: number;
    weights: Record<string, number>;
    passMark: number;
    tieRule: string;
  };
  finals: Final[];
  rankings: Ranking[];
  permits: Permit[];
  audit: Audit[];
  notifications: Notification[];
  issues: Issue[];
  emailMode: string;
};
export type Challenge = {
  challengeId: string;
  message: string;
  developmentCode?: string;
};
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
}
const webHost = Platform.OS === "web" ? globalThis.location?.hostname : "";
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "web"
    ? webHost === "localhost" || webHost === "127.0.0.1"
      ? `http://${webHost}:4000/api`
      : "/api"
    : "http://10.0.2.2:4000/api");
let nativeToken: string | null = null;
export async function api<T = Record<string, unknown>>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      credentials: Platform.OS === "web" ? "include" : "omit",
      headers: {
        "Content-Type": "application/json",
        ...(nativeToken ? { Authorization: `Bearer ${nativeToken}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(
      "Cannot reach the results service. Check your connection and try again.",
      0,
      "OFFLINE",
    );
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new ApiError(
      data.error?.message || "The request failed. Please retry.",
      response.status,
      data.error?.code || "REQUEST_FAILED",
    );
  return data;
}
export async function login(email: string, password: string) {
  const result = await api<{ user: User; token?: string }>(
    "/auth/login",
    "POST",
    { email, password, client: Platform.OS === "web" ? "web" : "native" },
  );
  nativeToken = result.token || null;
  if (Platform.OS !== "web" && nativeToken) {
    const storage = await import("expo-secure-store");
    await storage.setItemAsync("saint-jean-session", nativeToken);
  }
  return result.user;
}
export async function restoreSession() {
  if (Platform.OS !== "web") {
    const storage = await import("expo-secure-store");
    nativeToken = await storage.getItemAsync("saint-jean-session");
  }
}
export async function logout() {
  try {
    await api("/auth/logout", "POST", {});
  } finally {
    nativeToken = null;
    if (Platform.OS !== "web") {
      const storage = await import("expo-secure-store");
      await storage.deleteItemAsync("saint-jean-session");
    }
  }
}
export const getSnapshot = () => api<Snapshot>("/bootstrap");
export async function downloadStatement(year: string, semester: number) {
  const url = `${API_URL}/students/me/statement.pdf?${new URLSearchParams({ year, semester: String(semester) })}`;
  if (Platform.OS === "web") {
    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ApiError(
        error.error?.message || "The result statement is unavailable.",
        response.status,
        "PDF_FAILED",
      );
    }
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `Saint-Jean-results-S${semester}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
    return;
  }
  const fs = await import("expo-file-system/legacy");
  const sharing = await import("expo-sharing");
  if (!fs.cacheDirectory)
    throw Error("A download folder is not available on this device.");
  const path = `${fs.cacheDirectory}Saint-Jean-results-S${semester}.pdf`;
  const result = await fs.downloadAsync(url, path, {
    headers: { Authorization: `Bearer ${nativeToken || ""}` },
  });
  if (result.status !== 200)
    throw Error("The result statement could not be downloaded.");
  if (await sharing.isAvailableAsync())
    await sharing.shareAsync(result.uri, {
      mimeType: "application/pdf",
      dialogTitle: "Your result statement",
    });
  else
    throw Error(
      "This device does not support sharing the downloaded statement.",
    );
}
export { parseStudentCsv } from "./csv";
