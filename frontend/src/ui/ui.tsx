// Basic UI building blocks (NFR1: simple, consistent, readable on phones).
import React, { useState } from "react";
import { View, Text, Pressable, TextInput, StyleSheet, ActivityIndicator, type TextInputProps } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "./theme";

export { colors };
export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function Icon({ name, color = colors.blue, size = 20 }: { name: IconName; color?: string; size?: number }) {
  return <Ionicons name={name} color={color} size={size} />;
}

export function Card({ children, tone = "white" }: { children: React.ReactNode; tone?: "white" | "blue" | "yellow" | "soft" }) {
  return (
    <View style={[ui.card, tone === "blue" && ui.blue, tone === "yellow" && ui.yellow, tone === "soft" && ui.soft]}>
      {children}
    </View>
  );
}

export function Heading({ children, icon, white = false }: { children: React.ReactNode; icon?: IconName; white?: boolean }) {
  return (
    <View style={ui.row}>
      {icon && <Icon name={icon} color={white ? "white" : colors.blue} />}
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [ui.button, secondary && ui.secondary, { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}
    >
      <View style={ui.buttonIcon}>
        <Icon name={icon} color={secondary ? colors.blue : "white"} />
      </View>
      <Text style={[ui.buttonText, secondary && { color: colors.blue }]}>{label}</Text>
    </Pressable>
  );
}

export function Link({ children, onPress }: { children: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}>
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
  autoComplete?: TextInputProps["autoComplete"];
}) {
  const [show, setShow] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      <Text style={ui.label}>{label}</Text>
      <View style={ui.inputWrap}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          secureTextEntry={secure && !show}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={numeric ? "decimal-pad" : email ? "email-address" : "default"}
          autoComplete={autoComplete ?? (email ? "email" : secure ? "current-password" : "off")}
          importantForAutofill={secure || email ? "yes" : "auto"}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={[ui.input, multiline && { minHeight: 90, textAlignVertical: "top" }]}
          multiline={multiline}
        />
        {secure && (
          <Pressable accessibilityLabel={show ? "Hide password" : "Show password"} onPress={() => setShow(!show)} hitSlop={8}>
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
  return (
    <View style={ui.between}>
      <Text style={[ui.body, { flex: 1 }]}>{label}</Text>
      <Text style={ui.value}>{value}</Text>
    </View>
  );
}

export function Hero({ label, value, detail, extra }: { label: string; value: string; detail: string; extra?: string }) {
  return (
    <Card tone="blue">
      <Heading icon="shield-checkmark-outline" white>
        {label}
      </Heading>
      <Body small white>
        {detail}
      </Body>
      <Text style={ui.number}>{value}</Text>
      {!!extra && (
        <Body small white>
          {extra}
        </Body>
      )}
    </Card>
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
            style={[ui.chip, on && { backgroundColor: colors.blue }]}
          >
            <Text style={[ui.chipText, on && { color: "white" }]}>{labels?.[item] ?? item}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Busy({ text = "Loading…" }: { text?: string }) {
  return (
    <View style={{ padding: 30, alignItems: "center", gap: 12 }}>
      <ActivityIndicator color={colors.blue} />
      <Body>{text}</Body>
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
};
export function Tag({ value, label }: { value: string; label?: string }) {
  const tone = STAGE_TONE[value] ?? STAGE_TONE.DRAFT;
  return (
    <View style={[ui.tag, { backgroundColor: tone.bg }]}>
      <Text style={[ui.tagText, { color: tone.fg }]}>{label ?? value.replaceAll("_", " ")}</Text>
    </View>
  );
}

export const ui = StyleSheet.create({
  card: { backgroundColor: "white", padding: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 10 },
  blue: { backgroundColor: colors.blue, borderColor: colors.blue, padding: 18 },
  yellow: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  soft: { backgroundColor: colors.soft, borderColor: colors.soft },
  heading: { fontSize: 16, fontWeight: "600", color: colors.ink, lineHeight: 22, flexShrink: 1 },
  body: { fontSize: 14, color: colors.muted, lineHeight: 21 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  section: { fontSize: 17, fontWeight: "700", color: colors.ink, marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  value: { fontSize: 14, color: colors.ink, fontWeight: "600", lineHeight: 21, maxWidth: "60%", textAlign: "right" },
  number: { fontSize: 34, lineHeight: 43, fontWeight: "700", color: "white", letterSpacing: -0.5 },
  button: {
    backgroundColor: colors.blue,
    minHeight: 50,
    borderRadius: 9,
    paddingVertical: 13,
    paddingHorizontal: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  secondary: { backgroundColor: "white", borderWidth: 1, borderColor: "#DDE7F5" },
  buttonIcon: { position: "absolute", left: 14 },
  buttonText: { fontSize: 15, fontWeight: "600", color: "white", textAlign: "center" },
  label: { fontSize: 13, fontWeight: "600", color: colors.ink },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DDE7F5",
    borderRadius: 8,
  },
  input: { fontSize: 15, color: colors.ink, minHeight: 48, paddingVertical: 12, flex: 1, minWidth: 0 },
  link: { fontSize: 14, fontWeight: "600", color: colors.blue, lineHeight: 22 },
  chips: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: { paddingVertical: 10, paddingHorizontal: 13, borderRadius: 8, backgroundColor: colors.soft },
  chipText: { fontSize: 13, color: colors.blue, fontWeight: "600" },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 3 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: "flex-start" },
  tagText: { fontSize: 11, fontWeight: "700", letterSpacing: 0.3 },
});
