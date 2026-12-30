// Current app language, readable anywhere (no React, no native modules, so domain code and tests can use it).
// Write every visible text as tr("English", "Français") inside a function or render, never at module level.
// A component that renders tr() texts calls useLang() (from ./i18n) so it re-renders on a language switch.
export type Lang = "en" | "fr";

let current: Lang = /^fr/i.test(Intl.DateTimeFormat().resolvedOptions().locale) ? "fr" : "en";
export const currentLang = () => current;
export const setCurrentLang = (lang: Lang) => {
  current = lang;
};
export const tr = (en: string, fr: string) => (current === "fr" ? fr : en);
// For toLocaleString / toLocaleDateString.
export const locale = () => (current === "fr" ? "fr-FR" : "en-GB");
