// Standard scrollable screen with pull-to-refresh, a dismissible notice and
// the secure-access footer.
import React from "react";
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Body, Busy, Icon, colors } from "./ui";

export function Screen({
  children,
  notice,
  onDismissNotice,
  refreshing = false,
  onRefresh,
  loading = false,
  error,
}: {
  children?: React.ReactNode;
  notice?: string;
  onDismissNotice?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  loading?: boolean;
  error?: string;
}) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.blue]} /> : undefined}
      >
        {!!notice && <Notice text={notice} onPress={onDismissNotice} />}
        {!!error && <Notice text={error} onPress={onRefresh} action="Tap to retry" />}
        {loading ? <Busy /> : children}
        <View style={styles.footer}>
          <Icon name="lock-closed-outline" size={13} color={colors.muted} />
          <Body small>SAINT JEAN · Secure academic access</Body>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Notice({ text, onPress, action }: { text: string; onPress?: () => void; action?: string }) {
  return (
    <Pressable onPress={onPress} style={styles.notice} accessibilityRole="alert">
      <Text style={styles.noticeText} accessibilityLiveRegion="polite">
        {text}
      </Text>
      {!!action && <Text style={[styles.noticeText, { fontWeight: "700" }]}>{action}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 28, gap: 12, flexGrow: 1, width: "100%", maxWidth: 560, alignSelf: "center" },
  notice: { padding: 14, backgroundColor: colors.yellow, borderRadius: 10, borderWidth: 1, borderColor: "#F4DE9B", gap: 4 },
  noticeText: { fontSize: 14, color: "#72520C", lineHeight: 20 },
  footer: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingTop: 24, marginTop: "auto" },
});
