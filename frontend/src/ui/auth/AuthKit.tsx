// Soft "glass" visual kit of the authentication screens: decorative
// background, frosted inputs, gradient call-to-action, checkbox and tiles.
import React, { forwardRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export const glass = {
  ink: "#0B1533",
  text: "#33415F",
  muted: "#6A7894",
  blue: "#1E5BFF",
  link: "#1450F0",
  line: "#9DB0D6",
  danger: "#C62828",
  success: "#1D7A46",
};

// ── Background: soft gradient with large frosted circles at the edges ────────
function Orb({ size, style, ring = false }: { size: number; style: ViewStyle; ring?: boolean }) {
  return (
    <View pointerEvents="none" style={[{ position: "absolute", width: size, height: size }, style]}>
      {ring && <View style={[StyleSheet.absoluteFill, s.ring, { borderRadius: size / 2 }]} />}
      <LinearGradient
        colors={["#FFFFFF", "#E4ECFD", "#C9D8FA"]}
        start={{ x: 0.15, y: 0.1 }}
        end={{ x: 0.9, y: 0.95 }}
        style={[ring ? { position: "absolute", top: 14, left: 14, right: 14, bottom: 14 } : StyleSheet.absoluteFill, { borderRadius: size / 2 }, s.orb]}
      />
    </View>
  );
}

export function AuthBackground({ children }: { children: React.ReactNode }) {
  return (
    <LinearGradient colors={["#F1F5FE", "#E8EEFC", "#E2E9FB"]} style={{ flex: 1 }}>
      <Orb size={340} ring style={{ top: -190, left: -170 }} />
      <Orb size={200} style={{ top: 150, right: -120 }} />
      <Orb size={300} ring style={{ bottom: -200, left: -160 }} />
      <Orb size={420} ring style={{ bottom: -300, right: -240 }} />
      {children}
    </LinearGradient>
  );
}

// ── Frosted field with a leading icon (and a show/hide toggle for passwords) ─
export type TextInputRef = React.ComponentRef<typeof TextInput>;
type GlassFieldProps = Omit<TextInputProps, "style"> & { icon: IconName; label: string; secure?: boolean; trailing?: React.ReactNode };

export const GlassField = forwardRef<TextInputRef, GlassFieldProps>(function GlassField(
  { icon, label, secure = false, trailing, ...input },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={[s.field, focused && s.fieldFocused]}>
      <Ionicons name={icon} size={24} color={focused ? glass.blue : glass.text} />
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={glass.muted}
        secureTextEntry={secure && !visible}
        autoCapitalize="none"
        autoCorrect={false}
        importantForAutofill="yes"
        {...input}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={s.input}
      />
      {trailing}
      {secure && (
        <Pressable accessibilityRole="button" accessibilityLabel={visible ? "Hide password" : "Show password"} hitSlop={12} onPress={() => setVisible(!visible)}>
          <Ionicons name={visible ? "eye-outline" : "eye-off-outline"} size={24} color={glass.text} />
        </Pressable>
      )}
    </View>
  );
});

// ── Gradient pill button with a round arrow badge ───────────────────────────
export function GradientButton({ label, onPress, disabled = false, busy = false, icon = "arrow-forward" }: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean; icon?: IconName }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.ctaShadow, { opacity: disabled ? 0.55 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }]}
    >
      <LinearGradient colors={["#3B82FF", "#1F55F0", "#3B3FDB"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.cta}>
        <View style={s.ctaGloss} />
        <Text style={s.ctaText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {label}
        </Text>
        <View style={s.ctaBadge}>
          <Ionicons name={icon} size={24} color="white" />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => onChange(!checked)} hitSlop={8} style={s.row}>
      {checked ? (
        <LinearGradient colors={["#3B82FF", "#1F55F0"]} style={[s.box, s.boxOn]}>
          <Ionicons name="checkmark" size={18} color="white" />
        </LinearGradient>
      ) : (
        <View style={[s.box, s.boxOff]} />
      )}
      <Text style={s.checkLabel}>{label}</Text>
    </Pressable>
  );
}

// Divider with spaced caps text: ──── OR CONTINUE WITH ────
export function Divider({ label }: { label: string }) {
  return (
    <View style={[s.row, { gap: 14, paddingHorizontal: 22 }]}>
      <View style={s.rule} />
      <Text style={s.spaced}>{label}</Text>
      <View style={s.rule} />
    </View>
  );
}

// Square frosted tile with an icon and a caption.
export function GlassTile({ icon, label, onPress, color = glass.blue }: { icon: IconName; label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [{ alignItems: "center", gap: 8, opacity: pressed ? 0.8 : 1 }]}>
      <View style={s.tile}>
        <Ionicons name={icon} size={30} color={color} />
      </View>
      <Text style={s.tileLabel}>{label}</Text>
    </Pressable>
  );
}

// Round frosted icon button (top corners).
export function GlassIconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [s.iconButton, { opacity: pressed ? 0.8 : 1 }]}>
      <Ionicons name={icon} size={24} color={glass.ink} />
    </Pressable>
  );
}

export function StrengthMeter({ score, label }: { score: number; label: string }) {
  const tone = ["#C62828", "#E5732D", "#E3B021", "#3B82FF", "#1D7A46"][score];
  return (
    <View style={{ gap: 6 }}>
      <View style={[s.row, { gap: 6 }]}>
        {[1, 2, 3, 4].map((i) => (
          <View key={i} style={[s.bar, { backgroundColor: i <= score ? tone : "rgba(120,140,180,0.25)" }]} />
        ))}
      </View>
      {!!label && <Text style={{ fontSize: 13, fontWeight: "600", color: tone }}>{label}</Text>}
    </View>
  );
}

export function GlassNotice({ text, onDismiss, tone = "info" }: { text: string; onDismiss?: () => void; tone?: "info" | "error" }) {
  return (
    <Pressable onPress={onDismiss} accessibilityRole="alert" style={[s.notice, tone === "error" && { borderColor: "rgba(198,40,40,0.35)" }]}>
      <Ionicons name={tone === "error" ? "alert-circle-outline" : "information-circle-outline"} size={22} color={tone === "error" ? glass.danger : glass.blue} />
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, color: glass.ink }}>{text}</Text>
      {onDismiss && <Ionicons name="close" size={18} color={glass.muted} />}
    </Pressable>
  );
}

const frost = {
  backgroundColor: "rgba(255,255,255,0.55)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.95)",
  boxShadow: "0 8px 20px rgba(58,86,160,0.12), inset 0 1px 0 rgba(255,255,255,0.9)",
} as const;

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  orb: { boxShadow: "0 18px 40px rgba(70,110,220,0.18), inset 0 2px 6px rgba(255,255,255,0.9)" },
  ring: { borderWidth: 10, borderColor: "rgba(84,130,245,0.30)" },
  field: { ...frost, flexDirection: "row", alignItems: "center", gap: 16, borderRadius: 22, minHeight: 62, paddingHorizontal: 22 },
  fieldFocused: { borderColor: "rgba(30,91,255,0.45)", backgroundColor: "rgba(255,255,255,0.75)" },
  input: { flex: 1, minWidth: 0, fontSize: 16, color: glass.ink, paddingVertical: 16 },
  ctaShadow: { borderRadius: 32, boxShadow: "0 12px 26px rgba(37,87,240,0.38)" },
  cta: { minHeight: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.35)" },
  ctaGloss: { position: "absolute", top: 0, left: 0, right: 0, height: "50%", backgroundColor: "rgba(255,255,255,0.12)" },
  // Side padding reserves room for the arrow badge so it never covers the label.
  ctaText: { color: "white", fontSize: 19, fontWeight: "700", letterSpacing: 0.3, paddingHorizontal: 60, textAlign: "center" },
  ctaBadge: {
    position: "absolute",
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  box: { width: 26, height: 26, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  boxOn: { boxShadow: "0 4px 10px rgba(37,87,240,0.35)" },
  boxOff: { ...frost, borderColor: glass.line },
  checkLabel: { marginLeft: 12, fontSize: 15, color: glass.ink },
  rule: { flex: 1, height: 1, backgroundColor: glass.line },
  spaced: { fontSize: 12, letterSpacing: 3, color: glass.text, fontWeight: "600" },
  tile: { ...frost, width: 70, height: 70, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  tileLabel: { fontSize: 12, fontWeight: "600", color: glass.text, textAlign: "center", maxWidth: 96 },
  iconButton: { ...frost, width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  bar: { flex: 1, height: 6, borderRadius: 3 },
  notice: { ...frost, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, padding: 14 },
});
