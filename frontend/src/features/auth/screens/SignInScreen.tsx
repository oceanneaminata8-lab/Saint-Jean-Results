// UC1 Log in (FR1). Soft glass design; the fields carry autofill hints so the
// phone's password manager (Google Password Manager, Samsung Pass, browser)
// suggests the saved institutional email and password and offers to save them.
import React, { useEffect, useRef, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../../core/auth/AuthContext";
import { loadRememberedEmail } from "../../../core/auth/tokenStorage";
import { useAction } from "../../../core/hooks/useApi";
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

const TEST_ACCOUNTS = [
  ["Student · L3", "amina.ndi@saintjeaningenieur.org", "Student123!"],
  ["Student · L2", "brice.nkoulou@saintjeaningenieur.org", "Student123!"],
  ["Teacher", "paul.meka@saintjeaningenieur.org", "Teacher123!"],
  ["Results Officer", "results@saintjeaningenieur.org", "Officer123!"],
  ["Course Administrator", "courses@saintjeaningenieur.org", "Course123!"],
  ["Administrator", "admin@saintjeaningenieur.org", "Admin123!"],
];

export function SignInScreen({ navigation, route }: ScreenProps<"SignIn">) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showTest, setShowTest] = useState(false);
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
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
            <View style={s.topBar}>
              {navigation.canGoBack() ? <GlassIconButton icon="chevron-back" label="Back" onPress={() => navigation.goBack()} /> : <View />}
            </View>

            <View style={s.column}>
              <View style={s.logoTile}>
                <View style={s.logoInner}>
                  <Image
                    source={require("../../../../assets/saint-jean-logo.png")}
                    accessibilityLabel="Saint Jean Ingénieur"
                    resizeMode="contain"
                    style={{ width: 150, height: 92 }}
                  />
                </View>
              </View>

              <View style={{ alignItems: "center", gap: 10 }}>
                <Text style={s.title}>Welcome Back</Text>
                <Text style={s.subtitle}>Sign in to continue</Text>
              </View>

              {!!info && <GlassNotice text={info} onDismiss={() => setInfo("")} />}
              {!!error && <GlassNotice tone="error" text={error} onDismiss={() => setError("")} />}

              <View style={{ gap: 16 }}>
                <GlassField
                  icon="person-outline"
                  label="Institutional email"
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
                  label="Password"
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
                <Checkbox checked={remember} onChange={setRemember} label="Remember Me" />
                <Pressable accessibilityRole="link" hitSlop={8} onPress={() => navigation.navigate("RequestCode", { purpose: "reset" })}>
                  <Text style={s.link}>Forgot Password?</Text>
                </Pressable>
              </View>

              <GradientButton label={busy ? "Signing in…" : "Login"} busy={busy} disabled={busy || !ready} onPress={submit} />

              <Divider label="OR GET STARTED" />

              <View style={s.tiles}>
                <GlassTile icon="person-add-outline" label="Create student account" onPress={() => navigation.navigate("RequestCode", { purpose: "register" })} />
                <GlassTile icon="mail-unread-outline" label="Staff invitation" color="#5B5BD6" onPress={() => navigation.navigate("RequestCode", { purpose: "invite" })} />
                {__DEV__ && <GlassTile icon="flask-outline" label="Test accounts" color="#1D7A46" onPress={() => setShowTest(!showTest)} />}
              </View>

              {__DEV__ && showTest && (
                <View style={s.testCard}>
                  <Text style={s.testTitle}>Fictional test accounts · tap one to fill the form</Text>
                  {TEST_ACCOUNTS.map(([label, address, pw]) => (
                    <Pressable
                      key={address}
                      onPress={() => {
                        setEmail(address);
                        setPassword(pw);
                        setShowTest(false);
                      }}
                      style={({ pressed }) => [s.testRow, pressed && { opacity: 0.7 }]}
                    >
                      <Text style={s.testLabel}>{label}</Text>
                      <Text style={s.testEmail} numberOfLines={1}>
                        {address}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <Text style={s.footer}>RESULTS  •  PROGRAMME  •  RANK</Text>
            </View>

            <View style={s.corner} pointerEvents="none">
              <Text style={s.cornerText}>{"SAINT\nJEAN\nINGÉNIEUR"}</Text>
              <View style={s.cornerDash} />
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
  logoTile: {
    alignSelf: "center",
    width: 196,
    height: 196,
    borderRadius: 58,
    padding: 10,
    backgroundColor: "rgba(255,255,255,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.95)",
    boxShadow: "0 22px 44px rgba(58,86,160,0.18), inset 0 2px 4px rgba(255,255,255,0.95)",
  },
  logoInner: {
    flex: 1,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.6)",
    boxShadow: "inset 0 -6px 14px rgba(120,150,220,0.18)",
  },
  title: { fontSize: 38, fontWeight: "800", color: glass.ink, letterSpacing: -0.8, textAlign: "center" },
  subtitle: { fontSize: 15, letterSpacing: 4.5, color: glass.text, textAlign: "center" },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" },
  link: { fontSize: 15, fontWeight: "600", color: glass.link },
  tiles: { flexDirection: "row", justifyContent: "center", gap: 22, flexWrap: "wrap" },
  testCard: {
    gap: 4,
    padding: 14,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.65)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.95)",
    boxShadow: "0 8px 20px rgba(58,86,160,0.12)",
  },
  testTitle: { fontSize: 12, color: glass.muted, marginBottom: 4 },
  testRow: { paddingVertical: 8, gap: 1 },
  testLabel: { fontSize: 14, fontWeight: "700", color: glass.ink },
  testEmail: { fontSize: 13, color: glass.link },
  footer: { textAlign: "center", fontSize: 12, letterSpacing: 3.5, color: glass.text, fontWeight: "600", marginTop: 6 },
  corner: { alignSelf: "flex-end", marginTop: 18, gap: 8, maxWidth: 120 },
  cornerText: { fontSize: 11, lineHeight: 18, letterSpacing: 3, color: glass.text },
  cornerDash: { width: 28, height: 2, backgroundColor: glass.text, borderRadius: 1 },
});
