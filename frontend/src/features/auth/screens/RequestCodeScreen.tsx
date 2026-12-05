// UC2 Register with matricule (FR2) / password recovery / staff invitation.
import React, { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { isAcademicYearLabel, matriculeExampleForIntake } from "../../../domain/curriculum";
import type { Section } from "../../../domain/types";
import { auth } from "../../../core/api/endpoints";
import { useAction } from "../../../core/hooks/useApi";
import { GlassField, GradientButton, glass, type IconName, type TextInputRef } from "../../../ui/auth/AuthKit";
import { AuthScreen, GlassCard, TextLink } from "../../../ui/auth/AuthLayout";
import type { ScreenProps } from "../../../app/navigation/types";

const STAFF_EMAIL = /^[^\s@]+@saintjeaningenieur\.org$/i;
const ANY_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const COPY: Record<"register" | "invite" | "reset", { icon: IconName; title: string; subtitle: string; cardTitle: string; cardText: string; action: string }> = {
  register: {
    icon: "person-add-outline",
    title: "Create your account",
    subtitle: "Enter the details on your official student record and a working email.",
    cardTitle: "Use your official record",
    cardText: "Your batch year, section, matricule and name must match your student record. We send a code to your email to confirm it is yours; it is then saved on your record.",
    action: "Send verification code",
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
  const [name, setName] = useState("");
  const [batchYear, setBatchYear] = useState("");
  const [section, setSection] = useState<Section | "">("");
  const batchRef = useRef<TextInputRef>(null);
  const nameRef = useRef<TextInputRef>(null);
  const matriculeRef = useRef<TextInputRef>(null);
  const emailRef = useRef<TextInputRef>(null);
  const { busy, notice, setNotice, run } = useAction();
  const copy = COPY[purpose];
  // Staff: "firstname.lastname" typed without an "@" is completed with the institutional domain.
  const typed = email.trim().toLowerCase();
  const address = purpose !== "register" && /^[a-z0-9]+([._-][a-z0-9]+)*$/.test(typed) ? `${typed}@saintjeaningenieur.org` : typed;
  const emailValid = purpose === "invite" ? STAFF_EMAIL.test(address) : ANY_EMAIL.test(address);
  const year = batchYear.trim();
  const yearValid = isAcademicYearLabel(year);
  const ready = emailValid && (purpose !== "register" || (!!name.trim() && !!matricule.trim() && yearValid && !!section));
  const submit = () =>
    ready &&
    !busy &&
    run(async () => {
      const student = section ? { matricule: matricule.trim().toUpperCase(), name: name.trim(), batchYear: year, section } : undefined;
      const challenge = await auth.requestCode(purpose, address, student);
      navigation.navigate("VerifyCode", {
        purpose,
        email: address,
        student,
        challenge,
      });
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
          ref={batchRef}
          icon="calendar-outline"
          label="Batch year (admission)"
          value={batchYear}
          onChangeText={setBatchYear}
          placeholder="2024-2025"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => nameRef.current?.focus()}
        />
      )}
      {purpose === "register" && !!year && (
        <Text style={{ fontSize: 13, lineHeight: 19, color: yearValid ? glass.muted : glass.danger, paddingHorizontal: 6 }}>
          {yearValid ? `Matricule example for this batch: ${matriculeExampleForIntake(year)}.` : "Enter a valid academic year, such as 2024-2025."}
        </Text>
      )}
      {purpose === "register" && (
        <View style={{ flexDirection: "row", gap: 12 }}>
          {(["ANGLOPHONE", "FRANCOPHONE"] as const).map((value) => {
            const on = section === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setSection(value)}
                style={{
                  flex: 1,
                  minHeight: 56,
                  borderRadius: 20,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: on ? glass.blue : "rgba(255,255,255,0.7)",
                  borderWidth: 1,
                  borderColor: on ? glass.blue : glass.line,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: "700", color: on ? "#FFFFFF" : glass.ink }}>
                  {value === "ANGLOPHONE" ? "Anglophone" : "Francophone"}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {purpose === "register" && (
        <GlassField
          ref={nameRef}
          icon="person-outline"
          label="Full name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => matriculeRef.current?.focus()}
        />
      )}
      {purpose === "register" && (
        <GlassField
          ref={matriculeRef}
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
        label={purpose === "invite" ? "Institutional email" : "Email"}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="username"
        returnKeyType="send"
        onBlur={() => typed && setEmail(address)}
        onSubmitEditing={submit}
        trailing={emailValid ? <Ionicons name="checkmark-circle" size={22} color={glass.success} /> : null}
      />
      {!!address && !emailValid && (
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 6 }}>
          <Ionicons name="alert-circle-outline" size={18} color={glass.danger} />
          <Text style={{ flex: 1, fontSize: 13, lineHeight: 19, color: glass.danger }}>
            {purpose === "invite" ? "Use your @saintjeaningenieur.org address." : "Enter a valid email address."}
          </Text>
        </View>
      )}

      <GlassCard icon="shield-checkmark-outline" title={copy.cardTitle} text={copy.cardText} />

      <GradientButton label={busy ? "Sending…" : copy.action} icon="paper-plane-outline" disabled={busy || !ready} onPress={submit} />
      <TextLink onPress={() => navigation.navigate("SignIn")}>Already have an account? Sign in</TextLink>
    </AuthScreen>
  );
}
