// "Use a strong password" panel that opens under the password field as soon as
// it is touched (like the phone's own password managers), and the confirmation
// card shown once the suggestion is in use. The password is generated on the
// phone with the secure random generator and never leaves it.
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { glass } from "./AuthKit";
import { tr, useLang } from "../../core/i18n/i18n";

const mono = Platform.select({ android: "monospace", ios: "Menlo", default: "ui-monospace, Menlo, Consolas, monospace" });

function useAppear() {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [t]);
  return {
    opacity: t,
    transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) }],
  };
}

export function PasswordSuggestion({ value, onUse, onRefresh }: { value: string; onUse: () => void; onRefresh: () => void }) {
  useLang();
  const appear = useAppear();
  return (
    <Animated.View style={[s.panel, appear]} accessibilityRole="summary">
      <View style={s.caret} />
      <View style={s.header}>
        <View style={s.keyTile}>
          <Ionicons name="key" size={18} color="white" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{tr("Use a strong password", "Utilisez un mot de passe fort")}</Text>
          <Text style={s.sub}>{tr("Created on this phone · never sent anywhere", "Créé sur ce téléphone · jamais envoyé ailleurs")}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("Suggest another password", "Suggérer un autre mot de passe")} hitSlop={10} onPress={onRefresh} style={({ pressed }) => [s.round, pressed && s.roundPressed]}>
          <Ionicons name="refresh" size={18} color={glass.blue} />
        </Pressable>
      </View>
      <Text selectable style={s.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} accessibilityLabel={tr(`Suggested password ${value.split("").join(" ")}`, `Mot de passe suggéré ${value.split("").join(" ")}`)}>
        {value}
      </Text>
      <Pressable accessibilityRole="button" onPress={onUse} style={({ pressed }) => [s.use, pressed && s.usePressed]}>
        <Ionicons name="sparkles" size={18} color="white" />
        <Text style={s.useText}>{tr("Use this password", "Utiliser ce mot de passe")}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function PasswordInUse({ value, onDiscard }: { value: string; onDiscard: () => void }) {
  useLang();
  const appear = useAppear();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <Animated.View style={[s.inUse, appear]}>
      <View style={s.header}>
        <View style={[s.keyTile, { backgroundColor: glass.success }]}>
          <Ionicons name="shield-checkmark" size={18} color="white" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{tr("Strong password in use", "Mot de passe fort sélectionné")}</Text>
          <Text style={s.sub}>{tr("Save it in your password manager before you continue.", "Enregistrez-le dans votre gestionnaire de mots de passe avant de continuer.")}</Text>
        </View>
      </View>
      <Text selectable style={[s.value, { marginTop: 4 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {value}
      </Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable
          accessibilityRole="button"
          onPress={async () => {
            await Clipboard.setStringAsync(value);
            setCopied(true);
          }}
          style={({ pressed }) => [s.chip, copied && s.chipDone, pressed && s.chipPressed]}
        >
          <Ionicons name={copied ? "checkmark" : "copy-outline"} size={16} color={copied ? glass.success : glass.blue} />
          <Text style={[s.chipText, copied && { color: glass.success }]}>{copied ? tr("Copied", "Copié") : tr("Copy", "Copier")}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onDiscard} style={({ pressed }) => [s.chip, pressed && s.chipPressed]}>
          <Ionicons name="create-outline" size={16} color={glass.blue} />
          <Text style={s.chipText}>{tr("Choose my own", "Choisir le mien")}</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

// Live checklist of the server rule.
export function PasswordRules({ value }: { value: string }) {
  useLang();
  const rules = [
    { ok: value.length >= 8, text: tr("8 characters", "8 caractères") },
    { ok: /[a-z]/i.test(value), text: tr("a letter", "une lettre") },
    { ok: /\d/.test(value), text: tr("a number", "un chiffre") },
  ];
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityLabel={tr("Password rules", "Règles du mot de passe")}>
      {rules.map((r) => (
        <View key={r.text} style={[s.rule, r.ok && s.ruleOk]}>
          <Ionicons name={r.ok ? "checkmark-circle" : "ellipse-outline"} size={15} color={r.ok ? glass.success : glass.muted} />
          <Text style={[s.ruleText, r.ok && { color: glass.success }]}>{r.text}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  panel: {
    marginTop: -6,
    gap: 12,
    padding: 16,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: "rgba(30,91,255,0.22)",
    boxShadow: "0 18px 40px rgba(30,70,170,0.20), inset 0 1px 0 rgba(255,255,255,1)",
  },
  caret: {
    position: "absolute",
    top: -7,
    left: 34,
    width: 14,
    height: 14,
    transform: [{ rotate: "45deg" }],
    backgroundColor: "rgba(255,255,255,0.96)",
    borderLeftWidth: 1,
    borderTopWidth: 1,
    borderColor: "rgba(30,91,255,0.22)",
  },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  keyTile: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: glass.blue },
  title: { fontSize: 15, fontWeight: "700", color: glass.ink },
  sub: { fontSize: 12.5, lineHeight: 17, color: glass.muted },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(231,239,255,0.95)" },
  roundPressed: { backgroundColor: "rgba(210,228,255,0.98)", transform: [{ scale: 0.9 }], boxShadow: "0 0 0 4px rgba(30,91,255,0.12), 0 8px 18px rgba(30,91,255,0.18)" },
  value: {
    fontSize: 21,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: glass.ink,
    textAlign: "center",
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: "rgba(238,243,255,0.9)",
    overflow: "hidden",
    fontFamily: mono,
  },
  use: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", minHeight: 48, borderRadius: 24, backgroundColor: glass.blue, boxShadow: "0 8px 18px rgba(30,91,255,0.3)" },
  usePressed: { backgroundColor: "#3478F6", transform: [{ scale: 0.975 }], boxShadow: "0 0 0 4px rgba(30,91,255,0.16), 0 12px 24px rgba(30,91,255,0.42)" },
  useText: { color: "white", fontSize: 16, fontWeight: "700" },
  inUse: {
    gap: 10,
    padding: 16,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.8)",
    borderWidth: 1,
    borderColor: "rgba(29,122,70,0.25)",
    boxShadow: "0 10px 24px rgba(29,122,70,0.10)",
  },
  chip: { flexDirection: "row", gap: 6, alignItems: "center", paddingHorizontal: 14, minHeight: 38, borderRadius: 19, backgroundColor: "rgba(231,239,255,0.95)" },
  chipPressed: { backgroundColor: "rgba(215,230,255,0.98)", transform: [{ scale: 0.97 }], boxShadow: "0 0 0 3px rgba(30,91,255,0.1), 0 8px 16px rgba(30,91,255,0.16)" },
  chipDone: { backgroundColor: "rgba(223,245,231,0.95)" },
  chipText: { fontSize: 14, fontWeight: "600", color: glass.blue },
  rule: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.6)" },
  ruleOk: { backgroundColor: "rgba(223,245,231,0.85)" },
  ruleText: { fontSize: 13, color: glass.text, fontWeight: "500" },
});
