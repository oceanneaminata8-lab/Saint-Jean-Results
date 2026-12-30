// HTTP client for the REST API (HTTPS in production, NFR10). Sends the JWT
// access token as a Bearer header and transparently refreshes it once when the
// server answers 401.
import { currentLang, tr } from "../i18n/i18n";
import { Platform } from "react-native";
import { loadRefreshToken, saveRefreshToken } from "../auth/tokenStorage";
import type { Session } from "../../domain/types";

export class ApiError extends Error {
  constructor(message: string, public status: number, public code: string) {
    super(message);
  }
}

const webHost = Platform.OS === "web" ? globalThis.location?.hostname : "";
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "web" ? `http://${webHost || "localhost"}:4000/api` : "http://10.0.2.2:4000/api");

let accessToken: string | null = null;
let refreshToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSignedOut: () => void = () => {};

export const setSignedOutHandler = (handler: () => void) => {
  onSignedOut = handler;
};
export const hasSession = () => !!accessToken;
// "Remember me" off: the session lives in memory only and ends with the app.
let persist = true;
export const setPersistSession = (value: boolean) => {
  persist = value;
};
export const currentRefreshToken = () => refreshToken;

export async function storeSession(session: Session | null) {
  accessToken = session?.accessToken ?? null;
  refreshToken = session?.refreshToken ?? null;
  if (!session) actingRole = null;
  await saveRefreshToken(persist ? refreshToken : null);
}

// Role chosen in the profile by an account holding several staff roles (null = its own role).
let actingRole: string | null = null;
export const setActingRole = (role: string | null) => {
  actingRole = role;
};
export const actingRoleHeader = (): Record<string, string> => (actingRole ? { "X-Acting-Role": actingRole } : {});

async function send(path: string, method: string, body: unknown, auth: boolean) {
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        "Accept-Language": currentLang(),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(auth && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(auth ? actingRoleHeader() : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiError(tr("Cannot reach the results service. Check your connection and try again.", "Impossible de joindre le service des résultats. Vérifiez votre connexion et réessayez."), 0, "OFFLINE");
  }
}

// Exchanges the stored refresh token for a new pair (single flight).
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      refreshToken ??= await loadRefreshToken();
      if (!refreshToken) return false;
      const response = await send("/auth/refresh", "POST", { refreshToken }, false);
      if (!response.ok) {
        if (response.status === 401) await storeSession(null);
        return false;
      }
      await storeSession(await response.json());
      return true;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Reads are retried while the service or its database reconnects (offline / 503).
async function sendWithRetry(path: string, method: string, body: unknown, auth: boolean) {
  const attempts = method === "GET" ? 4 : 1;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await send(path, method, body, auth);
      if (response.status !== 503 || attempt >= attempts) return response;
    } catch (error) {
      if (attempt >= attempts) throw error;
    }
    await pause(1000 * 2 ** (attempt - 1));
  }
}

export async function request<T>(path: string, method = "GET", body?: unknown, auth = true): Promise<T> {
  let response = await sendWithRetry(path, method, body, auth);
  if (response.status === 401 && auth && (await refreshSession()))
    response = await send(path, method, body, auth);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && auth) {
      await storeSession(null);
      onSignedOut();
    }
    throw new ApiError(
      data.error?.message || tr("The request failed. Please retry.", "La requête a échoué. Veuillez réessayer."),
      response.status,
      data.error?.code || "REQUEST_FAILED",
    );
  }
  return data as T;
}

// Ensures a valid access token, then returns it (used for file downloads).
export async function freshAccessToken() {
  await request("/me");
  return accessToken ?? "";
}
