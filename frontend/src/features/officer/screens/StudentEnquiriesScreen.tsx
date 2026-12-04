// Results Officer answers students' mark enquiries.
import React, { useState } from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Field, Heading, Info, Tag } from "../../../ui/ui";
import { enquiries } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";

export function StudentEnquiriesScreen() {
  const { data, loading, error, reload } = useQuery(enquiries.list);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {(data ?? []).map((e) => (
        <Card key={e.id}>
          <Heading icon="chatbubble-ellipses-outline">
            {e.student?.name} · {e.student?.matricule}
          </Heading>
          <Tag value={e.status === "OPEN" ? "PENDING" : "PUBLISHED"} label={e.status} />
          <Body>{e.message}</Body>
          <Body small>{new Date(e.createdAt).toLocaleString()}</Body>
          {e.status === "OPEN" ? (
            <>
              <Field label="Response to student" value={responses[e.id] ?? ""} onChange={(v) => setResponses({ ...responses, [e.id]: v })} multiline />
              <Button
                label="Send response and resolve"
                disabled={busy || !(responses[e.id] ?? "").trim()}
                onPress={() => run(() => enquiries.resolve(e.id, responses[e.id]), "Response sent to the student.", reload)}
              />
            </>
          ) : (
            <Body>Response: {e.response}</Body>
          )}
        </Card>
      ))}
      {!data?.length && !loading && <Info title="No student enquiries" text="Reports of suspected mark errors will appear here." />}
    </Screen>
  );
}
