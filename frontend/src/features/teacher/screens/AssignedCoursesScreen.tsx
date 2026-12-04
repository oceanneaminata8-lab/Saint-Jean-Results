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
import type { ScreenProps } from "../../../app/navigation/types";

type ProposalFields = { method: string; procedure: string; weight: string };

export function AssignedCoursesScreen({ navigation }: ScreenProps<"Tabs">) {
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
      <Hero label={`Welcome, ${me.user.name}`} detail={`Teacher / Marker · ${periodLabel}`} value={`${courses.length} courses`} extra="Only your assigned courses are available." />
      <PeriodPicker />
      {courses.map((c) => (
        <Card key={c.id}>
          <Heading icon="book-outline">{c.title}</Heading>
          <Body small>
            {c.code} · coef. {c.coefficient} · {c.teachingUnit.code} · L{c.level} · S{c.curriculumSemester} · marks out of {c.maxScore}
          </Body>
          <Body small>{c.assessments.map((a) => `${a.label} (${a.weight}%)`).join(" · ")}</Body>
          {c.assessments.some((assessment) => assessment.method) && (
            <Body small>{c.assessments.filter((assessment) => assessment.method).map((assessment) => `${assessment.label}: ${assessment.method}`).join(" · ")}</Body>
          )}
          <Button label="Enter or review marks" icon="create-outline" onPress={() => navigation.navigate("EnterMarks", { courseId: c.id })} />
          {c.assessments.some((assessment) => assessment.proposal) && (
            <Info
              title={hasPendingProposal(c) ? "Evaluation plan awaiting approval" : "Evaluation plan reviewed"}
              text={
                c.assessments.find((assessment) => assessment.proposal?.status === "CHANGES_REQUESTED")?.proposal?.reviewReason ??
                "The approved method and weights remain in use until an administrator approves a new proposal."
              }
            />
          )}
          <Button
            secondary
            label={proposalCourseId === c.id ? "Close evaluation plan" : "Propose evaluation plan"}
            icon="clipboard-outline"
            onPress={() => setProposalCourseId(proposalCourseId === c.id ? "" : c.id)}
          />
          {proposalCourseId === c.id && (
            <View style={{ gap: 12, marginTop: 8 }}>
              <Body small>Propose a method, procedure and weight for every assessment. The administrator must approve the plan before it becomes active.</Body>
              {c.assessments.map((assessment) => (
                <View key={assessment.id} style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderColor: "rgba(70,115,190,0.18)" }}>
                  <Heading icon="document-text-outline">{assessment.label}</Heading>
                  <Field
                    label="Evaluation method"
                    value={proposalFields[assessment.id]?.method ?? ""}
                    onChange={(value) => updateField(assessment, "method", value)}
                    placeholder="For example: individual written test"
                  />
                  <Field
                    label="Procedure and criteria"
                    value={proposalFields[assessment.id]?.procedure ?? ""}
                    onChange={(value) => updateField(assessment, "procedure", value)}
                    multiline
                    placeholder="Explain how students are evaluated and how the mark is determined."
                  />
                  <Field
                    label="Proposed weight (%)"
                    value={proposalFields[assessment.id]?.weight ?? ""}
                    onChange={(value) => updateField(assessment, "weight", value)}
                    numeric
                  />
                  {assessment.proposal?.reviewReason && <Pair label="Administrator feedback" value={assessment.proposal.reviewReason} />}
                </View>
              ))}
              <Pair label="Proposed total" value={`${weightTotal}%`} />
              <Button
                label="Send plan for administrator approval"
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
                    "Evaluation plan sent to the administrator for approval.",
                    () => { setProposalCourseId(""); return reload(); },
                  )
                }
              />
            </View>
          )}
        </Card>
      ))}
      {!courses.length && !loading && <Info title="No courses assigned" text="Choose another semester or contact the academic office." />}
      <Info title="Evaluation plans" text="Teachers submit assessment methods, procedures and weights for administrator approval. Level 3 uses Medians and Normal Session." />
    </Screen>
  );
}
