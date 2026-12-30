// Basic UI building blocks (NFR1: simple, consistent, readable on phones).
import React, { useState } from "react";
import { View, Text, Pressable, TextInput, StyleSheet, ActivityIndicator, Image, useWindowDimensions, type TextInputProps } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { GlassIcon } from "./GlassIcon";
import { colors } from "./theme";
import { tr, useLang } from "../core/i18n/i18n";

export { colors };
export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function Icon({ name, color = colors.blue, size = 20 }: { name: IconName; color?: string; size?: number }) {
  return <Ionicons name={name} color={color} size={size} />;
}

export function Card({ children, tone = "white" }: { children: React.ReactNode; tone?: "white" | "blue" | "yellow" | "soft" }) {
  const surfaces = {
    white: ["rgba(255,255,255,0.98)", "rgba(239,245,255,0.92)"],
    blue: ["#3981F5", "#185BDD", "#1648B9"],
    yellow: ["rgba(255,252,239,0.98)", "rgba(255,245,215,0.92)"],
    soft: ["rgba(255,255,255,0.92)", "rgba(225,237,255,0.88)"],
  } as const;
  return (
    <View style={[ui.cardShadow, tone === "blue" && ui.blueShadow]}>
      <LinearGradient
        colors={surfaces[tone]}
        start={{ x: 0.08, y: 0 }}
        end={{ x: 0.95, y: 1 }}
        style={[ui.cardSurface, tone === "blue" && ui.blueSurface, tone === "yellow" && ui.yellowSurface, tone === "soft" && ui.softSurface]}
      >
        {children}
      </LinearGradient>
    </View>
  );
}

export function Heading({ children, icon, white = false }: { children: React.ReactNode; icon?: IconName; white?: boolean }) {
  return (
    <View style={ui.row}>
      {icon && <GlassIcon name={icon} size={36} tone={white ? "onDark" : "blue"} solid={!white} />}
      <Text style={[ui.heading, white && { color: "white" }]}>{children}</Text>
    </View>
  );
}

export function Body({ children, small = false, white = false }: { children: React.ReactNode; small?: boolean; white?: boolean }) {
  return <Text style={[small ? ui.small : ui.body, white && { color: "#DCE8FF" }]}>{children}</Text>;
}

export function Section({ children }: { children: React.ReactNode }) {
  return <Text style={ui.section}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  secondary = false,
  icon = "arrow-forward",
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  icon?: IconName;
  disabled?: boolean;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      android_ripple={{ color: "rgba(255,255,255,0.24)", borderless: false }}
      style={({ pressed: active }) => [
        ui.button,
        secondary && ui.secondary,
        (active || pressed) && ui.buttonPressed,
        { opacity: disabled ? 0.45 : 1 },
      ]}
    >
      {/* The gradient is a background layer: the label sizes the button, so long labels wrap inside it. */}
      {!secondary && (
        <LinearGradient
          pointerEvents="none"
          colors={pressed ? ["#5A96FF", "#2B70F4", "#1C57D5"] : ["#3478F6", "#185BDD", "#1749BD"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={ui.buttonGradient}
        />
      )}
      {!secondary && <View pointerEvents="none" style={[ui.buttonGloss, pressed && ui.buttonGlossPressed]} />}
      <View style={ui.buttonIcon}>
        {secondary ? <GlassIcon name={icon} size={34} tone="blue" active={pressed} solid /> : <GlassIcon name={icon} size={32} tone="onDark" active={pressed} />}
      </View>
      <Text style={[ui.buttonText, secondary && { color: colors.blue }]}>{label}</Text>
    </Pressable>
  );
}

export function Link({ children, onPress }: { children: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      hitSlop={{ top: 11, bottom: 11, left: 8, right: 8 }} // 26 dp visible + 22 = 48 dp touch target
      style={({ pressed }) => [ui.linkPress, pressed && ui.linkPressed]}
    >
      <Text style={ui.link}>{children}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChange,
  secure = false,
  numeric = false,
  placeholder,
  multiline = false,
  email = false,
  editable = true,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  secure?: boolean;
  numeric?: boolean;
  placeholder?: string;
  multiline?: boolean;
  email?: boolean;
  editable?: boolean;
  autoComplete?: TextInputProps["autoComplete"];
}) {
  useLang();
  const [show, setShow] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      <Text style={[ui.label, focused && ui.labelFocused]}>{label}</Text>
      <View style={[ui.inputWrap, focused && ui.inputWrapFocused, !editable && ui.inputWrapDisabled]}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          secureTextEntry={secure && !show}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={numeric ? "decimal-pad" : email ? "email-address" : "default"}
          autoComplete={autoComplete ?? (email ? "email" : secure ? "current-password" : "off")}
          editable={editable}
          importantForAutofill={secure || email ? "yes" : "auto"}
          selectionColor={colors.blue}
          cursorColor={colors.blue}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={[ui.input, focused && ui.inputFocused, multiline && { minHeight: 90, textAlignVertical: "top" }]}
          multiline={multiline}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={show ? tr("Hide password", "Masquer le mot de passe") : tr("Show password", "Afficher le mot de passe")}
            onPress={() => setShow(!show)}
            hitSlop={8}
            style={({ pressed }) => [ui.passwordToggle, pressed && ui.passwordTogglePressed]}
          >
            <Icon name={show ? "eye-off-outline" : "eye-outline"} color={colors.muted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function Info({ title, text, yellow = false }: { title: string; text: string; yellow?: boolean }) {
  return (
    <Card tone={yellow ? "yellow" : "soft"}>
      <Heading icon="information-circle-outline">{title}</Heading>
      <Body>{text}</Body>
    </Card>
  );
}

export function Pair({ label, value }: { label: string; value: string }) {
  const { width } = useWindowDimensions();
  const compact = width < 380;
  return (
    <View style={[ui.between, compact && ui.pairStack]}>
      <Text style={[ui.body, ui.pairLabel, compact && ui.pairLabelCompact]}>{label}</Text>
      <Text style={[ui.value, compact && ui.valueCompact]}>{value}</Text>
    </View>
  );
}

export function Hero({ label, value, detail, extra }: { label: string; value: string; detail: string; extra?: string }) {
  return (
    <View style={ui.heroShadow}>
      <View style={ui.hero}>
        <Image source={require("../../assets/study-office-background.png")} resizeMode="cover" style={[StyleSheet.absoluteFill, ui.heroImage]} />
        <LinearGradient
          colors={["rgba(12,56,151,0.97)", "rgba(24,91,221,0.93)", "rgba(32,99,211,0.80)"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={ui.heroArt}>
          <Icon name="school" size={96} color="rgba(255,255,255,0.2)" />
        </View>
        <Heading icon="school-outline" white>
          {label}
        </Heading>
        <Body small white>
          {detail}
        </Body>
        <Text style={ui.number}>{value}</Text>
        {!!extra && <Body small white>{extra}</Body>}
      </View>
    </View>
  );
}

// Single choice (value) or multiple choice (selected) chips.
export function Chips<T extends string>({
  items,
  value,
  onChange,
  selected,
  labels,
}: {
  items: T[];
  value?: T | "";
  onChange: (value: T) => void;
  selected?: T[];
  labels?: Partial<Record<T, string>>;
}) {
  return (
    <View style={ui.chips}>
      {items.map((item) => {
        const on = selected ? selected.includes(item) : item === value;
        return (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(item)}
            android_ripple={{ color: "rgba(255,255,255,0.32)", borderless: false }}
            style={({ pressed }) => [ui.chip, on && ui.chipSelected, pressed && ui.chipPressed]}
          >
            {on && <Icon name="checkmark-circle" color="white" size={16} />}
            <Text style={[ui.chipText, on && { color: "white" }]}>{labels?.[item] ?? item}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Busy({ text }: { text?: string }) {
  useLang();
  return (
    <View style={{ padding: 30, alignItems: "center", gap: 12 }}>
      <ActivityIndicator color={colors.blue} />
      <Body>{text ?? tr("Loading…", "Chargement…")}</Body>
    </View>
  );
}

const STAGE_TONE: Record<string, { bg: string; fg: string }> = {
  DRAFT: { bg: "#EEF1F6", fg: "#55657D" },
  SUBMITTED: { bg: "#FFF3D1", fg: "#7A5600" },
  VALIDATED: { bg: "#E2EEFF", fg: colors.blue },
  PUBLISHED: { bg: "#DFF5E7", fg: "#1D6B3A" },
  ACTIVE: { bg: "#DFF5E7", fg: "#1D6B3A" },
  DISABLED: { bg: "#FBE4E2", fg: colors.danger },
  PENDING: { bg: "#FFF3D1", fg: "#7A5600" },
  GRANTED: { bg: "#DFF5E7", fg: "#1D6B3A" },
  DENIED: { bg: "#FBE4E2", fg: colors.danger },
  OPEN: { bg: "#E2EEFF", fg: colors.blue },
  RESOLVED: { bg: "#DFF5E7", fg: "#1D6B3A" },
};
// Default tag text for the status codes the server sends; other codes show as is.
const tagText = (value: string) => {
  const t: Record<string, string> = {
    DRAFT: tr("DRAFT", "BROUILLON"),
    SUBMITTED: tr("SUBMITTED", "SOUMISE"),
    VALIDATED: tr("VALIDATED", "VALIDÉE"),
    PUBLISHED: tr("PUBLISHED", "PUBLIÉE"),
    ACTIVE: tr("ACTIVE", "ACTIF"),
    DISABLED: tr("DISABLED", "DÉSACTIVÉ"),
    PENDING: tr("PENDING", "EN ATTENTE"),
    GRANTED: tr("GRANTED", "ACCORDÉE"),
    DENIED: tr("DENIED", "REFUSÉE"),
    OPEN: tr("UNDER REVIEW", "EN COURS D'EXAMEN"),
    RESOLVED: tr("ANSWERED", "TRAITÉ"),
    NONE: tr("NONE", "AUCUN"),
  };
  return t[value] ?? value.replaceAll("_", " ");
};
export function Tag({ value, label }: { value: string; label?: string }) {
  useLang();
  const tone = STAGE_TONE[value] ?? STAGE_TONE.DRAFT;
  return (
    <View style={[ui.tag, { backgroundColor: tone.bg }]}>
      <Text style={[ui.tagText, { color: tone.fg }]}>{label ?? tagText(value)}</Text>
    </View>
  );
}

export const ui = StyleSheet.create({
  cardShadow: {
    borderRadius: 24,
    boxShadow: "0 12px 28px rgba(37,76,151,0.11), 0 2px 6px rgba(37,76,151,0.04)",
  },
  blueShadow: { boxShadow: "0 16px 34px rgba(24,75,183,0.25), 0 3px 8px rgba(24,75,183,0.12)" },
  cardSurface: {
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    gap: 12,
    overflow: "hidden",
    borderColor: "rgba(255,255,255,0.98)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.95)",
  },
  blueSurface: { padding: 20, borderColor: "rgba(255,255,255,0.45)" },
  yellowSurface: { borderColor: "rgba(255,255,255,0.98)" },
  softSurface: { borderColor: "rgba(255,255,255,0.98)" },
  heading: { fontSize: 16, fontWeight: "700", color: colors.ink, lineHeight: 22, flexShrink: 1, minWidth: 0 },
  // Secondary text at 6.4:1 on white (muted slate failed AA at about 3.2:1).
  body: { fontSize: 14, color: colors.textSecondary, lineHeight: 21, flexShrink: 1 },
  small: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  section: { fontSize: 19, fontWeight: "800", color: colors.ink, lineHeight: 25, marginTop: 8, letterSpacing: -0.3, flexShrink: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  pairStack: { flexDirection: "column", alignItems: "stretch", gap: 3 },
  pairLabel: { flex: 1, minWidth: 0 },
  pairLabelCompact: { fontSize: 12, lineHeight: 18 },
  value: { fontSize: 14, color: colors.ink, fontWeight: "600", lineHeight: 21, maxWidth: "60%", flexShrink: 1, textAlign: "right" },
  valueCompact: { maxWidth: "100%", textAlign: "left", alignSelf: "stretch" },
  number: { fontSize: 34, lineHeight: 43, fontWeight: "700", color: "white", letterSpacing: -0.5 },
  button: {
    backgroundColor: colors.blue,
    minHeight: 50,
    borderRadius: 26,
    paddingVertical: 13,
    // The icon sits at left 12 (32 wide): the label starts after it and stays centred.
    paddingLeft: 56,
    paddingRight: 24,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    boxShadow: "0 10px 20px rgba(24,91,221,0.24)",
  },
  buttonPressed: {
    transform: [{ scale: 0.975 }],
    borderColor: "rgba(255,255,255,0.82)",
    boxShadow: "0 0 0 4px rgba(24,91,221,0.14), 0 12px 26px rgba(24,91,221,0.34)",
  },
  pressFeedback: {
    transform: [{ scale: 0.99 }],
    borderRadius: 18,
    boxShadow: "0 0 0 4px rgba(24,91,221,0.1), 0 10px 22px rgba(24,91,221,0.18)",
  },
  rowSelected: {
    backgroundColor: "rgba(24,91,221,0.08)",
    borderRadius: 12,
    boxShadow: "0 0 0 3px rgba(24,91,221,0.1)",
  },
  buttonGradient: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", borderRadius: 26 },
  secondary: { backgroundColor: "rgba(255,255,255,0.86)", borderWidth: 1, borderColor: "rgba(255,255,255,0.98)", boxShadow: "0 6px 16px rgba(44,76,145,0.1)" },
  buttonIcon: { position: "absolute", left: 12, top: 0, bottom: 0, width: 32, alignItems: "center", justifyContent: "center" },
  buttonGloss: { position: "absolute", top: 0, left: 0, right: 0, height: "46%", borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: "rgba(255,255,255,0.1)" },
  buttonGlossPressed: { backgroundColor: "rgba(255,255,255,0.22)" },
  buttonText: { fontSize: 15, fontWeight: "600", color: "white", textAlign: "center" },
  linkPress: { borderRadius: 12, paddingVertical: 2, paddingHorizontal: 5, alignSelf: "flex-start" },
  linkPressed: { backgroundColor: "rgba(24,91,221,0.1)", transform: [{ scale: 0.98 }], boxShadow: "0 0 0 3px rgba(24,91,221,0.08)" },
  passwordToggle: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(24,91,221,0.06)" },
  passwordTogglePressed: { backgroundColor: "rgba(24,91,221,0.16)", transform: [{ scale: 0.92 }], boxShadow: "0 0 0 3px rgba(24,91,221,0.12)" },
  label: { fontSize: 13, fontWeight: "600", color: colors.ink },
  labelFocused: { color: colors.blue },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: "rgba(255,255,255,0.74)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.98)",
    borderRadius: 17,
    boxShadow: "0 6px 16px rgba(44,76,145,0.09), inset 0 1px 0 rgba(255,255,255,0.98)",
  },
  inputWrapFocused: { backgroundColor: "rgba(255,255,255,0.96)", borderColor: "rgba(24,91,221,0.7)", boxShadow: "0 0 0 4px rgba(24,91,221,0.11), 0 12px 24px rgba(24,91,221,0.14), inset 0 1px 0 rgba(255,255,255,0.98)" },
  inputWrapDisabled: { opacity: 0.72 },
  input: { fontSize: 15, color: colors.ink, minHeight: 48, paddingVertical: 12, flex: 1, minWidth: 0, outlineStyle: "solid", outlineWidth: 0, outlineColor: "transparent" },
  inputFocused: { color: "#0D2F68" },
  link: { fontSize: 14, fontWeight: "600", color: colors.blue, lineHeight: 22 },
  chips: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: 15,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.78)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.98)",
    boxShadow: "0 5px 12px rgba(44,76,145,0.07), inset 0 1px 0 rgba(255,255,255,0.98)",
  },
  chipSelected: {
    backgroundColor: colors.blue,
    borderColor: "rgba(255,255,255,0.55)",
    boxShadow: "0 7px 16px rgba(24,91,221,0.28), inset 0 1px 0 rgba(255,255,255,0.24)",
  },
  chipPressed: { transform: [{ scale: 0.96 }], borderColor: "rgba(24,91,221,0.45)", boxShadow: "0 0 0 4px rgba(24,91,221,0.12), 0 8px 18px rgba(24,91,221,0.18)" },
  chipText: { fontSize: 13, color: colors.ink, fontWeight: "700" },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 3 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: "flex-start" },
  tagText: { fontSize: 12, fontWeight: "700", letterSpacing: 0.3 },
  heroShadow: { borderRadius: 28, boxShadow: "0 17px 36px rgba(24,75,183,0.24)" },
  hero: { borderRadius: 28, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.72)", padding: 22, gap: 12 },
  heroImage: { borderRadius: 28, opacity: 0.42 },
  heroArt: {
    position: "absolute",
    top: -14,
    right: -10,
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
});
