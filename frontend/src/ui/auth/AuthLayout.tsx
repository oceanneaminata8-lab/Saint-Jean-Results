// Shared layout of the liquid-glass authentication screens (create account,
// verification, staff invitation, password reset): background, back button,
// header badge, titles that scale to the screen, notices and content column.
import { tr, useLang } from "../../core/i18n/i18n";
import { LanguageToggle } from "../LanguageToggle";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { APP_NAME } from "../theme";
import { GlassIcon } from "../GlassIcon";
import { AuthBackground, GlassIconButton, GlassNotice, glass, type IconName } from "./AuthKit";

// Fades and lifts its children in once, on mount.
export function Reveal({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: object }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 520, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [t, delay]);
  return (
    <Animated.View style={[style, { opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

export function AuthScreen({
  icon,
  title,
  subtitle,
  onBack,
  info,
  onDismissInfo,
  error,
  onDismissError,
  children,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  onBack?: () => void;
  info?: string;
  onDismissInfo?: () => void;
  error?: string;
  onDismissError?: () => void;
  children: React.ReactNode;
}) {
  useLang();
  const { width } = useWindowDimensions();
  // Titles scale down on narrow phones so they never clip or wrap awkwardly.
  const titleSize = width < 360 ? 26 : width < 400 ? 29 : 32;
  return (
    <AuthBackground>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
            <View style={s.topBar}>
              {onBack ? <GlassIconButton icon="chevron-back" label={tr("Back", "Retour")} onPress={onBack} /> : <View />}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={s.brandText}>{APP_NAME}</Text>
                <LanguageToggle />
              </View>
            </View>
            <View style={s.column}>
              <Reveal style={{ alignItems: "center", gap: 18 }}>
                <View style={s.badge}>
                  <LinearGradient colors={["rgba(255,255,255,0.95)", "rgba(226,235,255,0.75)"]} style={s.badgeInner}>
                    <GlassIcon name={icon} size={64} active solid />
                  </LinearGradient>
                </View>
                <View style={{ alignItems: "center", gap: 8 }}>
                  <Text style={[s.title, { fontSize: titleSize, lineHeight: titleSize * 1.2 }]}>{title}</Text>
                  <Text style={s.subtitle}>{subtitle}</Text>
                </View>
              </Reveal>
              {!!info && <GlassNotice text={info} onDismiss={onDismissInfo} />}
              {!!error && <GlassNotice tone="error" text={error} onDismiss={onDismissError} />}
              <Reveal delay={120} style={{ gap: 16 }}>
                {children}
              </Reveal>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AuthBackground>
  );
}

// Frosted information card with an icon, a title and readable body text.
export function GlassCard({ icon, title, text, tone = "info", children }: { icon: IconName; title: string; text?: string; tone?: "info" | "dev"; children?: React.ReactNode }) {
  const iconTone = tone === "dev" ? "green" : "blue";
  return (
    <View style={[s.card, tone === "dev" && { borderColor: "rgba(29,122,70,0.25)" }]}>
      <GlassIcon name={icon} size={40} tone={iconTone} solid />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.cardTitle}>{title}</Text>
        {!!text && <Text style={s.cardText}>{text}</Text>}
        {children}
      </View>
    </View>
  );
}

// Frosted secondary button (outline glass pill).
export function GlassButton({ label, icon, onPress, disabled = false }: { label: string; icon: IconName; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.secondary, pressed && s.secondaryPressed, { opacity: disabled ? 0.5 : 1 }]}
    >
      <GlassIcon name={icon} size={32} solid />
      <Text style={s.secondaryText}>{label}</Text>
    </Pressable>
  );
}

export function TextLink({ children, onPress }: { children: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [s.textLinkPress, pressed && s.textLinkPressed]}
    >
      <Text style={s.link}>{children}</Text>
    </Pressable>
  );
}

// Six frosted cells for the one-time code; the hidden input keeps SMS/email
// code autofill (one-time-code) working.
export function GlassCodeInput({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  useLang();
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = React.useState(false);
  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel={tr("Enter verification code", "Saisir le code de vérification")}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {Array.from({ length: 6 }, (_, i) => {
          const active = focused && value.length === i && i < 6;
          const filled = !!value[i];
          return (
            <View key={i} style={[s.cell, active && s.cellActive, filled && s.cellFilled]}>
              <Text style={s.digit}>{value[i] || ""}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        accessibilityLabel={tr("Six digit verification code", "Code de vérification à six chiffres")}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        selectionColor={glass.blue}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={s.hidden}
      />
    </Pressable>
  );
}

const frost = {
  backgroundColor: "rgba(255,255,255,0.58)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.95)",
  boxShadow: "0 8px 20px rgba(58,86,160,0.12), inset 0 1px 0 rgba(255,255,255,0.9)",
} as const;

const s = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 22, paddingBottom: 40 },
  topBar: { paddingTop: 8, minHeight: 60, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brandText: { color: glass.blue, fontSize: 12, fontWeight: "800", letterSpacing: 0.3 },
  column: { width: "100%", maxWidth: 440, alignSelf: "center", gap: 20 },
  badge: { ...frost, width: 108, height: 108, borderRadius: 34, padding: 8, boxShadow: "0 18px 36px rgba(58,86,160,0.18), inset 0 2px 4px rgba(255,255,255,0.95)" },
  badgeInner: { flex: 1, borderRadius: 27, alignItems: "center", justifyContent: "center" },
  title: { fontWeight: "800", color: glass.ink, letterSpacing: -0.5, textAlign: "center" },
  subtitle: { fontSize: 15, lineHeight: 22, color: glass.text, textAlign: "center", maxWidth: 340 },
  card: { ...frost, flexDirection: "row", gap: 14, padding: 16, borderRadius: 20 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: glass.ink },
  cardText: { fontSize: 14, lineHeight: 20, color: glass.text },
  secondary: { ...frost, flexDirection: "row", gap: 10, minHeight: 58, borderRadius: 29, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  secondaryPressed: { backgroundColor: "rgba(224,236,255,0.96)", borderColor: "rgba(30,91,255,0.32)", transform: [{ scale: 0.98 }], boxShadow: "0 0 0 4px rgba(30,91,255,0.1), 0 10px 22px rgba(30,91,255,0.18)" },
  secondaryText: { fontSize: 16, fontWeight: "600", color: glass.blue },
  textLinkPress: { alignSelf: "center", paddingVertical: 4, paddingHorizontal: 8, borderRadius: 12 },
  textLinkPressed: { backgroundColor: "rgba(30,91,255,0.1)", transform: [{ scale: 0.98 }], boxShadow: "0 0 0 3px rgba(30,91,255,0.08)" },
  link: { fontSize: 15, fontWeight: "600", color: glass.link, textAlign: "center" },
  cell: { ...frost, flex: 1, height: 60, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  cellActive: { borderColor: "rgba(30,91,255,0.72)", borderWidth: 2, backgroundColor: "rgba(255,255,255,0.94)", boxShadow: "0 0 0 4px rgba(30,91,255,0.12), 0 8px 16px rgba(30,91,255,0.14)" },
  cellFilled: { backgroundColor: "rgba(255,255,255,0.8)" },
  digit: { fontSize: 26, fontWeight: "700", color: glass.ink },
  hidden: { position: "absolute", width: 1, height: 1, opacity: 0 },
});
