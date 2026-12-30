// FR17 Mark modification authorisations. Teacher: own requests and grants.
// Administrator: grant (24 hours, one use) or deny pending requests.
import React from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Field, Heading, Info, Link, Pair, Tag } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { authorisations } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { locale, tr, useLang } from "../../../core/i18n/i18n";
import { useNavigation } from "@react-navigation/native";

export function AuthorisationsScreen() {
  useLang();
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
        const state =
          r.decision === "GRANTED"
            ? r.used
              ? tr("Used", "Utilisée")
              : r.expired
                ? tr("Expired", "Expirée")
                : tr("Active", "Active")
            : r.decision === "PENDING"
              ? tr("Pending", "En attente")
              : tr("Denied", "Refusée");
        return (
          <Card key={r.id}>
            <Heading icon="shield-checkmark-outline">
              {r.mark?.course?.code} · {r.mark?.assessment}
            </Heading>
            <Body small>
              {r.mark?.student?.name} · {r.mark?.student?.matricule} · {tr("current score", "note actuelle")} {r.mark?.score ?? tr("Not available", "Non disponible")}
            </Body>
            <Tag value={r.decision} label={state.toLocaleUpperCase(locale())} />
            <Body>{r.reason}</Body>
            <Pair label={r.origin === "RETURNED_BY_OFFICER" ? tr("Returned to", "Renvoyée à") : tr("Requested by", "Demandée par")} value={r.requestedName} />
            {!!r.decisionReason && <Pair label={tr("Administrator's explanation", "Explication de l'administrateur")} value={r.decisionReason} />}
            {r.decision === "GRANTED" && !r.used && !r.expired && !!r.expiresAt && (
              <Body small>{tr("Expires", "Expire le")} {new Date(r.expiresAt).toLocaleString(locale())} · {tr("valid for one correction", "valable pour une seule correction")}</Body>
            )}
            {isAdmin && r.decision === "PENDING" && (
              <>
                <Field
                  label={tr("Administrator's explanation (required)", "Explication de l'administrateur (obligatoire)")}
                  value={decisionReasons[r.id] ?? ""}
                  onChange={(value) => setDecisionReasons({ ...decisionReasons, [r.id]: value })}
                  multiline
                  placeholder={tr("Explain why this correction is approved or denied.", "Expliquez pourquoi cette correction est approuvée ou refusée.")}
                />
                <Button
                  label={tr("Grant for 24 hours", "Accorder pour 24 heures")}
                  disabled={busy || !decisionReasons[r.id]?.trim()}
                  onPress={() => run(() => authorisations.decide(r.id, "GRANTED", decisionReasons[r.id].trim()), tr("One-use authorisation granted; the teacher has been emailed.", "Autorisation à usage unique accordée ; l'enseignant a été informé par e-mail."), reload)}
                />
                <Button
                  secondary
                  label={tr("Deny request", "Refuser la demande")}
                  disabled={busy || !decisionReasons[r.id]?.trim()}
                  onPress={() => run(() => authorisations.decide(r.id, "DENIED", decisionReasons[r.id].trim()), tr("Request denied; the teacher has been emailed.", "Demande refusée ; l'enseignant a été informé par e-mail."), reload)}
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
                {tr("Open mark for correction ›", "Ouvrir la note pour correction ›")}
              </Link>
            )}
          </Card>
        );
      })}
      {!rows.length && !loading && (
        <Info title={tr("No correction requests", "Aucune demande de correction")} text={tr("Teachers can request an authorisation from a previously submitted mark.", "Les enseignants peuvent demander une autorisation à partir d'une note déjà soumise.")} />
      )}
    </Screen>
  );
}
