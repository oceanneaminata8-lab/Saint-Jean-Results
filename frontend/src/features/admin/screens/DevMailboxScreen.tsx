// Development email inbox (local mode only; no real email is sent).
import React from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Card, Heading, Info } from "../../../ui/ui";
import { devMailbox } from "../../../core/api/endpoints";
import { useQuery } from "../../../core/hooks/useApi";
import { locale, tr, useLang } from "../../../core/i18n/i18n";

export function DevMailboxScreen() {
  useLang();
  const { data, loading, error, reload } = useQuery(devMailbox);
  const messages = data?.messages ?? [];
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload}>
      <Info title={tr("Local test email", "Courriel de test local")} text={tr("These messages are stored in the database. No real emails are sent in development mode.", "Ces messages sont enregistrés dans la base de données. Aucun e-mail réel n'est envoyé en mode développement.")} />
      {messages.map((m) => (
        <Card key={m.id}>
          <Heading icon="mail-outline">{m.subject}</Heading>
          <Body small>
            {m.to} · {new Date(m.createdAt).toLocaleString(locale())}
          </Body>
          <Body>{m.body}</Body>
        </Card>
      ))}
      {!messages.length && !loading && <Body>{tr("No messages have been queued yet.", "Aucun message n'est en file d'attente pour le moment.")}</Body>}
    </Screen>
  );
}
