// FR6: teachers see only the courses assigned to them.
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Field, Heading, Hero, Info, Pair } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { academic } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { weightsTotal } from "../../../domain/marks";
import type { Assessment, Course } from "../../../domain/types";
import { tr, useLang } from "../../../core/i18n/i18n";
import type { ScreenProps } from "../../../app/navigation/types";

type ProposalFields = { method: string; procedure: string; weight: string };

export function AssignedCoursesScreen({ navigation }: ScreenProps<"Tabs">) {
  useLang();
  const me = useMe();
  const { semester, periodLabel } = useAcademic();
  const { data, loading, error, reload } = useQuery(() => academic.courses(semester?.id), [semester?.id]);
  const courses = data ?? [];
  const [proposalCourseId, setProposalCourseId] = useState("");
  const [proposalFields, setProposalFields] = useState<Record<string, ProposalFields>>({});
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const proposalCourse = courses.find((course) => course.id === proposalCourseId);

  useEffect(() => {
    if (!proposalCourse) return;
    setProposalFields(
      Object.fromEntries(
        proposalCourse.assessments.map((assessment) => [
          assessment.id,
          {
            method: assessment.proposal?.method ?? assessment.method ?? "",
            procedure: assessment.proposal?.procedure ?? assessment.procedure ?? "",
            weight: String(assessment.proposal?.weight ?? assessment.weight),
          },
        ]),
      ),
    );
  }, [proposalCourseId, data]);

  const updateField = (assessment: Assessment, key: keyof ProposalFields, value: string) => {
    setProposalFields((current) => ({
      ...current,
      [assessment.id]: { ...current[assessment.id], [key]: value },
    }));
  };

  const weightTotal = weightsTotal(Object.fromEntries((proposalCourse?.assessments ?? []).map((assessment) => [assessment.id, proposalFields[assessment.id]?.weight ?? ""])));
  const proposalComplete = !!proposalCourse && proposalCourse.assessments.every((assessment) => {
    const proposal = proposalFields[assessment.id];
    return !!proposal?.method.trim() && !!proposal?.procedure.trim() && Number.isFinite(Number(proposal?.weight));
  });
  const hasPendingProposal = (course: Course) => course.assessments.some((assessment) => assessment.proposal?.status === "PENDING");

  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero label={tr(`Welcome, ${me.user.name}`, `Bienvenue, ${me.user.name}`)} detail={`${tr("Teacher / Marker", "Enseignant / Correcteur")} · ${periodLabel}`} value={tr(`${courses.length} courses`, `${courses.length} cours`)} extra={tr("Only your assigned courses are available.", "Seuls les cours qui vous sont attribués sont disponibles.")} />
      <PeriodPicker />
      {courses.map((c) => (
        <Card key={c.id}>
          <Heading icon="book-outline">{c.title}</Heading>
          <Body small>
            {c.code} · {tr("coef.", "coef.")} {c.coefficient} · {c.teachingUnit.code} · L{c.level} · S{c.curriculumSemester} · {tr("marks out of", "notes sur")} {c.maxScore}
          </Body>
          <Body small>{c.assessments.map((a) => `${a.label} (${a.weight}%)`).join(" · ")}</Body>
          {c.assessments.some((assessment) => assessment.method) && (
            <Body small>{c.assessments.filter((assessment) => assessment.method).map((assessment) => `${assessment.label}: ${assessment.method}`).join(" · ")}</Body>
          )}
          <Button label={tr("Enter or review marks", "Saisir ou examiner les notes")} icon="create-outline" onPress={() => navigation.navigate("EnterMarks", { courseId: c.id })} />
          {c.assessments.some((assessment) => assessment.proposal) && (
            <Info
              title={hasPendingProposal(c) ? tr("Evaluation plan awaiting approval", "Plan d'évaluation en attente d'approbation") : tr("Evaluation plan reviewed", "Plan d'évaluation examiné")}
              text={
                c.assessments.find((assessment) => assessment.proposal?.status === "CHANGES_REQUESTED")?.proposal?.reviewReason ??
                tr("The approved method and weights remain in use until an administrator approves a new proposal.", "La méthode et les pondérations approuvées restent en vigueur jusqu'à ce qu'un administrateur approuve une nouvelle proposition.")
              }
            />
          )}
          <Button
            secondary
            label={proposalCourseId === c.id ? tr("Close evaluation plan", "Fermer le plan d'évaluation") : tr("Propose evaluation plan", "Proposer un plan d'évaluation")}
            icon="clipboard-outline"
            onPress={() => setProposalCourseId(proposalCourseId === c.id ? "" : c.id)}
          />
          {proposalCourseId === c.id && (
            <View style={{ gap: 12, marginTop: 8 }}>
              <Body small>{tr("Propose a method, procedure and weight for every assessment. The administrator must approve the plan before it becomes active.", "Proposez une méthode, une procédure et une pondération pour chaque évaluation. L'administrateur doit approuver le plan avant qu'il ne devienne actif.")}</Body>
              {c.assessments.map((assessment) => (
                <View key={assessment.id} style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderColor: "rgba(70,115,190,0.18)" }}>
                  <Heading icon="document-text-outline">{assessment.label}</Heading>
                  <Field
                    label={tr("Evaluation method", "Méthode d'évaluation")}
                    value={proposalFields[assessment.id]?.method ?? ""}
                    onChange={(value) => updateField(assessment, "method", value)}
                    placeholder={tr("For example: individual written test", "Par exemple : épreuve écrite individuelle")}
                  />
                  <Field
                    label={tr("Procedure and criteria", "Procédure et critères")}
                    value={proposalFields[assessment.id]?.procedure ?? ""}
                    onChange={(value) => updateField(assessment, "procedure", value)}
                    multiline
                    placeholder={tr("Explain how students are evaluated and how the mark is determined.", "Expliquez comment les étudiants sont évalués et comment la note est déterminée.")}
                  />
                  <Field
                    label={tr("Proposed weight (%)", "Pondération proposée (%)")}
                    value={proposalFields[assessment.id]?.weight ?? ""}
                    onChange={(value) => updateField(assessment, "weight", value)}
                    numeric
                  />
                  {assessment.proposal?.reviewReason && <Pair label={tr("Administrator feedback", "Observations de l'administrateur")} value={assessment.proposal.reviewReason} />}
                </View>
              ))}
              <Pair label={tr("Proposed total", "Total proposé")} value={`${weightTotal}%`} />
              <Button
                label={tr("Send plan for administrator approval", "Envoyer le plan pour approbation par l'administrateur")}
                icon="send-outline"
                disabled={busy || hasPendingProposal(c) || !proposalComplete || Math.abs(weightTotal - 100) > 0.001}
                onPress={() =>
                  run(
                    () =>
                      academic.proposeAssessmentPlan(
                        c.id,
                        c.assessments.map((assessment) => ({
                          assessmentId: assessment.id,
                          method: proposalFields[assessment.id].method.trim(),
                          procedure: proposalFields[assessment.id].procedure.trim(),
                          weight: Number(proposalFields[assessment.id].weight),
                        })),
                      ),
                    tr("Evaluation plan sent to the administrator for approval.", "Plan d'évaluation envoyé à l'administrateur pour approbation."),
                    () => { setProposalCourseId(""); return reload(); },
                  )
                }
              />
            </View>
          )}
        </Card>
      ))}
      {!courses.length && !loading && <Info title={tr("No courses assigned", "Aucun cours attribué")} text={tr("Choose another semester or contact the academic office.", "Choisissez un autre semestre ou contactez le service de la scolarité.")} />}
      <Info title={tr("Evaluation plans", "Plans d'évaluation")} text={tr("Teachers submit assessment methods, procedures and weights for administrator approval. Level 3 uses Medians and Normal Session.", "Les enseignants soumettent les méthodes, procédures et pondérations d'évaluation à l'approbation de l'administrateur. Le niveau 3 utilise les médianes et la session normale.")} />
    </Screen>
  );
}
