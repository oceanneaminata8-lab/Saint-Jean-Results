// Levels and batches an administrator is limited to, inside the chosen programmes. Nothing selected = everything.
import React from "react";
import { Body, Chips } from "../../ui/ui";
import { useAcademic } from "../../core/academic/AcademicContext";
import { tr } from "../../core/i18n/i18n";

export type AdminLimits = { levels: number[]; batchIds: string[] };
export const NO_LIMITS: AdminLimits = { levels: [], batchIds: [] };

const toggle = <V,>(list: V[], value: V) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

export function AdminScopePicker({ programIds, value, onChange }: { programIds: string[]; value: AdminLimits; onChange: (value: AdminLimits) => void }) {
  const { data } = useAcademic();
  const batches = (data?.batches ?? []).filter((b) => programIds.includes(b.programId));
  const years = Math.max(0, ...(data?.programs ?? []).filter((p) => programIds.includes(p.id)).map((p) => p.durationYears));
  if (!years) return null;
  const levels = Array.from({ length: years }, (_, i) => String(i + 1));
  return (
    <>
      <Body small>{tr("Levels (none selected = every level)", "Niveaux (aucun sélectionné = tous les niveaux)")}</Body>
      <Chips
        items={levels}
        labels={Object.fromEntries(levels.map((l) => [l, tr(`Level ${l}`, `Niveau ${l}`)]))}
        selected={value.levels.map(String)}
        onChange={(l) => onChange({ ...value, levels: toggle(value.levels, Number(l)) })}
      />
      {batches.length > 0 && (
        <>
          <Body small>{tr("Batches (none selected = every batch)", "Promotions (aucune sélectionnée = toutes les promotions)")}</Body>
          <Chips
            items={batches.map((b) => b.id)}
            labels={Object.fromEntries(batches.map((b) => [b.id, b.label]))}
            selected={value.batchIds}
            onChange={(id) => onChange({ ...value, batchIds: toggle(value.batchIds, id) })}
          />
        </>
      )}
    </>
  );
}
