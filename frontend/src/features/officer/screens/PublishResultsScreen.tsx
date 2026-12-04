// UC10 step 3: publish validated marks (FR8 progressive publication).
import React from "react";
import { Screen } from "../../../ui/Screen";
import { Button, Card, Heading, Hero, Info, Pair } from "../../../ui/ui";
import { marks as marksApi } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import type { ScreenProps } from "../../../app/navigation/types";

export function PublishResultsScreen({ navigation, route }: ScreenProps<"PublishResults">) {
  const { courseId, assessmentId } = route.params;
  const sheet = useQuery(() => marksApi.sheet(courseId, assessmentId), [courseId, assessmentId]);
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const rows = sheet.data?.rows ?? [];
  const validated = rows.filter((r) => r.mark?.status === "VALIDATED").map((r) => r.mark!.id);
  const published = rows.filter((r) => r.mark?.status === "PUBLISHED").length;
  return (
    <Screen loading={sheet.loading && !sheet.data} error={sheet.error} onRefresh={sheet.reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label={validated.length ? "Ready to publish" : "Publication status"}
        detail={`${sheet.data?.course.title ?? ""} · ${sheet.data?.assessment.label ?? ""}`}
        value={`${rows.length} marks`}
        extra={`${validated.length} validated · ${published} published`}
      />
      <Card>
        <Heading icon="clipboard-outline">Publication checklist</Heading>
        <Pair label="Enrolled students" value={String(rows.length)} />
        <Pair label="Validated marks" value={String(validated.length)} />
        <Pair label="Already published" value={String(published)} />
      </Card>
      <Info
        yellow
        title="Each student sees only their mark"
        text="Publishing makes the validated results visible to their owners, creates private notifications and queues an email notice."
      />
      <Button
        label="Confirm publication"
        icon="checkmark-circle-outline"
        disabled={busy || !validated.length}
        onPress={() => run(() => marksApi.publish(validated), "Results published and students notified.", sheet.reload)}
      />
      <Button secondary label="Back to review" icon="arrow-back" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
