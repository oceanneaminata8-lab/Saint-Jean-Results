// UC10 step 2: review a submitted list, validate it or return it with a reason.
import React, { useLayoutEffect, useState } from "react";
import { Pressable } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Field, Heading, Info, Pair, Tag, ui } from "../../../ui/ui";
import { marks as marksApi } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import type { ScreenProps } from "../../../app/navigation/types";

export function ReviewSubmissionScreen({ navigation, route }: ScreenProps<"ReviewSubmission">) {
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
  const inRange = rows.every((r) => r.mark?.score != null && r.mark.score >= 0 && r.mark.score <= max);
  return (
    <Screen loading={sheet.loading && !sheet.data} error={sheet.error} onRefresh={sheet.reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Card>
        <Heading icon="book-outline">{sheet.data?.course.title}</Heading>
        <Pair label="Coverage" value={`${rows.filter((r) => r.mark?.score != null).length} / ${rows.length} students`} />
        <Pair label="Range check" value={inRange ? `All scores within 0 to ${max}` : "Review required"} />
        <Pair label="Submitted · Validated · Published" value={`${submitted.length} · ${ids("VALIDATED").length} · ${ids("PUBLISHED").length}`} />
      </Card>
      <Card>
        <Heading icon="clipboard-outline">Mark preview</Heading>
        {rows.map((r) => (
          <Pressable
            key={r.student.id}
            disabled={!r.mark}
            onPress={() => r.mark && navigation.navigate("CorrectMark", { courseId, assessmentId, markId: r.mark.id })}
            style={({ pressed }) => pressed && ui.pressFeedback}
          >
            <Pair label={`${r.student.name} · ${r.student.matricule}`} value={r.mark?.score != null ? `${r.mark.score} / ${max} ✎` : "Not entered"} />
            {r.mark && <Tag value={r.mark.status} />}
          </Pressable>
        ))}
      </Card>
      <Info yellow title="Review before validating" text="Confirm student identities, coverage and marks before approving this list." />
      <Button
        label={`Validate ${submitted.length} marks`}
        icon="shield-checkmark-outline"
        disabled={busy || !submitted.length}
        onPress={() =>
          run(() => marksApi.validate(submitted), "Marks validated.", () => navigation.navigate("PublishResults", { courseId, assessmentId }))
        }
      />
      <Button
        secondary
        label="Continue to publication"
        disabled={busy || !ids("VALIDATED").length}
        onPress={() => navigation.navigate("PublishResults", { courseId, assessmentId })}
      />
      <Button secondary label="Return for correction with reason" icon="return-down-back-outline" disabled={!submitted.length} onPress={() => setReturnOpen(!returnOpen)} />
      {returnOpen && (
        <>
          <Field label="Reason for returning this list" value={reason} onChange={setReason} multiline />
          <Body small>The teacher receives a one-use authorisation for each returned mark.</Body>
          <Button
            label="Return submitted marks"
            disabled={busy || !submitted.length || !reason.trim()}
            onPress={() => run(() => marksApi.returnToTeacher(submitted, reason), "Marks returned to the teacher.", () => navigation.goBack())}
          />
        </>
      )}
    </Screen>
  );
}
