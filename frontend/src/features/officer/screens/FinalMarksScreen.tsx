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
import { tr, useLang } from "../../../core/i18n/i18n";

export function FinalMarksScreen() {
  useLang();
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
          label={tr("Final marks", "Notes finales")}
          detail={`${batch?.label ?? tr("Select a batch", "Sélectionnez une promotion")} · ${periodLabel}`}
          value={tr(`${finals.length} students`, `${finals.length} étudiants`)}
          extra={tr(`${incompletePlans.length} course plans need approval`, `${incompletePlans.length} plan(s) de cours à approuver`)}
        />
        <PeriodPicker />
        <BatchPicker value={batchId} onChange={setBatchId} />
      <Card>
        <Heading icon="options-outline">{tr("Course assessment plans", "Plans d'évaluation des cours")}</Heading>
        <Body small>{tr("Calculation requires an administrator-approved plan for every course.", "Le calcul exige un plan approuvé par un administrateur pour chaque cours.")}</Body>
        {(data?.courses ?? []).map((course) => (
          <View key={course.id} style={{ gap: 4, paddingTop: 8 }}>
            <Body>{`${course.code} · ${course.title}`}</Body>
            {course.assessments.map((assessment) => (
              <Pair
                key={assessment.id}
                label={`${assessment.label} · ${assessment.weight}%`}
                value={assessment.method ?? tr("Awaiting approved plan", "En attente du plan approuvé")}
              />
            ))}
          </View>
        ))}
      </Card>
      <Card>
        <Heading icon="calculator-outline">{tr("Calculation preview", "Aperçu du calcul")}</Heading>
        {finals.length ? (
          <>
            <Tag value={state} />
            {finals.map((f) => (
              <Pair key={f.id} label={`${f.student.name} · ${f.student.matricule}`} value={`${f.finalAverage.toFixed(2)} / 20`} />
            ))}
          </>
        ) : (
          <Body>{tr("Calculate final marks to see the semester averages of the batch.", "Calculez les notes finales pour voir les moyennes du semestre de la promotion.")}</Body>
        )}
      </Card>
      <Info
        yellow
        title={tr("Readiness is checked before calculation", "L'état de préparation est vérifié avant le calcul")}
        text={tr("Every assessment must have an approved method and procedure; assessments weighted above 0% must be published for every active student. Weights must total 100%.", "Chaque évaluation doit avoir une méthode et une procédure approuvées ; les évaluations pondérées à plus de 0 % doivent être publiées pour chaque étudiant actif. Les pondérations doivent totaliser 100 %.")}
      />
      {incompletePlans.length > 0 && (
        <Info
          yellow
          title={tr("Assessment plan approval required", "Approbation du plan d'évaluation requise")}
          text={tr(`Complete teacher proposals and administrator approvals before calculation: ${incompletePlans.map((course) => course.code).join(", ")}.`, `Complétez les propositions des enseignants et les approbations des administrateurs avant le calcul : ${incompletePlans.map((course) => course.code).join(", ")}.`)}
        />
      )}
      <Button
        label={tr("Calculate final marks", "Calculer les notes finales")}
        icon="calculator-outline"
        disabled={busy || !semester || !batchId || incompletePlans.length > 0}
        onPress={() =>
          run(
            () => results.compute(semester!.id, batchId),
            tr("Final marks calculated. Review them before publication.", "Notes finales calculées. Examinez-les avant la publication."),
            reload,
          )
        }
      />
      {state === "DRAFT" && (
        <Button label={tr("Validate final results", "Valider les résultats finaux")} icon="shield-checkmark-outline" disabled={busy} onPress={() => run(() => results.validate(semester!.id, batchId), tr("Final results validated.", "Résultats finaux validés."), reload)} />
      )}
      {state === "VALIDATED" && (
        <Button label={tr("Publish final results", "Publier les résultats finaux")} icon="checkmark-circle-outline" disabled={busy} onPress={() => run(() => results.publish(semester!.id, batchId), tr("Final results published.", "Résultats finaux publiés."), reload)} />
      )}
      {state === "PUBLISHED" && finals.some((f) => f.teachingUnits.some((u) => !u.validated)) && (
        <Card tone="soft">
          <Heading icon="refresh-outline">{tr("Resit session", "Session de rattrapage")}</Heading>
          <Body small>{tr("Students resit the courses below 10/20 of the teaching units they did not validate. Teachers enter these marks in the course; once they are published, calculate, validate and publish the final marks again, then the positions.", "Les étudiants repassent les cours inférieurs à 10/20 des unités d'enseignement non capitalisées. Les enseignants saisissent ces notes dans le cours ; une fois publiées, recalculez, validez et publiez de nouveau les notes finales, puis les rangs.")}</Body>
          <Button
            secondary
            label={tr("Open the resit session", "Ouvrir la session de rattrapage")}
            icon="refresh-outline"
            disabled={busy}
            onPress={() =>
              run(async () => {
                const { students, courses } = await results.openResits(semester!.id, batchId);
                setNotice(tr(`Resit session open: ${students} students, ${courses} courses.`, `Session de rattrapage ouverte : ${students} étudiant(s), ${courses} cours.`), "success");
              }, "", reload)
            }
          />
        </Card>
      )}
    </Screen>
  );
}
