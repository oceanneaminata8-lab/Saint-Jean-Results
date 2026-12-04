// FR16 Audit trail (read-only, Administrator only).
import React, { useState } from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Card, Chips, Field, Heading, Info, Link, Section } from "../../../ui/ui";
import { audit } from "../../../core/api/endpoints";
import { useQuery } from "../../../core/hooks/useApi";

const FILTERS = ["ALL", "MARK", "FINAL", "POSITION", "ACCOUNT", "CORRECTION", "AUTHORISATION"];

export function AuditTrailScreen() {
  const { data, loading, error, reload } = useQuery(() => audit.list(300));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [open, setOpen] = useState("");
  const rows = (data ?? []).filter(
    (a) =>
      (filter === "ALL" || a.action.includes(filter)) &&
      `${a.userName} ${a.action} ${a.resourceId}`.toLowerCase().includes(query.toLowerCase()),
  );
  const score = (v: unknown) => (v && typeof v === "object" && "score" in v ? String((v as { score: unknown }).score) : "Not recorded");
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload}>
      <Field label="Search user, action or record" value={query} onChange={setQuery} />
      <Chips items={FILTERS} labels={{ ALL: "All actions" }} value={filter} onChange={setFilter} />
      <Section>Recorded activity · {rows.length}</Section>
      {rows.map((a) => (
        <Card key={a.id}>
          <Heading icon="time-outline">{a.action.replaceAll("_", " ")}</Heading>
          <Body small>
            {new Date(a.timestamp).toLocaleString()} · {a.userName} · {a.role}
          </Body>
          <Body small>{a.resourceId}</Body>
          {a.action === "MARK_CORRECTED" && (
            <Body>
              {score(a.oldValue)} → {score(a.newValue)}
            </Body>
          )}
          <Link onPress={() => setOpen(open === a.id ? "" : a.id)}>{open === a.id ? "Hide record" : "View record"}</Link>
          {open === a.id && <Body small>{JSON.stringify({ before: a.oldValue, after: a.newValue }, null, 2)}</Body>}
        </Card>
      ))}
      <Info yellow title="Protected history" text="These records are append-only. Every sensitive change is stored with its author and timestamp." />
    </Screen>
  );
}
