// Landing page (liquid glass): hero with a floating stack of glass result
// cards, the programme at a glance, a swipeable feature carousel, the mobile
// app section with a phone mock-up, and the call to action.
import React, { useRef, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { GradientButton, glass, type IconName } from "../../../ui/auth/AuthKit";
import { GlassIcon } from "../../../ui/GlassIcon";
import { GlassButton } from "../../../ui/auth/AuthLayout";
import { APP_NAME } from "../../../ui/theme";
import { LanguageToggle } from "../../../ui/LanguageToggle";
import { tr, useLang } from "../../../core/i18n/i18n";
import { Annotation, Appear, Float, GlassChip, GlassStack, PhoneMock, Ribbon } from "../landing/LandingArt";
import type { ScreenProps } from "../../../app/navigation/types";

// The LP-ADDE programme followed by the 2024 and 2025 cohorts.
const STATS = (): [string, string][] => [
  ["6", tr("Semesters, S1 to S6", "Semestres, S1 à S6")],
  ["180", tr("ECTS credits", "Crédits ECTS")],
  ["25", tr("Teaching units", "Unités d'enseignement")],
  ["56", tr("Courses", "Cours")],
];

const FEATURES = (): { icon: IconName; title: string; text: string }[] => [
  { icon: "document-text-outline", title: tr("Published marks", "Notes publiées"), text: tr("CA, Medians and normal-session marks once they are official.", "Notes de CC, médianes et notes de session normale dès qu'elles sont officielles.") },
  { icon: "sparkles-outline", title: tr("Live averages", "Moyennes en direct"), text: tr("Teaching-unit averages and credits earned, calculated for you.", "Moyennes des unités d'enseignement et crédits obtenus, calculés pour vous.") },
  { icon: "bar-chart-outline", title: tr("Rank & attestations", "Rang et attestations"), text: tr("Your private class position and signed attestation of rank.", "Votre rang dans la promotion, strictement privé, et votre attestation de rang signée.") },
  { icon: "school-outline", title: tr("Your programme", "Votre programme"), text: tr("All six semesters with units, coefficients and hours.", "Les six semestres avec les unités, les coefficients et les volumes horaires.") },
  { icon: "shield-checkmark-outline", title: tr("Private & secure", "Privé et sécurisé"), text: tr("Only you see your results, and every change is audited.", "Vous seul voyez vos résultats, et chaque modification est consignée dans le journal d'audit.") },
];

function SectionLabel({ index, label }: { index: string; label: string }) {
  return (
    <View style={s.label}>
      <View style={s.labelSlash} />
      <View>
        <Text style={s.labelIndex}>{index}</Text>
        <Text style={s.labelText}>{label}</Text>
      </View>
    </View>
  );
}

export function WelcomeScreen({ navigation }: ScreenProps<"Welcome">) {
  useLang();
  const features = FEATURES();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const compact = width < 360;
  const pad = wide ? 48 : 20;
  const content = Math.min(1120, width) - pad * 2;
  const heroSize = wide ? 26 : width < 360 ? 13 : width < 400 ? 15 : 17;
  const h1 = Math.round(heroSize * 2.65); // ≈ 45 px on a phone, 69 px on desktop
  const h2 = wide ? 46 : width < 380 ? 30 : 34;

  const signIn = () => navigation.navigate("SignIn");
  const register = () => navigation.navigate("RequestCode", { purpose: "register" });

  // Feature carousel
  const cardWidth = wide ? 250 : Math.min(260, content * 0.78);
  const carousel = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [slide, setSlide] = useState(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setSlide(Math.round(e.nativeEvent.contentOffset.x / (cardWidth + 14)));
  const go = (to: number) => {
    const next = Math.max(0, Math.min(features.length - 1, to));
    carousel.current?.scrollTo({ x: next * (cardWidth + 14), animated: true });
    setSlide(next);
  };

  return (
    <LinearGradient colors={["#F4F7FE", "#EAF0FD", "#E6EDFC"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={{ paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
          <View style={{ width: content, alignSelf: "center" }}>
            {/* ── Top bar ─────────────────────────────────────────── */}
            <View style={s.topBar}>
              <View style={s.brand} accessibilityRole="header" accessibilityLabel={APP_NAME}>
                <Image source={require("../../../../assets/saint-jean-logo.png")} resizeMode="contain" style={{ width: compact ? 84 : 98, height: compact ? 40 : 47 }} />
                <View style={s.brandDivider} />
                <Text style={s.brandLabel}>{tr("RESULTS", "RÉSULTATS")}</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
                <LanguageToggle />
                <Pressable accessibilityRole="button" onPress={signIn} style={({ pressed }) => [s.pill, pressed && s.pillPressed]}>
                  <Text style={s.pillText}>{tr("Sign in", "Se connecter")}</Text>
                </Pressable>
                {wide && (
                  <Pressable accessibilityRole="button" onPress={register} style={({ pressed }) => [s.pillBlue, pressed && s.pillPressed]}>
                    <Text style={[s.pillText, { color: "white" }]}>{tr("Get started", "Commencer")}</Text>
                    <Ionicons name="arrow-forward" size={16} color="white" />
                  </Pressable>
                )}
              </View>
            </View>

            {/* ── Hero ───────────────────────────────────────────── */}
            <View style={[s.hero, wide && { flexDirection: "row", alignItems: "center" }]}>
              <Ribbon style={{ width: width * 1.2, height: 160, top: wide ? 40 : 250, left: -width * 0.4 }} />
              <Appear style={[{ gap: 18 }, wide && { flex: 1.05 }]}>
                <View style={{ gap: 4 }}>
                  <Text style={s.eyebrow}>{tr("BUILT FOR SAINT JEAN INGENIEUR STUDENTS", "CONÇU POUR LES ÉTUDIANTS DE SAINT JEAN INGÉNIEUR")}</Text>
                  <Text style={s.eyebrowBy}>{tr("BY SJI STUDENTS", "PAR DES ÉTUDIANTS DE SJI")}</Text>
                </View>
                <Text style={[s.h1, { fontSize: h1, lineHeight: h1 * 1.06 }]}>
                  {tr("Every result,", "Chaque résultat,")}{"\n"}{tr("every semester,", "chaque semestre,")}{"\n"}
                  <Text style={{ color: glass.blue }}>{tr("one trusted place", "un seul endroit fiable")}</Text>
                </Text>
                <Text style={[s.lead, wide && { fontSize: 18, lineHeight: 28 }]}>
                  {tr("Follow your marks, averages, credits and rank in the official results app of Saint Jean Ingénieur.", "Suivez vos notes, moyennes, crédits et votre rang dans l'application officielle des résultats de Saint Jean Ingénieur.")}
                </Text>
                <View style={[s.ctaRow, !wide && { flexDirection: "column", alignItems: "stretch" }]}>
                  <View style={wide ? { width: 250 } : { alignSelf: "stretch" }}>
                    <GradientButton label={tr("Get started", "Commencer")} onPress={register} />
                  </View>
                  <View style={wide ? { width: 180 } : { alignSelf: "stretch" }}>
                    <GlassButton label={tr("Sign in", "Se connecter")} icon="log-in-outline" onPress={signIn} />
                  </View>
                </View>
                <View style={s.trust}>
                  <View style={{ flexDirection: "row" }}>
                    {(["school", "ribbon", "shield-checkmark"] as IconName[]).map((name, i) => (
                      <View key={name} style={{ marginLeft: i ? -8 : 0 }}>
                        <GlassIcon name={name} size={44} tone={(["blue", "violet", "green"] as const)[i]} solid />
                      </View>
                    ))}
                  </View>
                  <Text style={s.trustText}>{tr("Official programme records · secure student access", "Dossiers officiels du programme · accès étudiant sécurisé")}</Text>
                </View>
              </Appear>

              <Appear delay={200} style={[s.artWrap, wide && { flex: 1 }]}>
                <GlassStack size={wide ? 380 : Math.min(320, content)} />
                <Annotation text={tr("Your marks, live", "Vos notes, en direct")} style={{ position: "absolute", left: wide ? 0 : 4, top: wide ? 40 : 6 }} />
                <Float distance={6} duration={3000} delay={400} style={{ position: "absolute", right: wide ? 10 : 0, bottom: wide ? 30 : 6 }}>
                  <GlassChip icon="trophy-outline" title={tr("Your results", "Vos résultats")} text={tr("Marks · averages · rank", "Notes · moyennes · rang")} color="#5B5BD6" />
                </Float>
              </Appear>
            </View>

            {/* ── Programme at a glance ───────────────────────────── */}
            <Appear delay={320}>
              <View style={s.statsCard}>
                <Text style={s.statsTitle}>{tr("LP-ADDE · Professional Bachelor's Degree", "LP-ADDE · Licence professionnelle")}</Text>
                <View style={s.statsGrid}>
                  {STATS().map(([value, label]) => (
                    <View key={label} style={[s.stat, { width: wide ? "23%" : "47%" }]}>
                      <Text style={s.statValue}>{value}</Text>
                      <Text style={s.statLabel}>{label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </Appear>

            {/* ── 01 Approach + feature carousel ──────────────────── */}
            <View style={[s.section, wide && { flexDirection: "row", gap: 28, alignItems: "stretch" }]}>
              <LinearGradient colors={["rgba(255,255,255,0.75)", "rgba(150,185,255,0.55)", "rgba(60,115,255,0.75)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.approach, wide && { width: 330 }]}>
                <SectionLabel index="01" label={tr("OUR APPROACH", "NOTRE APPROCHE")} />
                <Text style={[s.h2, { fontSize: h2 * 0.85, lineHeight: h2 * 0.98 }]}>{tr("A smarter way to follow your studies", "Une façon plus intelligente de suivre vos études")}</Text>
                <Text style={s.body}>{tr("Everything you need to turn effort into official, verified results.", "Tout ce qu'il faut pour transformer vos efforts en résultats officiels et vérifiés.")}</Text>
                <Pressable onPress={signIn} accessibilityRole="link" style={({ pressed }) => [s.linkTouch, pressed && s.linkPressed]}>
                  <Text style={s.link}>{tr("Explore my results", "Consulter mes résultats")}</Text>
                  <Ionicons name="arrow-forward" size={16} color={glass.link} />
                </Pressable>
              </LinearGradient>

              <View style={{ flex: 1, gap: 14, marginTop: wide ? 0 : 18 }}>
                <ScrollView
                  ref={carousel}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={cardWidth + 14}
                  decelerationRate="fast"
                  onScroll={onScroll}
                  scrollEventThrottle={32}
                  contentContainerStyle={{ gap: 14, paddingVertical: 10, paddingRight: 20 }}
                >
                  {features.map((f) => (
                    <View key={f.title} style={[s.feature, { width: cardWidth }]}>
                      <GlassIcon name={f.icon} size={52} solid />
                      <Text style={s.featureTitle}>{f.title}</Text>
                      <Text style={s.featureText}>{f.text}</Text>
                      <Pressable onPress={signIn} accessibilityRole="link" style={({ pressed }) => [s.linkTouch, { marginTop: "auto" }, pressed && s.linkPressed]}>
                        <Text style={s.featureLink}>{tr("Sign in to view", "Se connecter pour consulter")}</Text>
                        <Ionicons name="arrow-forward" size={14} color={glass.link} />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
                <View style={s.carouselBar}>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {features.map((f, i) => (
                      <View key={f.title} style={[s.dot, i === slide && s.dotOn]} />
                    ))}
                  </View>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={tr("Previous feature", "Fonctionnalité précédente")} onPress={() => go(slide - 1)} style={({ pressed }) => [s.arrow, pressed && s.arrowPressed]}>
                      <Ionicons name="chevron-back" size={18} color={glass.ink} />
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={tr("Next feature", "Fonctionnalité suivante")} onPress={() => go(slide + 1)} style={({ pressed }) => [s.arrow, pressed && s.arrowPressed]}>
                      <Ionicons name="chevron-forward" size={18} color={glass.ink} />
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>

            {/* ── 02 Mobile app ───────────────────────────────────── */}
            <View style={[s.section, wide && { flexDirection: "row", alignItems: "center", gap: 40 }]}>
              <View style={[{ gap: 16 }, wide && { flex: 1 }]}>
                <SectionLabel index="02" label={tr("MOBILE APP", "APPLICATION MOBILE")} />
                <Text style={[s.h2, { fontSize: h2, lineHeight: h2 * 1.12 }]}>
                  {tr("Your semester", "Votre semestre")}{"\n"}
                  <Text style={{ color: glass.blue }}>{tr("in your hands", "entre vos mains")}</Text>
                </Text>
                <Text style={s.body}>
                  {tr("Made for Android first. Get notified when a mark is published, download your result statement and your signed attestation, wherever you are.", "Conçue d'abord pour Android. Soyez averti dès la publication d'une note, téléchargez votre relevé de notes et votre attestation signée, où que vous soyez.")}
                </Text>
                <View style={{ gap: 10 }}>
                  {[
                    ["notifications-outline", tr("Notified the moment a result is published", "Notification dès la publication d'un résultat")],
                    ["download-outline", tr("Result statements and attestations as PDF", "Relevés de notes et attestations en PDF")],
                    ["lock-closed-outline", tr("Secured by your institutional account", "Sécurisé par votre compte institutionnel")],
                  ].map(([icon, text]) => (
                    <View key={text} style={s.check}>
                      <View style={s.checkIcon}>
                        <Ionicons name={icon as IconName} size={16} color={glass.blue} />
                      </View>
                      <Text style={s.checkText}>{text}</Text>
                    </View>
                  ))}
                </View>
              </View>
              <View style={[s.phoneWrap, wide && { flex: 1 }]}>
                <Ribbon angle={-24} style={{ width: 520, height: 140, top: 160, left: -140 }} colors={["rgba(120,160,255,0.05)", "rgba(96,140,255,0.28)", "rgba(160,190,255,0.05)"]} />
                <Float distance={8} duration={3600}>
                  <PhoneMock width={wide ? 250 : 220} />
                </Float>
                <Float distance={7} duration={3000} delay={500} style={{ position: "absolute", left: wide ? 10 : -6, top: wide ? 70 : 6 }}>
                  <GlassChip icon="checkmark" title={tr("Published results", "Résultats publiés")} text={tr("Available when released", "Disponibles dès leur publication")} />
                </Float>
                <Float distance={6} duration={3400} delay={900} style={{ position: "absolute", right: wide ? 10 : -6, top: wide ? 190 : 112 }}>
                  <GlassChip icon="ribbon-outline" title={tr("Attestations", "Attestations")} text={tr("Official, downloadable PDFs", "PDF officiels téléchargeables")} color="#5B5BD6" />
                </Float>
                <Float distance={5} duration={4000} delay={300} style={{ position: "absolute", left: wide ? 40 : -6, bottom: wide ? 40 : 2 }}>
                  <GlassChip icon="trending-up" title={tr("Semester average", "Moyenne du semestre")} text={tr("Calculated from published results", "Calculée à partir des résultats publiés")} color="#1D7A46" />
                </Float>
              </View>
            </View>

            {/* ── 03 Call to action ───────────────────────────────── */}
            <View style={s.section}>
              <View style={s.ctaImage}>
                <Image source={require("../../../../assets/study-office-background.png")} resizeMode="cover" style={[StyleSheet.absoluteFill, { borderRadius: 30 }]} />
                <LinearGradient colors={["rgba(244,247,254,0.96)", "rgba(234,240,253,0.82)", "rgba(37,99,255,0.25)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 30 }]} />
                <View style={{ gap: 16, padding: wide ? 40 : 22 }}>
                  <SectionLabel index="03" label={tr("READY TO START?", "PRÊT À COMMENCER ?")} />
                  <Text style={[s.h2, { fontSize: h2, lineHeight: h2 * 1.12 }]}>
                    {tr("Turn your effort", "Donnez à vos efforts")}{"\n"}{tr("into ", "")}<Text style={{ color: glass.blue }}>{tr("what's next", "une suite à leur mesure")}</Text>
                  </Text>
                  <Text style={s.body}>{tr("Create your account with your matricule and your institutional email. It takes a minute.", "Créez votre compte avec votre matricule et votre adresse e-mail institutionnelle. Cela ne prend qu'une minute.")}</Text>
                  <View style={[s.ctaRow, !wide && { flexDirection: "column", alignItems: "stretch" }]}>
                    <View style={wide ? { width: 310 } : { alignSelf: "stretch" }}>
                      <GradientButton label={tr("Create my account", "Créer mon compte")} icon="person-add-outline" onPress={register} />
                    </View>
                    <View style={wide ? { width: 190 } : { alignSelf: "stretch" }}>
                      <GlassButton label={tr("I have an account", "J'ai déjà un compte")} icon="log-in-outline" onPress={signIn} />
                    </View>
                  </View>
                  <View style={s.brandCard}>
                    <Image source={require("../../../../assets/saint-jean-logo.png")} resizeMode="contain" style={{ width: 92, height: 44 }} />
                    <Text style={s.brandText}>{tr("Results.", "Résultats.")}{"\n"}{tr("Programme.", "Programme.")}{"\n"}{tr("Rank.", "Rang.")}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={tr("Sign in", "Se connecter")} onPress={signIn} style={({ pressed }) => [s.brandArrow, pressed && s.arrowPressed]}>
                      <Ionicons name="arrow-forward" size={20} color={glass.ink} />
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>

            {/* ── Footer ──────────────────────────────────────────── */}
            <View style={s.footer}>
              <Text style={s.footerText}>© {new Date().getFullYear()} {APP_NAME} · Institut Universitaire Saint Jean</Text>
              <Text style={s.footerText}>{tr("Official records · Private by design", "Dossiers officiels · Confidentialité dès la conception")}</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const frost = {
  backgroundColor: "rgba(255,255,255,0.6)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.95)",
  boxShadow: "0 12px 30px rgba(58,86,160,0.12), inset 0 1px 0 rgba(255,255,255,0.9)",
} as const;

const s = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10 },
  brand: { ...frost, backgroundColor: "rgba(255,255,255,0.82)", flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 20, paddingVertical: 5, paddingLeft: 10, paddingRight: 14 },
  brandDivider: { width: 1, height: 26, backgroundColor: "rgba(30,91,255,0.18)" },
  brandLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 2, color: glass.blue },
  pill: { ...frost, borderRadius: 99, paddingHorizontal: 20, paddingVertical: 12, minHeight: 46, justifyContent: "center" },
  pillBlue: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 99, paddingHorizontal: 18, paddingVertical: 11, backgroundColor: glass.blue, boxShadow: "0 8px 18px rgba(30,91,255,0.3)" },
  pillPressed: { transform: [{ scale: 0.96 }], borderColor: "rgba(30,91,255,0.4)", boxShadow: "0 0 0 4px rgba(30,91,255,0.12), 0 10px 24px rgba(30,91,255,0.24)" },
  pillText: { fontSize: 14, fontWeight: "700", color: glass.ink },
  hero: { gap: 26, paddingTop: 14 },
  eyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 2, color: glass.text },
  eyebrowBy: { fontSize: 16, fontWeight: "900", letterSpacing: 3, color: glass.blue },
  h1: { fontWeight: "800", color: glass.ink, letterSpacing: -1.2 },
  lead: { fontSize: 16, lineHeight: 25, color: glass.text, maxWidth: 520 },
  ctaRow: { flexDirection: "row", gap: 12, alignItems: "center", flexWrap: "wrap" },
  trust: { flexDirection: "row", alignItems: "center", gap: 12 },
  trustDot: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "white" },
  trustText: { flex: 1, fontSize: 12, lineHeight: 17, color: glass.text },
  artWrap: { alignItems: "center", justifyContent: "center", minHeight: 300 },
  statsCard: { ...frost, borderRadius: 26, padding: 18, gap: 14, marginTop: 22 },
  statsTitle: { fontSize: 12, fontWeight: "700", letterSpacing: 1.5, color: glass.text, textTransform: "uppercase" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "space-between" },
  stat: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.7)", borderWidth: 1, borderColor: "rgba(225,233,250,0.9)" },
  statValue: { fontSize: 30, fontWeight: "800", color: glass.ink, letterSpacing: -0.5 },
  statLabel: { fontSize: 13, color: glass.text, marginTop: 2 },
  section: { marginTop: 46 },
  approach: { borderRadius: 30, padding: 22, gap: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.9)", boxShadow: "0 20px 40px rgba(40,90,240,0.18)" },
  label: { flexDirection: "row", alignItems: "center", gap: 10 },
  labelSlash: { width: 2, height: 30, backgroundColor: glass.blue, borderRadius: 1, transform: [{ rotate: "20deg" }] },
  labelIndex: { fontSize: 11, fontWeight: "700", color: glass.blue },
  labelText: { fontSize: 11, fontWeight: "700", letterSpacing: 2, color: glass.text },
  h2: { fontWeight: "800", color: glass.ink, letterSpacing: -0.8 },
  body: { fontSize: 15, lineHeight: 23, color: glass.text, maxWidth: 520 },
  link: { fontSize: 15, fontWeight: "700", color: glass.link },
  linkTouch: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 12, paddingVertical: 3, paddingHorizontal: 5, alignSelf: "flex-start" },
  linkPressed: { backgroundColor: "rgba(30,91,255,0.1)", transform: [{ scale: 0.98 }], boxShadow: "0 0 0 3px rgba(30,91,255,0.08)" },
  feature: { ...frost, borderRadius: 24, padding: 18, gap: 10, minHeight: 210 },
  featureIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(231,239,255,0.95)" },
  featureTitle: { fontSize: 17, fontWeight: "800", color: glass.ink },
  featureText: { fontSize: 14, lineHeight: 21, color: glass.text },
  featureLink: { fontSize: 14, fontWeight: "700", color: glass.link },
  carouselBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingRight: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "rgba(30,91,255,0.2)" },
  dotOn: { width: 22, backgroundColor: glass.blue },
  arrow: { ...frost, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  arrowPressed: { backgroundColor: "rgba(221,234,255,0.98)", borderColor: "rgba(30,91,255,0.32)", transform: [{ scale: 0.9 }], boxShadow: "0 0 0 4px rgba(30,91,255,0.12), 0 10px 20px rgba(30,91,255,0.18)" },
  check: { flexDirection: "row", alignItems: "center", gap: 12 },
  checkIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(231,239,255,0.95)" },
  checkText: { flex: 1, fontSize: 14, lineHeight: 20, color: glass.ink },
  phoneWrap: { alignItems: "center", justifyContent: "center", paddingVertical: 30, marginTop: 10, minHeight: 500 },
  ctaImage: { borderRadius: 30, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.95)", boxShadow: "0 24px 50px rgba(40,90,240,0.16)" },
  brandCard: { ...frost, flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 22, padding: 14, marginTop: 8, alignSelf: "flex-start" },
  brandText: { fontSize: 14, lineHeight: 19, fontWeight: "600", color: glass.ink },
  brandArrow: { ...frost, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  footer: { marginTop: 30, gap: 6, alignItems: "center" },
  footerText: { fontSize: 12, color: glass.muted, textAlign: "center" },
});
