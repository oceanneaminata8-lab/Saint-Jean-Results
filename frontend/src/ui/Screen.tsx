// Standard scrollable screen with pull-to-refresh, a dismissible notice and
// the secure-access footer.
import React from "react";
import { ImageBackground, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { APP_NAME } from "./theme";
import { Body, Busy, Icon, colors } from "./ui";

export function Screen({
  children,
  notice,
  onDismissNotice,
  noticeTone = "info",
  refreshing = false,
  onRefresh,
  loading = false,
  error,
}: {
  children?: React.ReactNode;
  notice?: string;
  onDismissNotice?: () => void;
  noticeTone?: "success" | "error" | "info" | "warning";
  refreshing?: boolean;
  onRefresh?: () => void;
  loading?: boolean;
  error?: string;
}) {
  return (
    <ImageBackground
      source={require("../../assets/study-office-background.png")}
      resizeMode="cover"
      imageStyle={styles.backgroundImage}
      style={styles.background}
    >
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(243,247,255,0.62)", "rgba(234,241,255,0.72)", "rgba(248,250,255,0.84)"]}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={styles.orbTop} />
      <View pointerEvents="none" style={styles.orbBottom} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.blue]} /> : undefined}
        >
          {!!notice && <Notice text={notice} tone={noticeTone} onDismiss={onDismissNotice} />}
          {!!error && <Notice title="Couldn't load this page" text={error} tone="error" action={onRefresh ? "Try again" : undefined} onAction={onRefresh} />}
          {loading ? <Busy /> : children}
          <View style={styles.footer}>
            <Icon name="lock-closed-outline" size={13} color={colors.muted} />
            <Body small>{APP_NAME} · Secure academic access</Body>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

export function Notice({
  text,
  title,
  tone = "info",
  action,
  onAction,
  onDismiss,
}: {
  text: string;
  title?: string;
  tone?: "success" | "error" | "info" | "warning";
  action?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}) {
  const config = {
    success: { icon: "checkmark-circle" as const, title: "Action completed", color: colors.success, background: "#EAF7F0", border: "#C9E9D7" },
    error: { icon: "alert-circle" as const, title: "Action needs attention", color: colors.danger, background: "#FFF0EF", border: "#F2CECB" },
    warning: { icon: "warning" as const, title: "Please review", color: colors.warning, background: "#FFF7E5", border: "#F0DCA8" },
    info: { icon: "information-circle" as const, title: "Academic office update", color: colors.blue, background: "#EDF4FF", border: "#D5E4FF" },
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: config.background, borderColor: config.border }]} accessibilityRole="alert">
      <View style={[styles.noticeIcon, { backgroundColor: `${config.color}18` }]}>
        <Icon name={config.icon} color={config.color} size={22} />
      </View>
      <View style={styles.noticeContent}>
        <Text style={[styles.noticeTitle, { color: config.color }]}>{title ?? config.title}</Text>
        <Text style={styles.noticeText} accessibilityLiveRegion="polite">{text}</Text>
        {!!action && !!onAction && (
          <Pressable accessibilityRole="button" onPress={onAction} style={({ pressed }) => [styles.noticeAction, pressed && styles.noticeActionPressed]}>
            <Text style={[styles.noticeActionText, { color: config.color }]}>{action}</Text>
            <Icon name="chevron-forward" size={15} color={config.color} />
          </Pressable>
        )}
      </View>
      {!!onDismiss && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss message"
          onPress={onDismiss}
          hitSlop={8}
          style={({ pressed }) => [styles.noticeClose, pressed && styles.noticeClosePressed]}
        >
          <Icon name="close" size={17} color={config.color} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, overflow: "hidden" },
  backgroundImage: { opacity: 0.24 },
  orbTop: { position: "absolute", top: -170, right: -100, width: 340, height: 340, borderRadius: 170, backgroundColor: "rgba(107,153,255,0.12)" },
  orbBottom: { position: "absolute", bottom: -240, left: -150, width: 420, height: 420, borderRadius: 210, backgroundColor: "rgba(255,255,255,0.58)" },
  scroll: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 20, paddingBottom: 150, gap: 14, flexGrow: 1, width: "100%", maxWidth: 760, alignSelf: "center" },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 15,
    borderRadius: 20,
    borderWidth: 1,
    boxShadow: "0 8px 18px rgba(38,75,143,0.08), inset 0 1px 0 rgba(255,255,255,0.9)",
  },
  noticeIcon: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  noticeContent: { flex: 1, minWidth: 0, gap: 3 },
  noticeTitle: { fontSize: 14, fontWeight: "800", lineHeight: 19 },
  noticeText: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  noticeAction: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4, marginTop: 6, paddingVertical: 3 },
  noticeActionPressed: { backgroundColor: "rgba(24,91,221,0.1)", borderRadius: 10, transform: [{ scale: 0.98 }], boxShadow: "0 0 0 3px rgba(24,91,221,0.08)" },
  noticeActionText: { fontSize: 13, fontWeight: "800" },
  noticeClose: { width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  noticeClosePressed: { backgroundColor: "rgba(24,91,221,0.12)", transform: [{ scale: 0.9 }] },
  footer: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingTop: 24, marginTop: "auto" },
});
