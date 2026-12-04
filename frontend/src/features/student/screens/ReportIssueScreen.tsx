// A student reports a suspected error on one of their own published marks.
import React, { useState } from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Chips, Field, Info, Pair, Tag } from "../../../ui/ui";
import { enquiries, student } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import type { ScreenProps } from "../../../app/navigation/types";

export function ReportIssueScreen({ route }: ScreenProps<"ReportIssue">) {
  const { data, loading, error, reload } = useQuery(async () => ({
    marks: (await student.results()).marks,
    enquiries: await enquiries.list(),
  }));
  const [markId, setMarkId] = useState(route.params?.markId ?? "");
  const [message, setMessage] = useState("");
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const marks = data?.marks ?? [];
  const label = (id: string) => {
    const m = marks.find((x) => x.id === id);
    return m ? `${m.courseCode} · ${m.assessmentLabel}` : "";
  };
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Info
        title="Ask the academic office to review a mark"
        text="Reporting an issue does not change a mark. The results officer will respond after reviewing it."
      />
      <Body small>Select the mark</Body>
      <Chips items={marks.map((m) => m.id)} labels={Object.fromEntries(marks.map((m) => [m.id, label(m.id)]))} value={markId} onChange={setMarkId} />
      <Field label="Describe the suspected error" value={message} onChange={setMessage} multiline />
      <Button
        label="Send enquiry"
        disabled={busy || !markId || !message.trim()}
        onPress={() =>
          run(() => student.reportIssue(markId, message), "Your enquiry was sent to the academic office.", () => {
            setMessage("");
            return reload();
          })
        }
      />
      {(data?.enquiries ?? []).map((e) => (
        <Card key={e.id}>
          <Pair label={label(e.markId) || "Your enquiry"} value="" />
          <Tag value={e.status === "OPEN" ? "PENDING" : "PUBLISHED"} label={e.status === "OPEN" ? "OPEN" : "ANSWERED"} />
          <Body>{e.message}</Body>
          {!!e.response && <Body>Response: {e.response}</Body>}
        </Card>
      ))}
    </Screen>
  );
}
