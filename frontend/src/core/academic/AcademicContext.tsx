// Academic structure (years, semesters, programmes, batches) and the period
// selected by the user (FR5: filter results by academic year and semester).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { academic } from "../api/endpoints";
import { tr, useLang } from "../i18n/i18n";
import type { Academic, Semester } from "../../domain/types";

type AcademicState = {
  data: Academic | null;
  semester: Semester | null;
  yearLabel: string;
  periodLabel: string;
  error: string;
  setSemesterId: (id: string) => void;
  reload: () => Promise<void>;
};
const Ctx = createContext<AcademicState | null>(null);

export function AcademicProvider({ children }: { children: React.ReactNode }) {
  const { lang } = useLang();
  const [data, setData] = useState<Academic | null>(null);
  const [semesterId, setSemesterId] = useState<string | null>(null);
  const [error, setError] = useState("");
  // Never throws: a failure is kept in `error` so screens can show it with a retry.
  const reload = useCallback(async () => {
    let next: Academic;
    try {
      next = await academic.overview();
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    setError("");
    setData(next);
    setSemesterId((current) =>
      current && next.semesters.some((s) => s.id === current) ? current : next.current.semesterId ?? next.semesters[0]?.id ?? null,
    );
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo(() => {
    const semester = data?.semesters.find((s) => s.id === semesterId) ?? null;
    const yearLabel = data?.years.find((y) => y.id === semester?.yearId)?.label ?? "";
    return {
      data,
      semester,
      yearLabel,
      periodLabel: semester ? `${yearLabel} · ${semesterName(semester.number)}` : tr("No academic period", "Aucune période académique"),
      error,
      setSemesterId,
      reload,
    };
  }, [data, semesterId, reload, lang, error]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAcademic() {
  const value = useContext(Ctx);
  if (!value) throw Error("useAcademic must be used inside AcademicProvider");
  return value;
}

// Semester names are stored in English; build them in the user's language from the number.
export const semesterName = (n: number) => tr(`Semester ${n}`, `Semestre ${n}`);
