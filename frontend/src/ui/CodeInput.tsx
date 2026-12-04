// Six-digit verification code input (FR3).
import React, { useRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors } from "./theme";

export function CodeInput({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel="Enter verification code">
      <View style={{ flexDirection: "row", gap: 8 }}>
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} style={[styles.cell, value.length === i && styles.active]}>
            <Text style={styles.number}>{value[i] || ""}</Text>
          </View>
        ))}
      </View>
      <TextInput
        ref={ref}
        accessibilityLabel="Six digit verification code"
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    height: 54,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#D9E6FF",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  active: { borderColor: colors.blue, borderWidth: 2 },
  number: { fontSize: 24, fontWeight: "600", color: colors.ink },
  hidden: { position: "absolute", width: 1, height: 1, opacity: 0 },
});
