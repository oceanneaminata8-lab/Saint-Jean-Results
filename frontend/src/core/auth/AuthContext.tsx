// Session state: restores the session from the keystore at launch, signs in
// and out, and exposes the signed-in user (/api/me).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { currentRefreshToken, refreshSession, setPersistSession, setSignedOutHandler, storeSession } from "../api/client";
import { saveRememberedEmail } from "./tokenStorage";
import { auth, me as meApi } from "../api/endpoints";
import type { Me } from "../../domain/types";

type AuthState = {
  status: "restoring" | "signedOut" | "signedIn";
  me: Me | null;
  signIn: (email: string, password: string, remember?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
};
const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthState["status"]>("restoring");
  const [me, setMe] = useState<Me | null>(null);

  const reset = useCallback(() => {
    setMe(null);
    setStatus("signedOut");
  }, []);

  useEffect(() => {
    setSignedOutHandler(reset);
    (async () => {
      try {
        if (await refreshSession()) {
          setMe(await meApi.get());
          setStatus("signedIn");
          return;
        }
      } catch {
        // offline or expired: show sign-in
      }
      setStatus("signedOut");
    })();
  }, [reset]);

  const signIn = useCallback(async (email: string, password: string, remember = true) => {
    const address = email.trim().toLowerCase();
    const session = await auth.login(address, password);
    setPersistSession(remember);
    await storeSession(session);
    await saveRememberedEmail(remember ? address : null);
    setMe(await meApi.get());
    setStatus("signedIn");
  }, []);

  const signOut = useCallback(async () => {
    try {
      await auth.logout(currentRefreshToken());
    } catch {
      // the local session is cleared even when offline
    }
    await storeSession(null);
    reset();
  }, [reset]);

  const reload = useCallback(async () => {
    setMe(await meApi.get());
  }, []);

  const value = useMemo(() => ({ status, me, signIn, signOut, reload }), [status, me, signIn, signOut, reload]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw Error("useAuth must be used inside AuthProvider");
  return value;
}

export function useMe() {
  const { me } = useAuth();
  if (!me) throw Error("Signed-in screen rendered without a session");
  return me;
}
