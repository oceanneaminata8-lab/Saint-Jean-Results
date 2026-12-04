// FR17 Mark modification authorisations. Teacher: own requests and grants.
// Administrator: grant (24 hours, one use) or deny pending requests.
import React from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Field, Heading, Info, Link, Pair, Tag } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { authorisations } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { useNavigation } from "@react-navigation/native";

export function AuthorisationsScreen() {
  const me = useMe();
  const navigation = useNavigation();
  const isAdmin = me.user.role === "ADMIN";
  const { data, loading, error, reload } = useQuery(authorisations.list);
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const [decisionReasons, setDecisionReasons] = React.useState<Record<string, string>>({});
  const rows = data ?? [];
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {rows.map((r) => {
        const state = r.decision === "GRANTED" ? (r.used ? "Used" : r.expired ? "Expired" : "Active") : r.decision;
        return (
          <Card key={r.id}>
            <Heading icon="shield-checkmark-outline">
              {r.mark?.course?.code} · {r.mark?.assessment}
            </Heading>
            <Body small>
              {r.mark?.student?.name} · {r.mark?.student?.matricule} · current score {r.mark?.score ?? "Not available"}
            </Body>
            <Tag value={r.decision} label={state.toUpperCase()} />
            <Body>{r.reason}</Body>
            <Pair label={r.origin === "RETURNED_BY_OFFICER" ? "Returned to" : "Requested by"} value={r.requestedName} />
            {!!r.decisionReason && <Pair label="Administrator's explanation" value={r.decisionReason} />}
            {r.decision === "GRANTED" && !r.used && !r.expired && !!r.expiresAt && (
              <Body small>Expires {new Date(r.expiresAt).toLocaleString()} · valid for one correction</Body>
            )}
            {isAdmin && r.decision === "PENDING" && (
              <>
                <Field
                  label="Administrator's explanation (required)"
                  value={decisionReasons[r.id] ?? ""}
                  onChange={(value) => setDecisionReasons({ ...decisionReasons, [r.id]: value })}
                  multiline
                  placeholder="Explain why this correction is approved or denied."
                />
                <Button
                  label="Grant for 24 hours"
                  disabled={busy || !decisionReasons[r.id]?.trim()}
                  onPress={() => run(() => authorisations.decide(r.id, "GRANTED", decisionReasons[r.id].trim()), "One-use authorisation granted; the teacher has been emailed.", reload)}
                />
                <Button
                  secondary
                  label="Deny request"
                  disabled={busy || !decisionReasons[r.id]?.trim()}
                  onPress={() => run(() => authorisations.decide(r.id, "DENIED", decisionReasons[r.id].trim()), "Request denied; the teacher has been emailed.", reload)}
                />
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
