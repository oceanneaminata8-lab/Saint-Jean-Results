// Liquid-glass illustrations of the landing page: a floating stack of glass
// result cards, a phone mock-up, floating chips and background ribbons.
// Motion is gentle, runs on the native driver and stops when the phone's
// "reduce motion" accessibility setting is on.
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { glass, type IconName } from "../../../ui/auth/AuthKit";
import { tr, useLang } from "../../../core/i18n/i18n";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

// Slow up-and-down drift (and optional sway) around the resting position.
export function Float({ children, distance = 8, duration = 3200, delay = 0, rotate = 0, style }: { children: React.ReactNode; distance?: number; duration?: number; delay?: number; rotate?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) {
      t.setValue(0.5);
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration, delay, easing: ease, useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration, easing: ease, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, t, duration, delay]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [distance, -distance] });
  const sway = t.interpolate({ inputRange: [0, 1], outputRange: [`${-rotate}deg`, `${rotate}deg`] });
  return <Animated.View style={[style, { transform: rotate ? [{ translateY }, { rotate: sway }] : [{ translateY }] }]}>{children}</Animated.View>;
}

// Fades and lifts in once, after a delay.
export function Appear({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 650, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [t, delay]);
  return (
    <Animated.View style={[style, { opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

// ── Background ribbons: wide translucent blue bands across the page ─────────
export function Ribbon({ style, angle = -32, colors = ["rgba(120,160,255,0.0)", "rgba(96,140,255,0.32)", "rgba(160,190,255,0.08)"] }: { style: ViewStyle; angle?: number; colors?: readonly [string, string, ...string[]] }) {
  return (
    <View pointerEvents="none" style={[{ position: "absolute", transform: [{ rotate: `${angle}deg` }] }, style]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 60 }]} />
      <View style={[StyleSheet.absoluteFill, { borderRadius: 60, borderWidth: 1, borderColor: "rgba(255,255,255,0.55)" }]} />
    </View>
  );
}

// ── Hero: a fanned stack of tilted glass cards ──────────────────────────────
function GlassPane({ style, tint, children }: { style: ViewStyle; tint: readonly [string, string, ...string[]]; children?: React.ReactNode }) {
  return (
    <View style={[s.pane, style]}>
      <LinearGradient colors={tint} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 30 }]} />
      <LinearGradient colors={["rgba(255,255,255,0.75)", "rgba(255,255,255,0)"]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 0.6 }} style={[StyleSheet.absoluteFill, { borderRadius: 30, opacity: 0.7 }]} />
      {children}
    </View>
  );
}

export function GlassStack({ size = 300 }: { size?: number }) {
  useLang();
  const k = size / 300;
  const tilt = (z: number) => [{ perspective: 900 }, { rotateX: "18deg" }, { rotateZ: `${z}deg` }];
  return (
    <View style={{ width: size, height: size * 1.05 }}>
      <Float distance={5} duration={4200} delay={300} style={[s.abs, { left: 30 * k, top: 120 * k }]}>
        <GlassPane style={{ width: 170 * k, height: 200 * k, transform: tilt(-28) }} tint={["rgba(255,255,255,0.55)", "rgba(190,210,255,0.35)"]} />
      </Float>
      <Float distance={7} duration={3800} delay={150} style={[s.abs, { left: 70 * k, top: 70 * k }]}>
        <GlassPane style={{ width: 175 * k, height: 210 * k, transform: tilt(-24) }} tint={["rgba(90,140,255,0.85)", "rgba(40,90,240,0.75)", "rgba(110,150,255,0.6)"]}>
          <View style={[s.paneContent, { padding: 18 * k }]}>
            <Text style={[s.paneLabel, { fontSize: 11 * k }]}>{tr("ACADEMIC RECORD", "DOSSIER ACADÉMIQUE")}</Text>
            <Text style={[s.paneValue, { fontSize: 30 * k }]}>{tr("Results", "Résultats")}</Text>
            <View style={s.publishedPill}>
              <Ionicons name="shield-checkmark" size={14 * k} color="white" />
              <Text style={[s.publishedText, { fontSize: 11 * k }]}>{tr("Private access", "Accès privé")}</Text>
            </View>
          </View>
        </GlassPane>
      </Float>
      <Float distance={9} duration={3400} style={[s.abs, { left: 112 * k, top: 18 * k }]}>
        <GlassPane style={{ width: 160 * k, height: 200 * k, transform: tilt(-20) }} tint={["rgba(255,255,255,0.92)", "rgba(220,232,255,0.7)", "rgba(170,198,255,0.55)"]}>
          <View style={[s.paneContent, { alignItems: "center", justifyContent: "center" }]}>
            <Ionicons name="school" size={46 * k} color="white" style={{ textShadowColor: "rgba(40,90,240,0.45)", textShadowRadius: 12 }} />
          </View>
        </GlassPane>
      </Float>
      <Float distance={6} duration={4600} delay={600} style={[s.abs, { right: 0, top: 40 * k }]}>
        <GlassPane style={{ width: 120 * k, height: 230 * k, transform: tilt(-16) }} tint={["rgba(200,220,255,0.55)", "rgba(120,160,255,0.35)"]} />
      </Float>
    </View>
  );
}

// Small frosted chip that floats beside an illustration.
export function GlassChip({ icon, title, text, color = glass.blue, style }: { icon: IconName; title: string; text?: string; color?: string; style?: ViewStyle }) {
  return (
    <View style={[s.chip, style]}>
      <View style={[s.chipIcon, { backgroundColor: color }]}>
        <Ionicons name={icon} size={16} color="white" />
      </View>
      <View>
        <Text style={s.chipTitle}>{title}</Text>
        {!!text && <Text style={s.chipText}>{text}</Text>}
      </View>
    </View>
  );
}

// Handwritten-style annotation with a curved arrow.
export function Annotation({ text, style }: { text: string; style?: ViewStyle }) {
  return (
    <View pointerEvents="none" style={[{ alignItems: "flex-start" }, style]}>
      <Text style={s.note}>{text}</Text>
      <Svg width={70} height={34} viewBox="0 0 70 34">
        <Path d="M6 4 C 14 26, 40 30, 62 18" stroke={glass.blue} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <Path d="M54 12 L63 17.5 L55 24" stroke={glass.blue} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

// ── Phone mock-up showing the student home ──────────────────────────────────
export function PhoneMock({ width = 230 }: { width?: number }) {
  useLang();
  const row = (icon: IconName, title: string, text: string, tone: string) => (
    <View style={s.mockRow}>
      <View style={[s.mockRowIcon, { backgroundColor: tone }]}>
        <Ionicons name={icon} size={13} color="white" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.mockRowTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={s.mockRowText} numberOfLines={1}>
          {text}
        </Text>
      </View>
    </View>
  );
  return (
    <View style={[s.phone, { width, height: width * 2 }]}>
      <LinearGradient colors={["rgba(255,255,255,0.96)", "rgba(236,243,255,0.92)"]} style={[StyleSheet.absoluteFill, { borderRadius: 34 }]} />
      <View style={s.notch} />
      <View style={{ padding: 16, paddingTop: 26, gap: 12, flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Image source={require("../../../../assets/saint-jean-logo.png")} resizeMode="contain" style={{ width: 64, height: 31 }} />
          <View style={{ flex: 1 }} />
          <Ionicons name="notifications-outline" size={16} color={glass.ink} />
        </View>
        <View>
          <Text style={s.mockHello}>{tr("Welcome back", "Bon retour")}</Text>
          <Text style={s.mockName}>{tr("Student dashboard", "Tableau de bord étudiant")}</Text>
        </View>
        <Text style={s.mockSection}>{tr("Your studies", "Vos études")}</Text>
        {row("document-text", tr("Published results", "Résultats publiés"), tr("Browse by batch and level", "Consultez par promotion et par niveau"), "#2563FF")}
        {row("ribbon", tr("Class position", "Rang"), tr("Available when published", "Disponible après publication"), "#5B5BD6")}
        <View style={s.mockCard}>
          <View style={[s.mockRowIcon, { backgroundColor: "#1D7A46" }]}>
            <Ionicons name="school-outline" size={16} color="white" />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.mockSection}>{tr("Academic profile", "Profil académique")}</Text>
            <Text style={s.mockRowText}>{tr("Batch · level · programme", "Promotion · niveau · programme")}</Text>
          </View>
        </View>
        <View style={{ flex: 1 }} />
        <View style={s.mockTabs}>
          {(["home", "book-outline", "school-outline", "person-outline"] as IconName[]).map((name, i) => (
            <Ionicons key={name} name={name} size={17} color={i === 0 ? glass.blue : glass.muted} />
          ))}
        </View>
      </View>
    </View>
  );
}

const frost = {
  backgroundColor: "rgba(255,255,255,0.62)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.95)",
  boxShadow: "0 12px 28px rgba(58,86,160,0.16), inset 0 1px 0 rgba(255,255,255,0.9)",
} as const;

const s = StyleSheet.create({
  abs: { position: "absolute" },
  pane: {
    borderRadius: 30,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.85)",
    boxShadow: "0 30px 50px rgba(40,90,240,0.25), inset 0 1px 1px rgba(255,255,255,0.9)",
  },
  paneContent: { flex: 1, justifyContent: "space-between" },
  paneLabel: { color: "rgba(255,255,255,0.9)", fontWeight: "700", letterSpacing: 1 },
  paneValue: { color: "white", fontWeight: "800" },
  publishedPill: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.22)", borderRadius: 99, paddingHorizontal: 8, paddingVertical: 4 },
  publishedText: { color: "white", fontWeight: "700" },
  chip: { ...frost, backgroundColor: "rgba(255,255,255,0.94)", boxShadow: "0 14px 30px rgba(40,70,150,0.22), inset 0 1px 0 rgba(255,255,255,1)", flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12 },
  chipIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  chipTitle: { fontSize: 13, fontWeight: "700", color: glass.ink },
  chipText: { fontSize: 11, color: glass.muted },
  note: { fontSize: 15, fontStyle: "italic", color: glass.blue, transform: [{ rotate: "-6deg" }], marginLeft: 6 },
  phone: {
    borderRadius: 34,
    borderWidth: 6,
    borderColor: "rgba(255,255,255,0.95)",
    overflow: "hidden",
    boxShadow: "0 40px 70px rgba(40,80,200,0.28), 0 0 0 1px rgba(150,175,230,0.4)",
  },
  notch: { position: "absolute", top: 8, alignSelf: "center", width: 70, height: 16, borderRadius: 8, backgroundColor: "rgba(20,30,60,0.85)", zIndex: 2 },
  mockHello: { fontSize: 13, color: glass.muted },
  mockName: { fontSize: 20, fontWeight: "800", color: glass.ink },
  mockSection: { fontSize: 11, fontWeight: "700", color: glass.text, letterSpacing: 0.5 },
  mockRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 8, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.85)", borderWidth: 1, borderColor: "rgba(220,230,250,0.9)" },
  mockRowIcon: { width: 24, height: 24, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  mockRowTitle: { fontSize: 11, fontWeight: "700", color: glass.ink },
  mockRowText: { fontSize: 10, color: glass.muted },
  mockCard: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.9)", borderWidth: 1, borderColor: "rgba(220,230,250,0.9)" },
  mockTabs: { flexDirection: "row", justifyContent: "space-around", paddingVertical: 10, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.9)" },
});
