// Changing the password revokes every session (all tokens) of the account.
// Laid out as a form in two steps: prove who you are, then choose the new password
// against visible rules.
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "../../../ui/Screen";
import { Button, Card, Field, Heading, Info, Link, colors } from "../../../ui/ui";
import { SignOutLink } from "../../../ui/SignOutLink";
import { StrengthMeter } from "../../../ui/auth/AuthKit";
import { suggestStrongPassword } from "../../../core/auth/suggestPassword";
import { meetsPasswordRule, passwordStrength } from "../../../domain/password";
import { auth } from "../../../core/api/endpoints";
import { storeSession } from "../../../core/api/client";
import { useAuth } from "../../../core/auth/AuthContext";
import { tr, useLang } from "../../../core/i18n/i18n";
import { useAction } from "../../../core/hooks/useApi";

// One rule line: ticked once met, so the requirement is never only a colour.
function Rule({ met, text }: { met: boolean; text: string }) {
  return (
    <View style={st.rule} accessible accessibilityLabel={`${text}: ${met ? tr("met", "respecté") : tr("not met yet", "pas encore respecté")}`}>
      <Ionicons name={met ? "checkmark-circle" : "ellipse-outline"} size={18} color={met ? colors.success : colors.control} />
      <Text style={[st.ruleText, met && st.ruleMet]}>{text}</Text>
    </View>
  );
}

export function ChangePasswordScreen() {
  useLang();
  const { signOut } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [suggested, setSuggested] = useState("");
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const strength = passwordStrength(next);
  const matchesNew = !!confirm && confirm === next;
  const same = !!next && next === current;
  const ready = !!current && meetsPasswordRule(next) && matchesNew && !same;
  return (
    <Screen notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Card>
        <Heading icon="lock-closed-outline">{tr("1. Your current password", "1. Votre mot de passe actuel")}</Heading>
        <Field label={tr("Current password", "Mot de passe actuel")} value={current} onChange={setCurrent} secure autoComplete="current-password" />
      </Card>

      <Card>
        <Heading icon="key-outline">{tr("2. Your new password", "2. Votre nouveau mot de passe")}</Heading>
        <Field
          label={tr("New password", "Nouveau mot de passe")}
          value={next}
          onChange={(v) => {
            setNext(v);
            if (v !== suggested) setSuggested("");
          }}
          secure
          autoComplete="new-password"
        />
        {!!next && <StrengthMeter score={strength.score} label={strength.label} />}
        <View style={st.rules}>
          <Rule met={next.length >= 8 && next.length <= 128} text={tr("At least 8 characters", "Au moins 8 caractères")} />
          <Rule met={/[a-z]/i.test(next)} text={tr("At least one letter", "Au moins une lettre")} />
          <Rule met={/\d/.test(next)} text={tr("At least one number", "Au moins un chiffre")} />
          <Rule met={!!next && !same} text={tr("Different from the current password", "Différent du mot de passe actuel")} />
        </View>
        <Link
          onPress={() => {
            const value = suggestStrongPassword();
            setNext(value);
            setConfirm(value);
            setSuggested(value);
          }}
        >
          {tr("Suggest a strong password ›", "Suggérer un mot de passe robuste ›")}
        </Link>
        {!!suggested && (
          <View style={st.suggested}>
            <Text style={st.suggestedLabel}>{tr("Suggested password: save it in your password manager", "Mot de passe suggéré : enregistrez-le dans votre gestionnaire de mots de passe")}</Text>
            <Text style={st.suggestedValue} selectable>
              {suggested}
            </Text>
          </View>
        )}
        <Field label={tr("Confirm new password", "Confirmer le nouveau mot de passe")} value={confirm} onChange={setConfirm} secure autoComplete="new-password" />
        {!!confirm && (
          <View style={st.rule} accessibilityLiveRegion="polite">
            <Ionicons name={matchesNew ? "checkmark-circle" : "alert-circle"} size={18} color={matchesNew ? colors.success : colors.danger} />
            <Text style={[st.ruleText, { color: matchesNew ? colors.success : colors.danger }]}>
              {matchesNew ? tr("The passwords match", "Les mots de passe correspondent") : tr("The passwords do not match yet", "Les mots de passe ne correspondent pas encore")}
            </Text>
          </View>
        )}
      </Card>

      <Info title={tr("You will sign in again", "Vous vous reconnecterez")} text={tr("Changing your password signs out every device using this account, including this one. Sign in again with your new password.", "Changer votre mot de passe déconnecte tous les appareils utilisant ce compte, y compris celui-ci. Reconnectez-vous avec votre nouveau mot de passe.")} />
      <Button
        label={tr("Change password and sign out", "Changer le mot de passe et se déconnecter")}
        icon="checkmark-outline"
        disabled={busy || !ready}
        onPress={() =>
          run(async () => {
            if (next !== confirm) throw Error(tr("The new passwords do not match.", "Les nouveaux mots de passe ne correspondent pas."));
            await auth.changePassword(current, next);
            await storeSession(null);
            await signOut();
          })
        }
      />
      <SignOutLink />
    </Screen>
  );
}

const st = StyleSheet.create({
  rules: { gap: 6 },
  rule: { flexDirection: "row", alignItems: "center", gap: 8 },
  ruleText: { fontSize: 14, color: colors.textSecondary, flexShrink: 1 },
  ruleMet: { color: colors.ink },
  suggested: { gap: 4, padding: 12, borderRadius: 12, backgroundColor: colors.soft },
  suggestedLabel: { fontSize: 12, fontWeight: "700", color: colors.textSecondary },
  suggestedValue: { fontSize: 18, fontWeight: "800", color: colors.ink, letterSpacing: 1 },
});
