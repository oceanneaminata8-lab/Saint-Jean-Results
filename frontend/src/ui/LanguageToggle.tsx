// EN · FR switch for the screens shown before sign-in (signed-in users switch in their profile).
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLang, type Lang } from "../core/i18n/i18n";

export function LanguageToggle({ onDark = false }: { onDark?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <View style={[s.wrap, onDark && s.wrapDark]} accessibilityRole="radiogroup" accessibilityLabel={lang === "fr" ? "Langue" : "Language"}>
      {(["en", "fr"] as Lang[]).map((l) => {
        const on = l === lang;
        return (
          <Pressable
            key={l}
            onPress={() => setLang(l)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={l === "en" ? "English" : "Français"}
            hitSlop={6}
            style={[s.item, on && s.itemOn]}
          >
            <Text style={[s.text, on && s.textOn]}>{l.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: "row", padding: 3, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.75)", borderWidth: 1, borderColor: "rgba(30,79,214,0.25)" },
  wrapDark: { backgroundColor: "rgba(255,255,255,0.18)", borderColor: "rgba(255,255,255,0.35)" },
  item: { minWidth: 40, minHeight: 32, paddingHorizontal: 10, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  itemOn: { backgroundColor: "#1E4FD6" },
  text: { fontSize: 12, fontWeight: "800", color: "#1E4FD6", letterSpacing: 0.5 },
  textOn: { color: "#FFFFFF" },
});
