// UC10 step 3: publish validated marks (FR8 progressive publication).
import React from "react";
import { Screen } from "../../../ui/Screen";
import { Button, Card, Heading, Hero, Info, Pair } from "../../../ui/ui";
import { marks as marksApi } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { tr, useLang } from "../../../core/i18n/i18n";
import type { ScreenProps } from "../../../app/navigation/types";

export function PublishResultsScreen({ navigation, route }: ScreenProps<"PublishResults">) {
  useLang();
  const { courseId, assessmentId } = route.params;
  const sheet = useQuery(() => marksApi.sheet(courseId, assessmentId), [courseId, assessmentId]);
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const rows = sheet.data?.rows ?? [];
  const validated = rows.filter((r) => r.mark?.status === "VALIDATED").map((r) => r.mark!.id);
  const published = rows.filter((r) => r.mark?.status === "PUBLISHED").length;
  return (
    <Screen loading={sheet.loading && !sheet.data} error={sheet.error} onRefresh={sheet.reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label={validated.length ? tr("Ready to publish", "Prêt à publier") : tr("Publication status", "État de la publication")}
        detail={`${sheet.data?.course.title ?? ""} · ${sheet.data?.assessment.label ?? ""}`}
        value={tr(`${rows.length} marks`, `${rows.length} notes`)}
        extra={tr(`${validated.length} validated · ${published} published`, `${validated.length} validée(s) · ${published} publiée(s)`)}
      />
      <Card>
        <Heading icon="clipboard-outline">{tr("Publication checklist", "Liste de contrôle de la publication")}</Heading>
        <Pair label={tr("Enrolled students", "Étudiants inscrits")} value={String(rows.length)} />
        <Pair label={tr("Validated marks", "Notes validées")} value={String(validated.length)} />
        <Pair label={tr("Already published", "Déjà publiées")} value={String(published)} />
      </Card>
      <Info
        yellow
        title={tr("Each student sees only their mark", "Chaque étudiant ne voit que sa note")}
        text={tr("Publishing makes the validated results visible to their owners, creates private notifications and queues an email notice.", "La publication rend les résultats validés visibles à leurs titulaires, crée des notifications privées et met en file d'attente un avis par e-mail.")}
      />
      <Button
        label={tr("Confirm publication", "Confirmer la publication")}
        icon="checkmark-circle-outline"
        disabled={busy || !validated.length}
        onPress={() => run(() => marksApi.publish(validated), tr("Results published and students notified.", "Résultats publiés et étudiants notifiés."), sheet.reload)}
      />
      <Button secondary label={tr("Back to review", "Retour à l'examen")} icon="arrow-back" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
