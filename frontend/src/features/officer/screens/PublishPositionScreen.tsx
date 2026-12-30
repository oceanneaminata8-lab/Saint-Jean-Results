// FR13 Final batch position: competition ranking of the complete batch, then
// publication of each student's private position.
import React, { useState } from "react";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Heading, Hero, Info, Pair, Tag } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { results } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { BatchPicker } from "../BatchPicker";
import { tr, useLang } from "../../../core/i18n/i18n";

export function PublishPositionScreen() {
  useLang();
  const { semester, periodLabel, data: academicData } = useAcademic();
  const [batchId, setBatchId] = useState("");
  const { data, loading, error, reload } = useQuery(
    async () => (semester && batchId ? results.list(semester.id, batchId) : []),
    [semester?.id, batchId],
  );
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const finals = data ?? [];
  const ranked = finals.filter((f) => f.position != null && f.rankingStatus !== "NONE" && f.rankingStatus !== "DRAFT");
  const batch = academicData?.batches.find((b) => b.id === batchId);
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label={batch?.label ?? tr("Selected batch", "Promotion sélectionnée")}
        detail={periodLabel}
        value={tr(`${finals.length} students`, `${finals.length} étudiants`)}
        extra={tr(`${finals.filter((f) => f.status === "PUBLISHED").length} published final results`, `${finals.filter((f) => f.status === "PUBLISHED").length} résultat(s) final(aux) publié(s)`)}
      />
      <PeriodPicker />
      <BatchPicker value={batchId} onChange={setBatchId} />
      <Card>
        <Heading icon="ribbon-outline">{tr("Ranking configuration", "Configuration du classement")}</Heading>
        <Pair label={tr("Population", "Population")} value={tr("Complete active batch", "Promotion active complète")} />
        <Pair label={tr("Sort order", "Ordre de tri")} value={tr("Final average ↓", "Moyenne finale ↓")} />
        <Pair label={tr("Tie handling", "Gestion des ex æquo")} value={tr("Shared positions (1, 1, 3)", "Rangs partagés (1, 1, 3)")} />
      </Card>
      <Card>
        <Heading icon="person-outline">{tr("Private position preview", "Aperçu des rangs privés")}</Heading>
        {ranked.length ? (
          <>
            <Tag value={ranked[0].rankingStatus} />
            {[...ranked]
              .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
              .map((f) => (
                <Pair key={f.id} label={`${f.student.name} · ${f.finalAverage.toFixed(2)}`} value={`${f.position} / ${f.total}`} />
              ))}
          </>
        ) : (
          <Body>{tr("Calculate positions after the entire batch’s final results are published.", "Calculez les rangs une fois les résultats finaux de toute la promotion publiés.")}</Body>
        )}
      </Card>
      <Info yellow title={tr("Publish only individual positions", "Publier uniquement les rangs individuels")} text={tr("Each student sees only their own official position. The batch list is visible to the results officer only.", "Chaque étudiant ne voit que son propre rang officiel. La liste de la promotion n'est visible que par le responsable des résultats.")} />
      <Button
        secondary
        label={tr("Calculate batch positions", "Calculer les rangs de la promotion")}
        icon="calculator-outline"
        disabled={busy || !semester || !batchId}
        onPress={() => run(() => results.computeRanking(semester!.id, batchId), tr("Private batch positions calculated.", "Rangs privés de la promotion calculés."), reload)}
      />
      <Button
        label={tr("Publish positions", "Publier les rangs")}
        icon="shield-checkmark-outline"
        disabled={busy || !ranked.length || ranked.every((r) => r.rankingStatus === "PUBLISHED")}
        onPress={() => run(() => results.publishRanking(semester!.id, batchId), tr("Private batch positions published.", "Rangs privés de la promotion publiés."), reload)}
      />
    </Screen>
  );
}
