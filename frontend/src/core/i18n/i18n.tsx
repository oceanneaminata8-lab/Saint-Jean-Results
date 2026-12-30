// App language provider. Students start in their section's language (Anglophone → English, Francophone → French);
// anyone can switch in the profile or on the sign-in screens. The choice is kept on the device and on the account,
// and sent to the server (Accept-Language) for its messages. Texts use tr() from ./lang.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

import { currentLang, setCurrentLang, type Lang } from "./lang";

export { currentLang, locale, tr, type Lang } from "./lang";
const KEY = "saint-jean-language";

async function load(): Promise<Lang | null> {
  try {
    const v = Platform.OS === "web" ? globalThis.localStorage?.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    return v === "fr" || v === "en" ? v : null;
  } catch {
    return null;
  }
}
async function save(lang: Lang) {
  try {
    if (Platform.OS === "web") globalThis.localStorage?.setItem(KEY, lang);
    else await SecureStore.setItemAsync(KEY, lang);
  } catch {
    // storage unavailable: the choice lasts for this session
  }
}

type LangState = { lang: Lang; setLang: (lang: Lang) => void };
const LangContext = createContext<LangState | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setState] = useState<Lang>(currentLang());
  useEffect(() => {
    load().then((stored) => {
      if (stored) {
        setCurrentLang(stored);
        setState(stored);
      }
    });
  }, []);
  const setLang = useCallback((next: Lang) => {
    setCurrentLang(next);
    setState(next);
    void save(next);
  }, []);
  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const value = useContext(LangContext);
  if (!value) throw Error("useLang must be used inside I18nProvider");
  return value;
}
