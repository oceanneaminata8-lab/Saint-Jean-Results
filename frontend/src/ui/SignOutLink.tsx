import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../core/auth/AuthContext";
import { tr, useLang } from "../core/i18n/i18n";

// Last item of every account-settings screen.
export function SignOutLink() {
  useLang();
  const { signOut } = useAuth();
  return (
    <Pressable onPress={() => void signOut()} hitSlop={8} accessibilityRole="button" style={s.row}>
      <Ionicons name="log-out-outline" size={16} color="#B0364A" />
      <Text style={s.text}>{tr("Sign out", "Se déconnecter")}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 16, marginTop: 4 },
  text: { fontSize: 14, fontWeight: "700", color: "#B0364A" },
});
