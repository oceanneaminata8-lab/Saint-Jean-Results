// UC2 step 5–6: choose a password and activate the account (stored hashed).
// Touching the password field opens a strong suggestion generated on the phone
// (secure random generator); the fields are also marked new-password so the
// phone's password manager can propose and save one.
import React, { useRef, useState } from "react";
import { Keyboard, Pressable } from "react-native";
import { CommonActions } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { tr, useLang } from "../../../core/i18n/i18n";
import { auth } from "../../../core/api/endpoints";
import { useAction } from "../../../core/hooks/useApi";
import { suggestStrongPassword } from "../../../core/auth/suggestPassword";
import { meetsPasswordRule, passwordStrength } from "../../../domain/password";
import { GlassField, GradientButton, StrengthMeter, glass, type TextInputRef } from "../../../ui/auth/AuthKit";
import { AuthScreen } from "../../../ui/auth/AuthLayout";
import { PasswordInUse, PasswordRules, PasswordSuggestion } from "../../../ui/auth/PasswordSuggestion";
import type { ScreenProps } from "../../../app/navigation/types";

export function SetPasswordScreen({ navigation, route }: ScreenProps<"SetPassword">) {
  useLang();
  const { purpose, challengeId, activationToken } = route.params;
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [open, setOpen] = useState(false);
  const [inUse, setInUse] = useState(false);
  const passwordRef = useRef<TextInputRef>(null);
  const confirmRef = useRef<TextInputRef>(null);
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { busy, notice, setNotice, run } = useAction();
  const strength = passwordStrength(password);
  const matches = !!confirm && confirm === password;
  const ready = meetsPasswordRule(password) && matches;

  const openSuggestion = () => {
    if (closing.current) clearTimeout(closing.current);
    if (!suggestion) setSuggestion(suggestStrongPassword());
    setOpen(true);
  };
  // Closing waits a moment so a tap on the panel still lands after the field blurs.
  const closeSoon = () => {
    closing.current = setTimeout(() => setOpen(false), 180);
  };
  const use = () => {
    if (closing.current) clearTimeout(closing.current);
    setPassword(suggestion);
    setConfirm(suggestion);
    setInUse(true);
    setOpen(false);
    Keyboard.dismiss();
  };
  const discard = () => {
    setPassword("");
    setConfirm("");
    setInUse(false);
    setSuggestion(suggestStrongPassword());
    passwordRef.current?.focus();
  };
  const submit = () =>
    ready &&
    !busy &&
    run(async () => {
      await auth.activate(challengeId, activationToken, password);
      const message = purpose === "reset" ? tr("Password reset. Sign in with your new password.", "Mot de passe réinitialisé. Connectez-vous avec votre nouveau mot de passe.") : tr("Your account is active. Sign in to continue.", "Votre compte est activé. Connectez-vous pour continuer.");
      navigation.dispatch(CommonActions.reset({ index: 1, routes: [{ name: "Welcome" }, { name: "SignIn", params: { notice: message } }] }));
    });

  // The panel shows while the field is touched and still empty (or the user
  // asked for it with the key button), like the phone's own password managers.
  const showSuggestion = open && !inUse && (!password || password === suggestion);

  return (
    <AuthScreen
      icon="shield-checkmark-outline"
      title={purpose === "reset" ? tr("Choose a new password", "Choisissez un nouveau mot de passe") : tr("Secure your account", "Sécurisez votre compte")}
      subtitle={tr("Your email is verified. Pick a password you do not use anywhere else.", "Votre adresse e-mail est vérifiée. Choisissez un mot de passe que vous n'utilisez nulle part ailleurs.")}
      onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      error={notice}
      onDismissError={() => setNotice("")}
    >
      <GlassField
        ref={passwordRef}
        icon="lock-closed-outline"
        label={tr("Create password", "Créer un mot de passe")}
        secure
        value={password}
        // onPressIn too: on Android the field stays focused after the keyboard is
        // closed with the back button, so a new touch fires no focus event.
        onFocus={() => !inUse && !password && openSuggestion()}
        onPressIn={() => !inUse && !password && openSuggestion()}
        onBlur={closeSoon}
        onChangeText={(v) => {
          setPassword(v);
          if (inUse && v !== suggestion) setInUse(false);
        }}
        autoComplete="new-password"
        textContentType="newPassword"
        passwordRules="minlength: 8; required: lower; required: digit; allowed: upper, special;"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmRef.current?.focus()}
        trailing={
          inUse ? null : (
            <Pressable accessibilityRole="button" accessibilityLabel={tr("Suggest a strong password", "Suggérer un mot de passe fort")} hitSlop={10} onPress={openSuggestion}>
              <Ionicons name="key-outline" size={22} color={glass.blue} />
            </Pressable>
          )
        }
      />
      {showSuggestion && (
        <PasswordSuggestion value={suggestion} onUse={use} onRefresh={() => (openSuggestion(), setSuggestion(suggestStrongPassword()))} />
      )}
      {inUse && <PasswordInUse value={suggestion} onDiscard={discard} />}

      <GlassField
        ref={confirmRef}
        icon="lock-closed-outline"
        label={tr("Confirm password", "Confirmer le mot de passe")}
        secure
        value={confirm}
        onChangeText={setConfirm}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submit}
        trailing={matches ? <Ionicons name="checkmark-circle" size={22} color={glass.success} /> : null}
      />
      {!!password && <StrengthMeter score={strength.score} label={strength.label} />}
      <PasswordRules value={password} />

      <GradientButton
        label={busy ? tr("Saving…", "Enregistrement…") : purpose === "reset" ? tr("Reset password", "Réinitialiser le mot de passe") : tr("Activate account", "Activer le compte")}
        icon="shield-checkmark-outline"
        disabled={busy || !ready}
        onPress={submit}
      />
    </AuthScreen>
  );
}
