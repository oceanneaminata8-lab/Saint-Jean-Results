// Language of a downloaded document, independent of the app's language (defaults to it).
import React, { useEffect, useState } from "react";
import { Body, Chips } from "./ui";
import { tr, useLang, type Lang } from "../core/i18n/i18n";

export function useDocLang() {
  const { lang } = useLang();
  const [docLang, setDocLang] = useState<Lang>(lang);
  useEffect(() => setDocLang(lang), [lang]);
  return [docLang, setDocLang] as const;
}

export function DocLangPicker({ value, onChange }: { value: Lang; onChange: (lang: Lang) => void }) {
  return (
    <>
      <Body small>{tr("Document language", "Langue du document")}</Body>
      <Chips<Lang> items={["en", "fr"]} labels={{ en: "English", fr: "Français" }} value={value} onChange={onChange} />
    </>
  );
}
