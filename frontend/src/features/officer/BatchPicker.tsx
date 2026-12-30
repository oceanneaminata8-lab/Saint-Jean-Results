// Cohort (ranking population) selector: the cohorts studying in the selected year.
import React, { useEffect } from "react";
import { useAcademic } from "../../core/academic/AcademicContext";
import { Chips, Body } from "../../ui/ui";
import { cohortsInYear } from "../../domain/curriculum";
import { tr, useLang } from "../../core/i18n/i18n";

export function BatchPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  useLang();
  const { data, semester } = useAcademic();
  const cohorts = cohortsInYear(data, semester?.yearId);
  const ids = cohorts.map((c) => c.batch.id).join(",");
  useEffect(() => {
    if (cohorts.length && !cohorts.some((c) => c.batch.id === value)) onChange(cohorts[0].batch.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, value]);
  if (!cohorts.length) return <Body>{tr("No cohort is studying in this academic year.", "Aucune promotion n'étudie durant cette année académique.")}</Body>;
  return (
    <Chips
      items={cohorts.map((c) => c.batch.id)}
      labels={Object.fromEntries(cohorts.map((c) => [c.batch.id, `${c.batch.label} · L${c.level}`]))}
      value={value}
      onChange={onChange}
    />
  );
}
