// FR11 Final mark management: configurable weights (total 100 %), calculation
// over the complete batch, then validation and publication.
import React, { useEffect, useState } from "react";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Field, Heading, Info, Pair, Tag } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { academic, results } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { weightsTotal } from "../../../domain/marks";
import { BatchPicker } from "../BatchPicker";

export function FinalMarksScreen() {
  const { semester } = useAcademic();
  const [batchId, setBatchId] = useState("");
  const { data, loading, error, reload } = useQuery(async () => {
    if (!semester || !batchId) return null;
    const [courses, finals] = await Promise.all([academic.courses(semester.id), results.list(semester.id, batchId)]);
    return { courses, finals };
  }, [semester?.id, batchId]);
  const labels = data?.courses[0]?.assessments.map((a) => a.label) ?? [];
  const [weights, setWeights] = useState<Record<string, string>>({});
  useEffect(() => {
    const first = data?.courses[0];
    if (first) setWeights(Object.fromEntries(first.assessments.map((a) => [a.label, String(a.weight)])));
  }, [data?.courses]);
  const { busy, notice, setNotice, run } = useAction();
  const finals = data?.finals ?? [];
  const state = !finals.length
    ? "NONE"
    : finals.every((f) => f.status === "PUBLISHED")
      ? "PUBLISHED"
      : finals.every((f) => f.status !== "DRAFT")
        ? "VALIDATED"
        : "DRAFT";
  const total = weightsTotal(weights);
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} onDismissNotice={() => setNotice("")}>
      <PeriodPicker />
      <BatchPicker value={batchId} onChange={setBatchId} />
      <Card>
        <Heading icon="options-outline">Assessment weights</Heading>
        <Body small>Configurable institutional formula, applied to every course of the semester.</Body>
        {labels.map((label) => (
          <Field key={label} label={`${label} weight (%)`} value={weights[label] ?? ""} onChange={(v) => setWeights({ ...weights, [label]: v })} numeric />
        ))}
        <Pair label="Total weight" value={`${total}%`} />
      </Card>
      <Card>
        <Heading icon="calculator-outline">Calculation preview</Heading>
        {finals.length ? (
          <>
            <Tag value={state} />
            {finals.map((f) => (
              <Pair key={f.id} label={`${f.student.name} · ${f.student.matricule}`} value={`${f.finalAverage.toFixed(2)} / 20`} />
            ))}
          </>
        ) : (
          <Body>Calculate final marks to see the semester averages of the batch.</Body>
        )}
      </Card>
      <Info
        yellow
        title="Readiness is checked before calculation"
        text="Every assessment with a weight above 0% must be published for every active student of the batch. Weights must total 100%."
      />
      <Button
        label="Calculate final marks"
        icon="calculator-outline"
        disabled={busy || !semester || !batchId || Math.abs(total - 100) > 0.001}
        onPress={() =>
          run(
            () => results.compute(semester!.id, batchId, Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, Number(v) || 0]))),
            "Final marks calculated. Review them before publication.",
            reload,
          )
        }
      />
      {state === "DRAFT" && (
        <Button label="Validate final results" icon="shield-checkmark-outline" disabled={busy} onPress={() => run(() => results.validate(semester!.id, batchId), "Final results validated.", reload)} />
      )}
      {state === "VALIDATED" && (
        <Button label="Publish final results" icon="checkmark-circle-outline" disabled={busy} onPress={() => run(() => results.publish(semester!.id, batchId), "Final results published.", reload)} />
      )}
    </Screen>
  );
}
