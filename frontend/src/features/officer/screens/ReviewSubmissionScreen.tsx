// UC10 step 2: review a submitted list, validate it or return it with a reason.
import React, { useLayoutEffect, useState } from "react";
import { Pressable } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Field, Heading, Info, Pair, Tag, ui } from "../../../ui/ui";
import { marks as marksApi } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { markLabel } from "../../../domain/marks";
import { tr, useLang } from "../../../core/i18n/i18n";
import type { ScreenProps } from "../../../app/navigation/types";

export function ReviewSubmissionScreen({ navigation, route }: ScreenProps<"ReviewSubmission">) {
  useLang();
  const { courseId, assessmentId } = route.params;
  const sheet = useQuery(() => marksApi.sheet(courseId, assessmentId), [courseId, assessmentId]);
  const [returnOpen, setReturnOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const rows = sheet.data?.rows ?? [];
  const max = sheet.data?.course.maxScore ?? 20;
  const ids = (status: string) => rows.filter((r) => r.mark?.status === status).map((r) => r.mark!.id);
  const submitted = ids("SUBMITTED");
  useLayoutEffect(() => {
    if (sheet.data) navigation.setOptions({ title: `${sheet.data.course.code} · ${sheet.data.assessment.label}` });
  }, [navigation, sheet.data]);
  const inRange = rows.every((r) => r.mark?.absent || (r.mark?.score != null && r.mark.score >= 0 && r.mark.score <= max));
  return (
    <Screen loading={sheet.loading && !sheet.data} error={sheet.error} onRefresh={sheet.reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Card>
        <Heading icon="book-outline">{sheet.data?.course.title}</Heading>
        <Pair label={tr("Coverage", "Couverture")} value={tr(`${rows.filter((r) => r.mark?.score != null || r.mark?.absent).length} / ${rows.length} students`, `${rows.filter((r) => r.mark?.score != null || r.mark?.absent).length} / ${rows.length} étudiants`)} />
        <Pair label={tr("Range check", "Contrôle des valeurs")} value={inRange ? tr(`All scores within 0 to ${max}`, `Toutes les notes sont comprises entre 0 et ${max}`) : tr("Review required", "Examen requis")} />
        <Pair label={tr("Submitted · Validated · Published", "Soumises · Validées · Publiées")} value={`${submitted.length} · ${ids("VALIDATED").length} · ${ids("PUBLISHED").length}`} />
      </Card>
      <Card>
        <Heading icon="clipboard-outline">{tr("Mark preview", "Aperçu des notes")}</Heading>
        {rows.map((r) => (
          <Pressable
            key={r.student.id}
            disabled={!r.mark}
            onPress={() => r.mark && navigation.navigate("CorrectMark", { courseId, assessmentId, markId: r.mark.id })}
            style={({ pressed }) => pressed && ui.pressFeedback}
          >
            <Pair label={`${r.student.name} · ${r.student.matricule}`} value={r.mark && (r.mark.score != null || r.mark.absent) ? `${markLabel(r.mark, max)} ✎` : tr("Not entered", "Non saisie")} />
            {r.mark && <Tag value={r.mark.status} />}
          </Pressable>
        ))}
      </Card>
      <Info yellow title={tr("Review before validating", "Examiner avant de valider")} text={tr("Confirm student identities, coverage and marks before approving this list.", "Vérifiez l'identité des étudiants, la couverture et les notes avant d'approuver cette liste.")} />
      <Button
        label={tr(`Validate ${submitted.length} marks`, `Valider ${submitted.length} note(s)`)}
        icon="shield-checkmark-outline"
        disabled={busy || !submitted.length}
        onPress={() =>
          run(() => marksApi.validate(submitted), tr("Marks validated.", "Notes validées."), () => navigation.navigate("PublishResults", { courseId, assessmentId }))
        }
      />
      <Button
        secondary
        label={tr("Continue to publication", "Passer à la publication")}
        disabled={busy || !ids("VALIDATED").length}
        onPress={() => navigation.navigate("PublishResults", { courseId, assessmentId })}
      />
      <Button secondary label={tr("Return for correction with reason", "Renvoyer pour correction avec un motif")} icon="return-down-back-outline" disabled={!submitted.length} onPress={() => setReturnOpen(!returnOpen)} />
      {returnOpen && (
        <>
          <Field label={tr("Reason for returning this list", "Motif du renvoi de cette liste")} value={reason} onChange={setReason} multiline />
          <Body small>{tr("The teacher receives a one-use authorisation for each returned mark.", "L'enseignant reçoit une autorisation à usage unique pour chaque note renvoyée.")}</Body>
          <Button
            label={tr("Return submitted marks", "Renvoyer les notes soumises")}
            disabled={busy || !submitted.length || !reason.trim()}
            onPress={() => run(() => marksApi.returnToTeacher(submitted, reason), tr("Marks returned to the teacher.", "Notes renvoyées à l'enseignant."), () => navigation.goBack())}
          />
        </>
      )}
    </Screen>
  );
}
