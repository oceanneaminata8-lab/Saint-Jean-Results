// UC2 Register with matricule (FR2) / password recovery / staff invitation.
import React, { useRef, useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../../../core/api/endpoints";
import { useAction } from "../../../core/hooks/useApi";
import { useEmailMode } from "../../../core/hooks/useEmailMode";
import { isStudentEmail } from "../../../domain/marks";
import { GlassField, GradientButton, glass, type IconName, type TextInputRef } from "../../../ui/auth/AuthKit";
import { AuthScreen, GlassCard, TextLink } from "../../../ui/auth/AuthLayout";
import type { ScreenProps } from "../../../app/navigation/types";

const STAFF_EMAIL = /^[^\s@]+@saintjeaningenieur\.org$/i;

const COPY: Record<"register" | "invite" | "reset", { icon: IconName; title: string; subtitle: string; cardTitle: string; cardText: string; action: string }> = {
  register: {
    icon: "person-add-outline",
    title: "Create your account",
    subtitle: "We match you with your official student record.",
    cardTitle: "Use your official record",
    cardText: "Enter the matricule on your student card and your institutional email address:",
    action: "Verify and send code",
  },
  invite: {
    icon: "mail-unread-outline",
    title: "Staff invitation",
    subtitle: "Activate the account your administrator created.",
    cardTitle: "Use the invited address",
    cardText: "Enter the institutional email your administrator invited. We send a one-time code to confirm it is yours.",
    action: "Send activation code",
  },
  reset: {
    icon: "key-outline",
    title: "Reset your password",
    subtitle: "We send a one-time code to your institutional email.",
    cardTitle: "Secure account recovery",
    cardText: "If the account is eligible, a reset code arrives in its institutional inbox within a minute.",
    action: "Send reset code",
  },
};

export function RequestCodeScreen({ navigation, route }: ScreenProps<"RequestCode">) {
  const { purpose } = route.params;
  const [email, setEmail] = useState("");
  const [matricule, setMatricule] = useState("");
  const emailRef = useRef<TextInputRef>(null);
  const { busy, notice, setNotice, run } = useAction();
  const copy = COPY[purpose];
  const emailMode = useEmailMode();
  const address = email.trim().toLowerCase();
  const emailValid = purpose === "register" ? isStudentEmail(address) : STAFF_EMAIL.test(address);
  const ready = emailValid && (purpose !== "register" || !!matricule.trim());
  const submit = () =>
    ready &&
    !busy &&
    run(async () => {
      const challenge = await auth.requestCode(purpose, address, matricule.trim().toUpperCase());
      navigation.navigate("VerifyCode", { purpose, email: address, matricule: matricule.trim().toUpperCase(), challenge });
    });

  return (
    <AuthScreen
      icon={copy.icon}
      title={copy.title}
      subtitle={copy.subtitle}
      onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      error={notice}
      onDismissError={() => setNotice("")}
    >
      {purpose === "register" && (
        <GlassField
          icon="id-card-outline"
          label="Matricule"
          value={matricule}
          onChangeText={setMatricule}
          autoCapitalize="characters"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()}
        />
      )}
      <GlassField
        ref={emailRef}
        icon="mail-outline"
        label="Institutional email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="username"
        returnKeyType="send"
        onSubmitEditing={submit}
        trailing={emailValid ? <Ionicons name="checkmark-circle" size={22} color={glass.success} /> : null}
      />
      {purpose === "register" && !address && (
        <Text style={{ fontSize: 13, lineHeight: 19, color: glass.muted, paddingHorizontal: 6 }}>
          Example: ISJ24-LP-0144 · jean.dupont@saintjeaningenieur.org
        </Text>
      )}
      {!!address && !emailValid && (
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 6 }}>
          <Ionicons name="alert-circle-outline" size={18} color={glass.danger} />
          <Text style={{ flex: 1, fontSize: 13, lineHeight: 19, color: glass.danger }}>
            {purpose === "register"
              ? "Use exactly firstname.lastname@saintjeaningenieur.org (compound names joined with hyphens)."
              : "Use your @saintjeaningenieur.org address."}
          </Text>
        </View>
      )}

      <GlassCard icon="shield-checkmark-outline" title={copy.cardTitle} text={copy.cardText}>
        {purpose === "register" && (
          // Shown on two lines so the address never breaks in the middle of a word.
          <View style={{ marginTop: 6, alignSelf: "flex-start", borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: "rgba(231,239,255,0.9)" }}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: glass.blue }}>firstname.lastname</Text>
            <Text style={{ fontSize: 14, fontWeight: "600", color: glass.text }}>@saintjeaningenieur.org</Text>
          </View>
        )}
      </GlassCard>

      <GradientButton label={busy ? "Sending…" : copy.action} icon="paper-plane-outline" disabled={busy || !ready} onPress={submit} />
      <TextLink onPress={() => navigation.navigate("SignIn")}>Already have an account? Sign in</TextLink>

      {__DEV__ && emailMode === "development" && purpose === "register" && (
        <GlassCard icon="flask-outline" tone="dev" title="Test record (development)">
          <Text
            style={{ fontSize: 14, lineHeight: 20, color: glass.link }}
            onPress={() => {
              setMatricule("ISJ24-LP-0144");
              setEmail("sarah.etame@saintjeaningenieur.org");
            }}
          >
            Tap to fill Sarah Etame (ISJ24-LP-0144)
          </Text>
        </GlassCard>
      )}
    </AuthScreen>
  );
}
