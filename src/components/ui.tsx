import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
export const colors = {
  blue: "#185BDD",
  ink: "#13356B",
  muted: "#7E90AB",
  soft: "#ECF3FF",
  bg: "#F7FAFF",
  yellow: "#FFF6D7",
};
export type IconName = React.ComponentProps<typeof Ionicons>["name"];
export function Icon({
  name,
  color = colors.blue,
  size = 17,
}: {
  name: IconName;
  color?: string;
  size?: number;
}) {
  return <Ionicons name={name} color={color} size={size} />;
}
export function Card({
  children,
  tone = "white",
}: {
  children: React.ReactNode;
  tone?: "white" | "blue" | "yellow" | "soft";
}) {
  return (
    <View
      style={[
        ui.card,
        tone === "blue" && ui.blue,
        tone === "yellow" && ui.yellow,
        tone === "soft" && ui.soft,
      ]}
    >
      {children}
    </View>
  );
}
export function Heading({
  children,
  icon,
  white = false,
}: {
  children: React.ReactNode;
  icon?: IconName;
  white?: boolean;
}) {
  return (
    <View style={ui.row}>
      {icon && <Icon name={icon} color={white ? "white" : colors.blue} />}
      <Text style={[ui.heading, white && { color: "white" }]}>{children}</Text>
    </View>
  );
}
export function Body({
  children,
  small = false,
  white = false,
}: {
  children: React.ReactNode;
  small?: boolean;
  white?: boolean;
}) {
  return (
    <Text style={[small ? ui.small : ui.body, white && { color: "#DCE8FF" }]}>
      {children}
    </Text>
  );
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
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        ui.button,
        secondary && ui.secondary,
        { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      <View style={ui.buttonIcon}>
        <Icon name={icon} color={secondary ? colors.blue : "white"} />
      </View>
      <Text style={[ui.buttonText, secondary && { color: colors.blue }]}>
        {label}
      </Text>
    </Pressable>
  );
}
export function Link({
  children,
  onPress,
}: {
  children: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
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
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  secure?: boolean;
  numeric?: boolean;
  placeholder?: string;
  multiline?: boolean;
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
          keyboardType={numeric ? "decimal-pad" : "default"}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={[
            ui.input,
            multiline && { minHeight: 80, textAlignVertical: "top" },
          ]}
          multiline={multiline}
        />
        {secure && (
          <Pressable
            accessibilityLabel={show ? "Hide password" : "Show password"}
            onPress={() => setShow(!show)}
          >
            <Icon
              name={show ? "eye-off-outline" : "eye-outline"}
              color={colors.muted}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}
export function Info({
  title,
  text,
  yellow = false,
}: {
  title: string;
  text: string;
  yellow?: boolean;
}) {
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
export function Hero({
  label,
  value,
  detail,
  extra,
}: {
  label: string;
  value: string;
  detail: string;
  extra?: string;
}) {
  return (
    <Card tone="blue">
      <Heading icon="shield-checkmark-outline" white>
        {label}
      </Heading>
      <Body small white>
        {detail}
      </Body>
      <Text style={ui.number}>{value}</Text>
      {extra && (
        <Body small white>
          {extra}
        </Body>
      )}
    </Card>
  );
}
export function Chips({
  items,
  value,
  onChange,
  selected,
}: {
  items: string[];
  value: string;
  onChange: (value: string) => void;
  selected?: string[];
}) {
  return (
    <View style={ui.chips}>
      {items.map((item) => (
        <Pressable
          key={item}
          onPress={() => onChange(item)}
          style={[
            ui.chip,
            (selected ? selected.includes(item) : item === value) && {
              backgroundColor: colors.blue,
            },
          ]}
        >
          <Text
            style={[
              ui.chipText,
              (selected ? selected.includes(item) : item === value) && {
                color: "white",
              },
            ]}
          >
            {item}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Busy() {
  return (
    <View style={{ padding: 30, alignItems: "center", gap: 12 }}>
      <ActivityIndicator color={colors.blue} />
      <Body>Loading your workspace…</Body>
    </View>
  );
}
export const ui = StyleSheet.create({
  card: {
    backgroundColor: "white",
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#EAF0FA",
    gap: 10,
  },
  blue: { backgroundColor: colors.blue, borderColor: colors.blue, padding: 18 },
  yellow: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  soft: { backgroundColor: colors.soft, borderColor: colors.soft },
  heading: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
    lineHeight: 18,
    flexShrink: 1,
  },
  body: { fontSize: 11, color: colors.muted, lineHeight: 18 },
  small: { fontSize: 9, color: colors.muted, lineHeight: 15 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  value: {
    fontSize: 11,
    color: colors.ink,
    fontWeight: "600",
    lineHeight: 18,
    maxWidth: "55%",
    textAlign: "right",
  },
  number: {
    fontSize: 34,
    lineHeight: 43,
    fontWeight: "700",
    color: "white",
    letterSpacing: -0.5,
  },
  button: {
    backgroundColor: colors.blue,
    minHeight: 44,
    borderRadius: 7,
    paddingVertical: 12,
    paddingHorizontal: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  secondary: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DDE7F5",
  },
  buttonIcon: { position: "absolute", left: 12 },
  buttonText: {
    fontSize: 11,
    fontWeight: "600",
    color: "white",
    textAlign: "center",
  },
  label: { fontSize: 10, fontWeight: "600", color: colors.ink },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 11,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DDE7F5",
    borderRadius: 6,
  },
  input: {
    fontSize: 11,
    color: colors.ink,
    minHeight: 43,
    paddingVertical: 11,
    flex: 1,
    minWidth: 0,
  },
  link: { fontSize: 10, fontWeight: "600", color: colors.blue, lineHeight: 18 },
  chips: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  chip: {
    paddingVertical: 9,
    paddingHorizontal: 11,
    borderRadius: 6,
    backgroundColor: colors.soft,
  },
  chipText: { fontSize: 10, color: colors.blue, fontWeight: "600" },
  section: { fontSize: 14, fontWeight: "700", color: colors.ink },
  divider: { height: 1, backgroundColor: "#EAF0FA", marginVertical: 3 },
});
