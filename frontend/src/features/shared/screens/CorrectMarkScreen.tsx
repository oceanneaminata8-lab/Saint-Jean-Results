// FR14 Correct a mark. Results Officer: directly. Teacher: only with an
// Administrator authorisation for this mark (FR17); otherwise request one.
import React, { useEffect, useState } from "react";
import { Screen } from "../../../ui/Screen";
import { Button, Field, Hero, Info, Pair } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { marks as marksApi } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { needsAuthorisation, markLabel, STAGE_LABEL, validScore } from "../../../domain/marks";
import { tr, useLang } from "../../../core/i18n/i18n";
import type { ScreenProps } from "../../../app/navigation/types";

export function CorrectMarkScreen({ navigation, route }: ScreenProps<"CorrectMark">) {
  useLang();
  const { courseId, assessmentId, markId } = route.params;
  const me = useMe();
  const sheet = useQuery(() => marksApi.sheet(courseId, assessmentId), [courseId, assessmentId]);
  const row = sheet.data?.rows.find((r) => r.mark?.id === markId);
  const mark = row?.mark;
  const max = sheet.data?.course.maxScore ?? 20;
  const [score, setScore] = useState("");
  const [reason, setReason] = useState("");
  useEffect(() => {
    setScore(mark?.score == null ? "" : String(mark.score));
  }, [mark?.id, mark?.version]);
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const mustRequest = mark ? needsAuthorisation(mark, me.user.role, row!.authorised) : false;

  return (
    <Screen loading={sheet.loading && !sheet.data} error={sheet.error} onRefresh={sheet.reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {mark && row ? (
        <>
          <Hero
            label={row.student.name}
            detail={`${row.student.matricule} · ${sheet.data!.course.title}`}
            value={`${sheet.data!.assessment.label}`}
            extra={STAGE_LABEL[mark.status]}
          />
          <Pair label={tr("Current saved score", "Note enregistrée actuelle")} value={markLabel(mark, max)} />
          {!mustRequest && <Field label={tr(`Corrected score · out of ${max}`, `Note corrigée · sur ${max}`)} value={score} onChange={setScore} numeric />}
          <Field label={mustRequest ? tr("Justification for the administrator", "Justification pour l'administrateur") : tr("Reason for correction", "Motif de la correction")} value={reason} onChange={setReason} multiline />
          <Info
            title={tr("A traceable correction", "Une correction traçable")}
            text={tr("The previous score, your reason, identity and date are preserved in the audit trail. Changed results require approval and publication again.", "L'ancienne note, votre motif, votre identité et la date sont conservés dans le journal d'audit. Les résultats modifiés doivent être approuvés et publiés à nouveau.")}
          />
          {mustRequest ? (
            <Button
              label={tr("Request correction authorisation", "Demander l'autorisation de correction")}
              icon="shield-checkmark-outline"
              disabled={busy || !reason.trim()}
              onPress={() =>
                run(() => marksApi.requestModification(mark.id, reason), tr("Correction request sent to the administrator.", "Demande de correction envoyée à l'administrateur."), () => setReason(""))
              }
            />
          ) : (
            <Button
              label={tr("Save correction", "Enregistrer la correction")}
              icon="save-outline"
              disabled={busy || !reason.trim()}
              onPress={() =>
                run(async () => {
                  await marksApi.correct(mark.id, validScore(score, max), reason, mark.version);
                  navigation.goBack();
                }, tr("Correction saved.", "Correction enregistrée."))
              }
            />
          )}
          <Button secondary label={tr("Cancel", "Annuler")} onPress={() => navigation.goBack()} />
        </>
      ) : (
        <Info title={tr("Mark not found", "Note introuvable")} text={tr("The mark may have changed. Go back and open it again.", "La note a peut-être changé. Revenez en arrière et ouvrez-la à nouveau.")} />
      )}
    </Screen>
  );
}
