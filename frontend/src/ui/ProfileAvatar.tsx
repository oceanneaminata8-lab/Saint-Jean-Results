import React from "react";
import { Image, Text, View } from "react-native";
import { colors, ui } from "./ui";
import { tr, useLang } from "../core/i18n/i18n";

export function ProfileAvatar({ name, picture, size = 48 }: { name: string; picture?: string | null; size?: number }) {
  useLang();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <View
      accessibilityLabel={tr(`${name} profile photo`, `Photo de profil de ${name}`)}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(54,116,230,0.28)",
        backgroundColor: "rgba(220,234,255,0.9)",
      }}
    >
      {picture ? (
        <Image source={{ uri: picture }} style={{ width: size, height: size }} resizeMode="cover" />
      ) : (
        <Text style={[ui.value, { color: colors.blue, fontSize: Math.max(13, size * 0.3) }]}>{initials || "SJ"}</Text>
      )}
    </View>
  );
}
