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

export function PublishPositionScreen() {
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
        label={batch?.label ?? "Selected batch"}
        detail={periodLabel}
        value={`${finals.length} students`}
        extra={`${finals.filter((f) => f.status === "PUBLISHED").length} published final results`}
      />
      <PeriodPicker />
      <BatchPicker value={batchId} onChange={setBatchId} />
      <Card>
        <Heading icon="ribbon-outline">Ranking configuration</Heading>
        <Pair label="Population" value="Complete active batch" />
        <Pair label="Sort order" value="Final average ↓" />
        <Pair label="Tie handling" value="Shared positions (1, 1, 3)" />
      </Card>
      <Card>
        <Heading icon="person-outline">Private position preview</Heading>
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
          <Body>Calculate positions after the entire batch’s final results are published.</Body>
        )}
      </Card>
      <Info yellow title="Publish only individual positions" text="Each student sees only their own official position. The batch list is visible to the results officer only." />
      <Button
        secondary
        label="Calculate batch positions"
        icon="calculator-outline"
        disabled={busy || !semester || !batchId}
        onPress={() => run(() => results.computeRanking(semester!.id, batchId), "Private batch positions calculated.", reload)}
      />
      <Button
        label="Publish positions"
        icon="shield-checkmark-outline"
        disabled={busy || !ranked.length || ranked.every((r) => r.rankingStatus === "PUBLISHED")}
        onPress={() => run(() => results.publishRanking(semester!.id, batchId), "Private batch positions published.", reload)}
      />
    </Screen>
  );
}
