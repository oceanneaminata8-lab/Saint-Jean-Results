// Six-digit verification code input (FR3).
import React, { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors } from "./theme";
import { tr, useLang } from "../core/i18n/i18n";

export function CodeInput({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  useLang();
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel={tr("Enter verification code", "Saisir le code de vérification")}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} style={[styles.cell, !!value[i] && styles.filled, focused && value.length === i && i < 6 && styles.active]}>
            <Text style={styles.number}>{value[i] || ""}</Text>
          </View>
        ))}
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
        selectionColor={colors.blue}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    height: 54,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: "#D9E6FF",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  active: { borderColor: colors.blue, borderWidth: 2, backgroundColor: "rgba(255,255,255,0.98)", boxShadow: "0 0 0 4px rgba(24,91,221,0.12), 0 8px 16px rgba(24,91,221,0.14)" },
  filled: { backgroundColor: "rgba(255,255,255,0.92)", borderColor: "rgba(24,91,221,0.28)" },
  number: { fontSize: 24, fontWeight: "600", color: colors.ink },
  hidden: { position: "absolute", width: 1, height: 1, opacity: 0 },
});
