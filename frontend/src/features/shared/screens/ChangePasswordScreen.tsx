// Changing the password revokes every session (all tokens) of the account.
import React, { useState } from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Field, Info, Link } from "../../../ui/ui";
import { StrengthMeter } from "../../../ui/auth/AuthKit";
import { suggestStrongPassword } from "../../../core/auth/suggestPassword";
import { meetsPasswordRule, passwordStrength } from "../../../domain/password";
import { auth } from "../../../core/api/endpoints";
import { storeSession } from "../../../core/api/client";
import { useAuth } from "../../../core/auth/AuthContext";
import { useAction } from "../../../core/hooks/useApi";

export function ChangePasswordScreen() {
  const { signOut } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [suggested, setSuggested] = useState("");
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const strength = passwordStrength(next);
  return (
    <Screen notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Field label="Current password" value={current} onChange={setCurrent} secure autoComplete="current-password" />
      <Field label="New password" value={next} onChange={(v) => { setNext(v); if (v !== suggested) setSuggested(""); }} secure autoComplete="new-password" />
      {!!next && <StrengthMeter score={strength.score} label={strength.label} />}
      <Field label="Confirm new password" value={confirm} onChange={setConfirm} secure autoComplete="new-password" />
      <Link
        onPress={() => {
          const value = suggestStrongPassword();
          setNext(value);
          setConfirm(value);
          setSuggested(value);
        }}
      >
        Suggest a strong password
      </Link>
      {!!suggested && <Body>{`Suggested password: ${suggested}. Save it in your password manager.`}</Body>}
      <Info title="Protect your account" text="Changing your password signs out all existing sessions. You will sign in again with your new password." />
      <Button
        label="Change password"
        disabled={busy || !current || !meetsPasswordRule(next) || next !== confirm}
        onPress={() =>
          run(async () => {
            if (next !== confirm) throw Error("The new passwords do not match.");
            await auth.changePassword(current, next);
            await storeSession(null);
            await signOut();
          })
        }
      />
    </Screen>
  );
}
