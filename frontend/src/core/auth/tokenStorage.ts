// The refresh token is kept in the device keystore (expo-secure-store) on
// Android/iOS. The web preview keeps it in sessionStorage for the tab only.
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const KEY = "saint-jean-refresh-token";
const EMAIL_KEY = "saint-jean-remembered-email";

// "Remember me": the institutional email is kept to prefill the sign-in form
// (never the password — the system password manager offers that).
export async function loadRememberedEmail(): Promise<string> {
  try {
    if (Platform.OS === "web") return globalThis.localStorage?.getItem(EMAIL_KEY) ?? "";
    return (await SecureStore.getItemAsync(EMAIL_KEY)) ?? "";
  } catch {
    return "";
  }
}

export async function saveRememberedEmail(email: string | null) {
  try {
    if (Platform.OS === "web") {
      if (email) globalThis.localStorage?.setItem(EMAIL_KEY, email);
      else globalThis.localStorage?.removeItem(EMAIL_KEY);
      return;
    }
    if (email) await SecureStore.setItemAsync(EMAIL_KEY, email);
    else await SecureStore.deleteItemAsync(EMAIL_KEY);
  } catch {
    // storage unavailable: nothing to remember
  }
}

export async function loadRefreshToken(): Promise<string | null> {
  if (Platform.OS === "web") return globalThis.sessionStorage?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}

export async function saveRefreshToken(value: string | null) {
  if (Platform.OS === "web") {
    if (value) globalThis.sessionStorage?.setItem(KEY, value);
    else globalThis.sessionStorage?.removeItem(KEY);
    return;
  }
  if (value) await SecureStore.setItemAsync(KEY, value);
  else await SecureStore.deleteItemAsync(KEY);
}
