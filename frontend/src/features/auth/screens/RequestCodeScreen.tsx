// UC2 Register with matricule (FR2) / password recovery / staff invitation.
import { tr, useLang } from "../../../core/i18n/i18n";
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

const COPY = (): Record<"register" | "invite" | "reset", { icon: IconName; title: string; subtitle: string; cardTitle: string; cardText: string; action: string }> => ({
  register: {
    icon: "person-add-outline",
    title: tr("Create your account", "Créez votre compte"),
    subtitle: tr("Enter the details on your official student record and a working email.", "Saisissez les informations de votre dossier étudiant officiel et une adresse e-mail valide."),
    cardTitle: tr("Use your official record", "Utilisez votre dossier officiel"),
    cardText: tr("Your batch year, section, matricule and name must match your student record. We send a code to your email to confirm it is yours; it is then saved on your record.", "Votre année de promotion, votre section, votre matricule et votre nom doivent correspondre à votre dossier étudiant. Nous envoyons un code à votre adresse e-mail pour confirmer qu'elle est bien la vôtre ; elle est ensuite enregistrée dans votre dossier."),
    action: tr("Send verification code", "Envoyer le code de vérification"),
  },
  invite: {
    icon: "mail-unread-outline",
    title: tr("Staff invitation", "Invitation du personnel"),
    subtitle: tr("Activate the account your administrator created.", "Activez le compte créé par votre administrateur."),
    cardTitle: tr("Use the invited address", "Utilisez l'adresse invitée"),
    cardText: tr("Enter the institutional email your administrator invited. We send a one-time code to confirm it is yours.", "Saisissez l'adresse e-mail institutionnelle pour laquelle votre administrateur a envoyé l'invitation. Nous envoyons un code à usage unique pour confirmer qu'elle est bien la vôtre."),
    action: tr("Send activation code", "Envoyer le code d'activation"),
  },
  reset: {
    icon: "key-outline",
    title: tr("Reset your password", "Réinitialisez votre mot de passe"),
    subtitle: tr("We send a one-time code to your institutional email.", "Nous envoyons un code à usage unique à votre adresse e-mail institutionnelle."),
    cardTitle: tr("Secure account recovery", "Récupération sécurisée du compte"),
    cardText: tr("If the account is eligible, a reset code arrives in its institutional inbox within a minute.", "Si le compte est éligible, un code de réinitialisation arrive dans sa boîte de réception institutionnelle en moins d'une minute."),
    action: tr("Send reset code", "Envoyer le code de réinitialisation"),
  },
});

export function RequestCodeScreen({ navigation, route }: ScreenProps<"RequestCode">) {
  const { purpose } = route.params;
  const { lang, setLang } = useLang();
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
  const copy = COPY()[purpose];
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
      {purpose !== "reset" && (
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: glass.ink, paddingHorizontal: 6 }}>
            {purpose === "register"
              ? tr("1. Your section: it sets the language of your account", "1. Votre section : elle définit la langue de votre compte")
              : tr("1. Language of your account", "1. Langue de votre compte")}
          </Text>
          <View style={{ flexDirection: "row", gap: 12 }}>
            {(["ANGLOPHONE", "FRANCOPHONE"] as const).map((value) => {
              const on = purpose === "register" ? section === value : (value === "FRANCOPHONE") === (lang === "fr");
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    if (purpose === "register") setSection(value);
                    // The whole app, its emails and documents follow this choice: Anglophone → English, Francophone → French.
                    setLang(value === "FRANCOPHONE" ? "fr" : "en");
                  }}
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
                    {purpose === "register" ? (value === "ANGLOPHONE" ? "Anglophone · English" : "Francophone · Français") : value === "ANGLOPHONE" ? "English" : "Français"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      {purpose === "register" && (
        <GlassField
          ref={batchRef}
          icon="calendar-outline"
          label={tr("Batch year (admission)", "Année de promotion (admission)")}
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
          {yearValid ? tr(`Matricule example for this batch: ${matriculeExampleForIntake(year)}.`, `Exemple de matricule pour cette promotion : ${matriculeExampleForIntake(year)}.`) : tr("Enter a valid academic year, such as 2024-2025.", "Saisissez une année académique valide, par exemple 2024-2025.")}
        </Text>
      )}
      {purpose === "register" && (
        <GlassField
          ref={nameRef}
          icon="person-outline"
          label={tr("Full name", "Nom complet")}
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
        label={purpose === "invite" ? tr("Institutional email", "E-mail institutionnel") : tr("Email", "E-mail")}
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
            {purpose === "invite" ? tr("Use your @saintjeaningenieur.org address.", "Utilisez votre adresse @saintjeaningenieur.org.") : tr("Enter a valid email address.", "Saisissez une adresse e-mail valide.")}
          </Text>
        </View>
      )}

      <GlassCard icon="shield-checkmark-outline" title={copy.cardTitle} text={copy.cardText} />

      <GradientButton label={busy ? tr("Sending…", "Envoi en cours…") : copy.action} icon="paper-plane-outline" disabled={busy || !ready} onPress={submit} />
      <TextLink onPress={() => navigation.navigate("SignIn")}>{tr("Already have an account? Sign in", "Vous avez déjà un compte ? Se connecter")}</TextLink>
    </AuthScreen>
  );
}
