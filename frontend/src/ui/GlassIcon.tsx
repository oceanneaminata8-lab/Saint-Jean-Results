// Liquid-glass icon tile: a frosted, softly lit rounded square with a glossy
// top edge and a tinted glyph. Used for headings, tabs, list rows and heroes.
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { IconName } from "./ui";

export type GlassTone = "blue" | "green" | "amber" | "rose" | "violet" | "slate" | "onDark";

const TONES: Record<GlassTone, { fill: [string, string]; glyph: string; border: string; shadow: string }> = {
  blue: { fill: ["#FFFFFF", "#DCE8FF"], glyph: "#1E5BFF", border: "rgba(120,160,255,0.55)", shadow: "rgba(30,91,255,0.22)" },
  green: { fill: ["#FFFFFF", "#D9F4E4"], glyph: "#1D7A46", border: "rgba(90,200,140,0.55)", shadow: "rgba(29,122,70,0.20)" },
  amber: { fill: ["#FFFFFF", "#FFEBC2"], glyph: "#B26A00", border: "rgba(255,190,80,0.6)", shadow: "rgba(178,106,0,0.20)" },
  rose: { fill: ["#FFFFFF", "#FFE0E4"], glyph: "#C62850", border: "rgba(255,130,150,0.55)", shadow: "rgba(198,40,80,0.20)" },
  violet: { fill: ["#FFFFFF", "#E7DEFF"], glyph: "#5B3FD6", border: "rgba(150,120,255,0.55)", shadow: "rgba(91,63,214,0.22)" },
  slate: { fill: ["#FFFFFF", "#E4EAF5"], glyph: "#33415F", border: "rgba(150,165,195,0.55)", shadow: "rgba(51,65,95,0.16)" },
  onDark: { fill: ["rgba(255,255,255,0.34)", "rgba(255,255,255,0.12)"], glyph: "#FFFFFF", border: "rgba(255,255,255,0.45)", shadow: "rgba(0,0,0,0.18)" },
};

// Solid variant: saturated gradient with a white glyph, for icons that must stand out.
const SOLID: Partial<Record<GlassTone, [string, string, string]>> = {
  blue: ["#3F7DFF", "#1E5BFF", "#1440C8"],
  violet: ["#7C5CF0", "#6A45E0", "#4A2BB8"],
  green: ["#4CCB8A", "#1D7A46", "#14582F"],
  rose: ["#FF7A92", "#D23A5E", "#A22545"],
};

export function GlassIcon({ name, size = 40, tone = "blue", active = false, solid = false }: { name: IconName; size?: number; tone?: GlassTone; active?: boolean; solid?: boolean }) {
  const t = TONES[tone];
  const strong = solid ? SOLID[tone] : undefined;
  const radius = Math.round(size * 0.34);
  return (
    <View
      style={[
        s.tile,
        { width: size, height: size, borderRadius: radius, borderColor: strong ? "rgba(255,255,255,0.7)" : t.border, boxShadow: `0 ${Math.round(size * 0.14)}px ${Math.round(size * 0.34)}px ${strong ? t.glyph + "66" : t.shadow}` },
        active && { borderColor: t.glyph, boxShadow: `0 0 0 3px ${t.shadow}, 0 ${Math.round(size * 0.18)}px ${Math.round(size * 0.38)}px ${t.shadow}` },
      ]}
    >
      <LinearGradient colors={strong ?? t.fill} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
      {/* glossy highlight along the top edge */}
      <View pointerEvents="none" style={[s.gloss, { borderTopLeftRadius: radius, borderTopRightRadius: radius, height: size * 0.46 }, strong && { backgroundColor: "rgba(255,255,255,0.16)" }]} />
      <Ionicons name={name} size={Math.round(size * (strong ? 0.54 : 0.5))} color={strong ? "#FFFFFF" : t.glyph} />
    </View>
  );
}

const s = StyleSheet.create({
  tile: { alignItems: "center", justifyContent: "center", borderWidth: 1, overflow: "hidden" },
  gloss: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: "rgba(255,255,255,0.45)" },
});
