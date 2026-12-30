// Administrator: the transcripts of one student (published semesters) and the discipline penalty each one prints.
import React, { useState } from "react";
import { View } from "react-native";
import { Body, Button, Field, Heading, Link, Pair } from "../../ui/ui";
import { DocLangPicker, useDocLang } from "../../ui/DocLangPicker";
import { students as studentsApi } from "../../core/api/endpoints";
import { useAction, useQuery } from "../../core/hooks/useApi";
import type { StudentRecord } from "../../domain/types";
import { tr } from "../../core/i18n/i18n";

export function StudentTranscripts({ student, onSaved }: { student: StudentRecord; onSaved: () => unknown }) {
  const { data, loading, error } = useQuery(() => studentsApi.transcripts(student.id), [student.id]);
  const { busy, notice, run } = useAction();
  const [docLang, setDocLang] = useDocLang();
  const [open, setOpen] = useState("");
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const value = Number(points.trim().replace(",", "."));
  const valid = !!points.trim() && value >= 0 && value <= 20 && (value === 0 || !!reason.trim());
  const penaltyOf = (semesterId: string) => student.penalties?.find((p) => p.semesterId === semesterId);
  return (
    <View style={{ gap: 8 }}>
      <Heading icon="document-text-outline">{tr("Transcripts", "Relevés de notes")}</Heading>
      {!!(error || notice) && <Body small>{error || notice}</Body>}
      {loading && !data && <Body small>{tr("Loading…", "Chargement…")}</Body>}
      {data?.length === 0 && <Body small>{tr("No semester has published final results yet.", "Aucun semestre n'a encore de résultats finaux publiés.")}</Body>}
      {!!data?.length && <DocLangPicker value={docLang} onChange={setDocLang} />}
      {data?.map((row) => (
        <View key={row.semesterId} style={{ gap: 6 }}>
          <Pair label={`${row.yearLabel} · ${tr("Semester", "Semestre")} ${row.semesterNumber}`} value={`${row.finalAverage.toFixed(2)} / 20 · ${row.creditsEarned}/${row.creditsTotal}`} />
          <Pair label={tr("Discipline penalty", "Pénalité de discipline")} value={(penaltyOf(row.semesterId)?.points ?? 0).toFixed(1)} />
          <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
            <Link onPress={() => run(() => studentsApi.downloadTranscript(student, row, docLang), tr("Transcript ready.", "Relevé de notes prêt."))}>
              {tr("Download transcript", "Télécharger le relevé")}
            </Link>
            <Link
              onPress={() => {
                const penalty = penaltyOf(row.semesterId);
                setOpen(open === row.semesterId ? "" : row.semesterId);
                setPoints(penalty ? String(penalty.points) : "");
                setReason(penalty?.reason ?? "");
              }}
            >
              {open === row.semesterId ? tr("Close", "Fermer") : tr("Edit penalty", "Modifier la pénalité")}
            </Link>
          </View>
          {open === row.semesterId && (
            <>
              <Field label={tr("Penalty points (0 removes the penalty)", "Points de pénalité (0 supprime la pénalité)")} value={points} onChange={setPoints} placeholder="0 – 20" />
              <Field label={tr("Reason (not printed)", "Motif (non imprimé)")} value={reason} onChange={setReason} multiline />
              <Body small>{tr("The points are printed on the transcript. They do not change the average.", "Les points sont imprimés sur le relevé. Ils ne modifient pas la moyenne.")}</Body>
              <Button
                label={tr("Save penalty", "Enregistrer la pénalité")}
                icon="save-outline"
                disabled={busy || !valid}
                onPress={() =>
                  run(() => studentsApi.update(student.id, { penalty: { semesterId: row.semesterId, points: value, reason: reason.trim() } }), tr("Penalty saved.", "Pénalité enregistrée."), () => {
                    setOpen("");
                    return onSaved();
                  })
                }
              />
            </>
          )}
        </View>
      ))}
    </View>
  );
}
