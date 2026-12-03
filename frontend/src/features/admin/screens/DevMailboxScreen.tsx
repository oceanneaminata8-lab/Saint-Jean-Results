// Development email inbox (local mode only; no real email is sent).
import React from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Card, Heading, Info } from "../../../ui/ui";
import { devMailbox } from "../../../core/api/endpoints";
import { useQuery } from "../../../core/hooks/useApi";

export function DevMailboxScreen() {
  const { data, loading, error, reload } = useQuery(devMailbox);
  const messages = data?.messages ?? [];
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload}>
      <Info title="Local test email" text="These messages are stored in the database. No real emails are sent in development mode." />
      {messages.map((m) => (
        <Card key={m.id}>
          <Heading icon="mail-outline">{m.subject}</Heading>
          <Body small>
            {m.to} · {new Date(m.createdAt).toLocaleString()}
          </Body>
          <Body>{m.body}</Body>
        </Card>
      ))}
      {!messages.length && !loading && <Body>No messages have been queued yet.</Body>}
    </Screen>
  );
}
