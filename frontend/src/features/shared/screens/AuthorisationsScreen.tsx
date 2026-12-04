// FR17 Mark modification authorisations. Teacher: own requests and grants.
// Administrator: grant (24 hours, one use) or deny pending requests.
import React from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Info, Link, Pair, Tag } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { authorisations } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { useNavigation } from "@react-navigation/native";

export function AuthorisationsScreen() {
  const me = useMe();
  const navigation = useNavigation();
  const isAdmin = me.user.role === "ADMIN";
  const { data, loading, error, reload } = useQuery(authorisations.list);
  const { busy, notice, setNotice, run } = useAction();
  const rows = data ?? [];
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} onDismissNotice={() => setNotice("")}>
      {rows.map((r) => {
        const state = r.decision === "GRANTED" ? (r.used ? "Used" : r.expired ? "Expired" : "Active") : r.decision;
        return (
          <Card key={r.id}>
            <Heading icon="shield-checkmark-outline">
              {r.mark?.course?.code} · {r.mark?.assessment}
            </Heading>
            <Body small>
              {r.mark?.student?.name} · {r.mark?.student?.matricule} · current score {r.mark?.score ?? "—"}
            </Body>
            <Tag value={r.decision} label={state.toUpperCase()} />
            <Body>{r.reason}</Body>
            <Pair label={r.origin === "RETURNED_BY_OFFICER" ? "Returned to" : "Requested by"} value={r.requestedName} />
            {r.decision === "GRANTED" && !r.used && !r.expired && !!r.expiresAt && (
              <Body small>Expires {new Date(r.expiresAt).toLocaleString()} · valid for one correction</Body>
            )}
            {isAdmin && r.decision === "PENDING" && (
              <>
                <Button label="Grant for 24 hours" disabled={busy} onPress={() => run(() => authorisations.decide(r.id, "GRANTED"), "One-use authorisation granted.", reload)} />
                <Button secondary label="Deny request" disabled={busy} onPress={() => run(() => authorisations.decide(r.id, "DENIED"), "Request denied.", reload)} />
              </>
            )}
            {!isAdmin && r.decision === "GRANTED" && !r.used && !r.expired && r.mark && (
              <Link
                onPress={() => {
                  const m = r.mark!;
                  if (m.status === "DRAFT") navigation.navigate("EnterMarks", { courseId: m.courseId, assessmentId: m.assessmentId });
                  else navigation.navigate("CorrectMark", { courseId: m.courseId, assessmentId: m.assessmentId, markId: m.id });
                }}
              >
                Open mark for correction ›
              </Link>
            )}
          </Card>
        );
      })}
      {!rows.length && !loading && (
        <Info title="No correction requests" text="Teachers can request an authorisation from a previously submitted mark." />
      )}
    </Screen>
  );
}
