// FR11 Final mark management: calculate with approved course weights, then
// validate and publish results for the selected batch.
import React, { useState } from "react";
import { View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Heading, Hero, Info, Pair, Tag } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { academic, results } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { BatchPicker } from "../BatchPicker";

export function FinalMarksScreen() {
  const { semester, periodLabel, data: academicData } = useAcademic();
  const [batchId, setBatchId] = useState("");
  const { data, loading, error, reload } = useQuery(async () => {
    if (!semester || !batchId) return null;
    const [courses, finals] = await Promise.all([academic.courses(semester.id, batchId), results.list(semester.id, batchId)]);
    return { courses, finals };
  }, [semester?.id, batchId]);
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const finals = data?.finals ?? [];
  const incompletePlans = (data?.courses ?? []).filter((course) => {
    const total = course.assessments.reduce((sum, assessment) => sum + assessment.weight, 0);
    return Math.abs(total - 100) > 0.001 || course.assessments.some((assessment) => !assessment.method || !assessment.procedure);
  });
  const state = !finals.length
    ? "NONE"
    : finals.every((f) => f.status === "PUBLISHED")
      ? "PUBLISHED"
      : finals.every((f) => f.status !== "DRAFT")
        ? "VALIDATED"
        : "DRAFT";
  const batch = academicData?.batches.find((item) => item.id === batchId);
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
        <Hero
          label="Final marks"
          detail={`${batch?.label ?? "Select a batch"} · ${periodLabel}`}
          value={`${finals.length} students`}
          extra={`${incompletePlans.length} course plans need approval`}
        />
        <PeriodPicker />
        <BatchPicker value={batchId} onChange={setBatchId} />
      <Card>
        <Heading icon="options-outline">Course assessment plans</Heading>
        <Body small>Calculation requires an administrator-approved plan for every course.</Body>
        {(data?.courses ?? []).map((course) => (
          <View key={course.id} style={{ gap: 4, paddingTop: 8 }}>
            <Body>{`${course.code} · ${course.title}`}</Body>
            {course.assessments.map((assessment) => (
              <Pair
                key={assessment.id}
                label={`${assessment.label} · ${assessment.weight}%`}
                value={assessment.method ?? "Awaiting approved plan"}
              />
            ))}
          </View>
        ))}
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
        text="Every assessment must have an approved method and procedure; assessments weighted above 0% must be published for every active student. Weights must total 100%."
      />
      {incompletePlans.length > 0 && (
        <Info
          yellow
          title="Assessment plan approval required"
          text={`Complete teacher proposals and administrator approvals before calculation: ${incompletePlans.map((course) => course.code).join(", ")}.`}
        />
      )}
      <Button
        label="Calculate final marks"
        icon="calculator-outline"
        disabled={busy || !semester || !batchId || incompletePlans.length > 0}
        onPress={() =>
          run(
            () => results.compute(semester!.id, batchId),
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
