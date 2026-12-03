// Academic structure (years, semesters, programmes, batches) and the period
// selected by the user (FR5: filter results by academic year and semester).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { academic } from "../api/endpoints";
import type { Academic, Semester } from "../../domain/types";

type AcademicState = {
  data: Academic | null;
  semester: Semester | null;
  yearLabel: string;
  periodLabel: string;
  setSemesterId: (id: string) => void;
  reload: () => Promise<void>;
};
const Ctx = createContext<AcademicState | null>(null);

export function AcademicProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Academic | null>(null);
  const [semesterId, setSemesterId] = useState<string | null>(null);
  const reload = useCallback(async () => {
    const next = await academic.overview();
    setData(next);
    setSemesterId((current) =>
      current && next.semesters.some((s) => s.id === current) ? current : next.current.semesterId ?? next.semesters[0]?.id ?? null,
    );
  }, []);
  useEffect(() => {
    reload().catch(() => {});
  }, [reload]);

  const value = useMemo(() => {
    const semester = data?.semesters.find((s) => s.id === semesterId) ?? null;
    const yearLabel = data?.years.find((y) => y.id === semester?.yearId)?.label ?? "";
    return {
      data,
      semester,
      yearLabel,
      periodLabel: semester ? `${yearLabel} · ${semester.name}` : "No academic period",
      setSemesterId,
      reload,
    };
  }, [data, semesterId, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAcademic() {
  const value = useContext(Ctx);
  if (!value) throw Error("useAcademic must be used inside AcademicProvider");
  return value;
}

// Ordered list of every semester, newest year first, for the period picker.
export function orderedSemesters(data: Academic | null) {
  if (!data) return [];
  return data.years.flatMap((y) =>
    data.semesters
      .filter((s) => s.yearId === y.id)
      .sort((a, b) => a.number - b.number)
      .map((s) => ({ ...s, label: `${y.label} · ${s.name}` })),
  );
}
