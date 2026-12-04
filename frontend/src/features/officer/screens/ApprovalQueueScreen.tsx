// UC10 step 1: the officer opens the list of submitted marks, grouped by
// course assessment (GET /marks?status=SUBMITTED, Figure 6).
import React, { useState } from "react";
import { Pressable } from "react-native";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Chips, Heading, Hero, Info, Pair, ui } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { academic, enquiries, marks as marksApi } from "../../../core/api/endpoints";
import type { Stage } from "../../../domain/types";
import { useQuery } from "../../../core/hooks/useApi";
import { STAGE_LABEL } from "../../../domain/marks";
import type { ScreenProps } from "../../../app/navigation/types";

export function ApprovalQueueScreen({ navigation }: ScreenProps<"Tabs">) {
  const { semester, periodLabel } = useAcademic();
  const [status, setStatus] = useState<Stage>("SUBMITTED");
  const { data, loading, error, reload } = useQuery(async () => {
    if (!semester) return null;
    const [courses, list, open] = await Promise.all([
      academic.courses(semester.id),
      marksApi.list({ status, semesterId: semester.id }),
      enquiries.list(),
    ]);
    return { courses, list, open: open.filter((e) => e.status === "OPEN").length };
  }, [semester?.id, status]);
  const groups = new Map<string, { courseId: string; assessmentId: string; count: number }>();
  for (const m of data?.list ?? []) {
    const key = `${m.courseId}|${m.assessmentId}`;
    const g = groups.get(key) ?? { courseId: m.courseId, assessmentId: m.assessmentId, count: 0 };
    g.count++;
    groups.set(key, g);
  }
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload}>
      <PeriodPicker />
      <Hero label="Ready for your review" detail={periodLabel} value={`${groups.size} lists`} extra="Review → Validate → Publish" />
      <Chips items={["SUBMITTED", "VALIDATED", "PUBLISHED"] as Stage[]} labels={STAGE_LABEL} value={status} onChange={setStatus} />
      {[...groups.values()].map((g) => {
        const course = data?.courses.find((c) => c.id === g.courseId);
        const assessment = course?.assessments.find((a) => a.id === g.assessmentId);
        return (
          <Pressable
            key={`${g.courseId}|${g.assessmentId}`}
            onPress={() => navigation.navigate("ReviewSubmission", { courseId: g.courseId, assessmentId: g.assessmentId })}
              style={({ pressed }) => pressed && ui.pressFeedback}
          >
            <Card>
              <Heading icon="book-outline">{course?.title ?? g.courseId}</Heading>
              <Body small>
                {course?.code} · {assessment?.label}
              </Body>
              <Pair label={STAGE_LABEL[status]} value={`${g.count} marks ›`} />
            </Card>
          </Pressable>
        );
      })}
      {!groups.size && !loading && (
        <Info title="No lists in this category" text="New assessment lists appear here when teachers submit their marks." />
      )}
      <Button
        secondary
        label={`Student mark enquiries · ${data?.open ?? 0} open`}
        icon="chatbubble-ellipses-outline"
        onPress={() => navigation.navigate("StudentEnquiries")}
      />
      <Button secondary label="Students’ academic status" icon="people-outline" onPress={() => navigation.navigate("StudentStatusAdmin")} />
    </Screen>
  );
}
