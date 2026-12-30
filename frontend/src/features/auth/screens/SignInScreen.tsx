// UC1 Log in (FR1). Soft glass design; the fields carry autofill hints so the
// phone's password manager (Google Password Manager, Samsung Pass, browser)
// suggests the saved institutional email and password and offers to save them.
import React, { useEffect, useRef, useState } from "react";
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../../core/auth/AuthContext";
import { loadRememberedEmail } from "../../../core/auth/tokenStorage";
import { useAction } from "../../../core/hooks/useApi";
import { APP_NAME } from "../../../ui/theme";
import { GlassIcon } from "../../../ui/GlassIcon";
import { LanguageToggle } from "../../../ui/LanguageToggle";
import { tr, useLang } from "../../../core/i18n/i18n";
import {
  AuthBackground,
  Checkbox,
  Divider,
  GlassField,
  GlassIconButton,
  GlassNotice,
  GlassTile,
  GradientButton,
  glass,
  type TextInputRef,
} from "../../../ui/auth/AuthKit";
import type { ScreenProps } from "../../../app/navigation/types";

export function SignInScreen({ navigation, route }: ScreenProps<"SignIn">) {
  useLang();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [info, setInfo] = useState(route.params?.notice ?? "");
  const passwordRef = useRef<TextInputRef>(null);
  const { busy, notice: error, setNotice: setError, run } = useAction();

  useEffect(() => {
    loadRememberedEmail().then((saved) => saved && setEmail((current) => current || saved));
  }, []);
  useEffect(() => setInfo(route.params?.notice ?? ""), [route.params?.notice]);

  const ready = !!email.trim() && !!password;
  const submit = () => ready && !busy && run(() => signIn(email, password, remember));

  return (
    <AuthBackground>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
            <View style={s.topBar}>
              {navigation.canGoBack() ? <GlassIconButton icon="chevron-back" label={tr("Back", "Retour")} onPress={() => navigation.goBack()} /> : <View />}
              <LanguageToggle />
            </View>

            <View style={s.column}>
              <View style={s.brandBlock}>
                <View style={s.logoTile}>
                  <View style={s.logoInner}>
                    <Image
                      source={require("../../../../assets/saint-jean-logo.png")}
                      accessibilityLabel={tr(`${APP_NAME} institutional logo`, `Logo institutionnel de ${APP_NAME}`)}
                      resizeMode="contain"
                      style={{ width: 150, height: 92 }}
                    />
                  </View>
                  <LinearGradient colors={["#63B5FF", "#2869E8", "#1848BD"]} style={s.logoSeal}>
                    <Ionicons name="school" size={17} color="white" />
                  </LinearGradient>
                </View>
                <Text style={s.brandName}>{APP_NAME}</Text>
                <Text style={s.brandCaption}>{tr("OFFICIAL ACADEMIC PORTAL", "PORTAIL ACADÉMIQUE OFFICIEL")}</Text>
              </View>

              <View style={{ alignItems: "center", gap: 10 }}>
                <Text style={s.title}>{tr("Welcome back", "Bienvenue")}</Text>
                <Text style={s.subtitle}>{tr("Sign in to your academic account", "Connectez-vous à votre compte académique")}</Text>
              </View>

              {!!info && <GlassNotice text={info} onDismiss={() => setInfo("")} />}
              {!!error && <GlassNotice tone="error" text={error} onDismiss={() => setError("")} />}

              <View style={{ gap: 16 }}>
                <GlassField
                  icon="person-outline"
                  label={tr("Institutional email", "E-mail institutionnel")}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="username"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />
                <GlassField
                  ref={passwordRef}
                  icon="lock-closed-outline"
                  label={tr("Password", "Mot de passe")}
                  secure
                  value={password}
                  onChangeText={setPassword}
                  autoComplete="current-password"
                  textContentType="password"
                  returnKeyType="go"
                  onSubmitEditing={submit}
                />
              </View>

              <View style={s.between}>
                <Checkbox checked={remember} onChange={setRemember} label={tr("Remember me", "Se souvenir de moi")} />
                <Pressable accessibilityRole="link" hitSlop={8} onPress={() => navigation.navigate("RequestCode", { purpose: "reset" })}>
                  <Text style={s.link}>{tr("Forgot password?", "Mot de passe oublié ?")}</Text>
                </Pressable>
              </View>

              <GradientButton label={busy ? tr("Signing in…", "Connexion en cours…") : tr("Sign in", "Se connecter")} busy={busy} disabled={busy || !ready} onPress={submit} />

              <Divider label={tr("OR GET STARTED", "OU COMMENCEZ ICI")} />

              <View style={s.tiles}>
                <GlassTile icon="person-add-outline" label={tr("Create student account", "Créer un compte étudiant")} onPress={() => navigation.navigate("RequestCode", { purpose: "register" })} />
                <GlassTile icon="mail-unread-outline" label={tr("Staff invitation", "Invitation du personnel")} color="#5B5BD6" onPress={() => navigation.navigate("RequestCode", { purpose: "invite" })} />
              </View>

              <View style={s.credit}>
                <GlassIcon name="people" size={36} solid />
                <Text style={s.creditLine}>{tr("BUILT FOR SAINT JEAN INGENIEUR STUDENTS", "CONÇU POUR LES ÉTUDIANTS DE SAINT JEAN INGÉNIEUR")}</Text>
                <Text style={s.creditBy}>{tr("BY SJI STUDENTS", "PAR DES ÉTUDIANTS DE SJI")}</Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AuthBackground>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 36 },
  topBar: { flexDirection: "row", justifyContent: "space-between", paddingTop: 8, minHeight: 56 },
  column: { width: "100%", maxWidth: 440, alignSelf: "center", gap: 22 },
  brandBlock: { alignItems: "center", gap: 8 },
  logoTile: {
    alignSelf: "center",
    width: 158,
    height: 132,
    borderRadius: 40,
    padding: 9,
    backgroundColor: "rgba(255,255,255,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.95)",
    boxShadow: "0 20px 42px rgba(58,86,160,0.2), 0 0 0 7px rgba(255,255,255,0.18), inset 0 2px 4px rgba(255,255,255,0.98)",
  },
  logoInner: {
    flex: 1,
    borderRadius: 31,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.78)",
    boxShadow: "inset 0 -6px 14px rgba(120,150,220,0.16), inset 0 1px 0 rgba(255,255,255,0.98)",
  },
  logoSeal: { position: "absolute", right: -7, top: -7, width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "rgba(255,255,255,0.92)", boxShadow: "0 6px 14px rgba(30,91,255,0.3)" },
  brandName: { color: glass.ink, fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  brandCaption: { color: glass.blue, fontSize: 11, fontWeight: "800", letterSpacing: 2.3 },
  title: { fontSize: 34, fontWeight: "800", color: glass.ink, letterSpacing: -0.8, textAlign: "center" },
  subtitle: { fontSize: 14, letterSpacing: 0.6, color: glass.text, textAlign: "center" },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" },
  link: { fontSize: 15, fontWeight: "600", color: glass.link },
  tiles: { flexDirection: "row", justifyContent: "center", gap: 22, flexWrap: "wrap" },
  credit: { alignItems: "center", gap: 6, marginTop: 8 },
  creditLine: { fontSize: 11, letterSpacing: 1.6, color: glass.text, fontWeight: "700", textAlign: "center" },
  creditBy: { fontSize: 15, letterSpacing: 3, color: glass.blue, fontWeight: "900", textAlign: "center" },
  footer: { textAlign: "center", fontSize: 12, letterSpacing: 3.5, color: glass.text, fontWeight: "600", marginTop: 6 },
});
