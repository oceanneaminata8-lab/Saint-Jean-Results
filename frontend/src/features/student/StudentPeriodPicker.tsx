import React, { useState } from "react";
import { Body, Chips, Info, Section } from "../../ui/ui";
import { useLang, tr } from "../../core/i18n/i18n";
import { useAcademic } from "../../core/academic/AcademicContext";
import { useMe } from "../../core/auth/AuthContext";
import { studentAcademicPeriods, levelLabel } from "../../domain/curriculum";
import type { StudentAcademicPeriod } from "../../domain/curriculum";

// The student's chosen period; until they choose, the current semester (if it is one of theirs).
export function useStudentPeriod() {
  const me = useMe();
  const { data } = useAcademic();
  const [chosen, setChosen] = useState<StudentAcademicPeriod | null | undefined>(undefined);
  const current =
    studentAcademicPeriods(data, me.student?.programId, me.student?.batchId).find((period) => period.semesterId === data?.current.semesterId) ?? null;
  return [chosen === undefined ? current : chosen, setChosen] as const;
}

export function StudentPeriodPicker({
  value,
  onChange,
}: {
  value: StudentAcademicPeriod | null;
  onChange: (period: StudentAcademicPeriod | null) => void;
}) {
  useLang();
  const me = useMe();
  const { data } = useAcademic();
  const periods = studentAcademicPeriods(data, me.student?.programId, me.student?.batchId);
  const levels = [...new Set(periods.map((period) => period.level))];
  const [chosenLevel, setChosenLevel] = useState<number | null>(null);
  const selectedLevel = value?.level ?? chosenLevel;
  const semesters = periods.filter((period) => period.level === selectedLevel);

  if (!data) return <Info title={tr("Academic calendar loading", "Chargement du calendrier académique")} text={tr("Your level and semester choices will appear shortly.", "Vos choix de niveau et de semestre s'afficheront dans un instant.")} />;
  if (!periods.length)
    return <Info title={tr("No study periods available", "Aucune période d'études disponible")} text={tr("Your admission batch or academic calendar has not been configured.", "Votre promotion ou le calendrier académique n'a pas été configuré.")} />;

  return (
    <>
      <Section>{tr("Select your level", "Sélectionnez votre niveau")}</Section>
      <Chips
        items={levels.map(String)}
        labels={Object.fromEntries(levels.map((level) => [String(level), levelLabel(level)]))}
        value={selectedLevel === null ? "" : String(selectedLevel)}
        onChange={(level) => {
          setChosenLevel(Number(level));
          onChange(null);
        }}
      />
      {selectedLevel !== null && (
        <>
          <Section>{`${levelLabel(selectedLevel)} · ${tr("Select a semester", "Sélectionnez un semestre")}`}</Section>
          {semesters.length ? (
            <Chips
              items={semesters.map((period) => period.semesterId)}
              labels={Object.fromEntries(semesters.map((period) => [period.semesterId, period.label]))}
              value={value?.semesterId ?? ""}
              onChange={(semesterId) => onChange(semesters.find((period) => period.semesterId === semesterId) ?? null)}
            />
          ) : (
            <Body small>{tr("No semesters are configured for this level yet.", "Aucun semestre n'est encore configuré pour ce niveau.")}</Body>
          )}
        </>
      )}
    </>
  );
}
