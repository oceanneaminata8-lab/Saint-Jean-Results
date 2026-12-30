// Course hero: a themed backdrop that suggests the subject of the course (database, network, maths…),
// the published result under the title, and the course facts underneath instead of loose text above.
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { GlassIcon } from "./GlassIcon";
import { colors } from "./ui";
import { useLang, tr } from "../core/i18n/i18n";

type McIcon = React.ComponentProps<typeof MaterialCommunityIcons>["name"];
type Theme = { icon: McIcon; motif: McIcon[]; colors: [string, string, string]; about: [string, string] };

// First match wins, so "Database Programming" is a database course, not a programming one.
// `about` is the subject in one line, shown until a course has its own description.
const THEMES: [RegExp, Theme][] = [
  [/database|sgbd|sql|data ?model|base de données|bases de données/i, { icon: "database", motif: ["table-key", "database-search", "file-tree"], colors: ["#0A2F7A", "#1558C8", "#2E86F0"], about: ["Design, query and administer relational databases with SQL.", "Concevoir, interroger et administrer des bases de données relationnelles avec SQL."] }],
  [/\.net|c#|csharp/i, { icon: "language-csharp", motif: ["console", "code-braces", "application-brackets"], colors: ["#2B1B7A", "#4B2FC8", "#7A5CF0"], about: ["Build applications in C# on the .NET platform.", "Développer des applications en C# sur la plateforme .NET."] }],
  [/web|html|css|javascript|front|internet/i, { icon: "web", motif: ["language-html5", "language-css3", "language-javascript"], colors: ["#0B4F6C", "#0E86B0", "#31B6E0"], about: ["Create web pages and web applications with HTML, CSS and JavaScript.", "Créer des pages et des applications web avec HTML, CSS et JavaScript."] }],
  [/network|réseau|reseau|telecom|protocol/i, { icon: "lan", motif: ["router-wireless", "server-network", "cloud-outline"], colors: ["#0B3F4A", "#0F7C8C", "#2BB5C4"], about: ["How computers connect and exchange data: networks and protocols.", "Comment les ordinateurs se connectent et échangent des données : réseaux et protocoles."] }],
  [/secur|sécur|cyber|crypt/i, { icon: "shield-lock", motif: ["key-variant", "lock-outline", "incognito"], colors: ["#13294B", "#244B8F", "#3F72C9"], about: ["Protect systems and data against attacks.", "Protéger les systèmes et les données contre les attaques."] }],
  [/mobile|android|ios/i, { icon: "cellphone", motif: ["android", "apple", "gesture-tap"], colors: ["#0E3B43", "#117A6A", "#2FB296"], about: ["Design and build apps for phones and tablets.", "Concevoir et développer des applications pour téléphones et tablettes."] }],
  [/merise|uml|conception|modeling|modélisation/i, { icon: "vector-polyline", motif: ["sitemap-outline", "shape-outline", "draw"], colors: ["#4A1B3A", "#8F2F6E", "#C95C9C"], about: ["Analyse needs and model an information system before building it.", "Analyser les besoins et modéliser un système d'information avant de le réaliser."] }],
  [/système d.information|systèmes d.information|information system/i, { icon: "sitemap", motif: ["account-group-outline", "file-document-multiple-outline", "database-outline"], colors: ["#1B3A4A", "#2F6E8F", "#5CA2C9"], about: ["How an organisation collects, stores and shares its information.", "Comment une organisation collecte, stocke et partage ses informations."] }],
  [/architecture|ordinateur|hardware|electron|operating|linux|unix/i, { icon: "chip", motif: ["memory", "harddisk", "server"], colors: ["#1B2B3A", "#33506B", "#5683A6"], about: ["Inside the computer: processor, memory, storage and the operating system.", "Au cœur de l'ordinateur : processeur, mémoire, stockage et système d'exploitation."] }],
  [/logique|logic/i, { icon: "gate-and", motif: ["gate-or", "gate-not", "sigma"], colors: ["#3A1B6B", "#6A35B8", "#9A68E0"], about: ["Propositional logic and Boolean reasoning for computing.", "Logique propositionnelle et raisonnement booléen pour l'informatique."] }],
  [/math|algebra|algèbre|statistic|probab|calcul|discrète|discrete/i, { icon: "function-variant", motif: ["sigma", "math-integral", "chart-bell-curve"], colors: ["#3A1B6B", "#6A35B8", "#9A68E0"], about: ["Mathematical tools for computer science.", "Outils mathématiques pour l'informatique."] }],
  [/english|anglais/i, { icon: "translate", motif: ["book-open-variant", "earth", "chat-outline"], colors: ["#6B2A1B", "#B8502F", "#E58A5C"], about: ["Practical English for study and work.", "Anglais pratique pour les études et le travail."] }],
  [/communication|orale|écrite|expression|français|francais/i, { icon: "account-voice", motif: ["microphone-outline", "file-document-edit-outline", "presentation"], colors: ["#6B2A1B", "#B8502F", "#E58A5C"], about: ["Speak, write and present clearly in a professional setting.", "S'exprimer, rédiger et présenter clairement en contexte professionnel."] }],
  [/réflexion|reflexion|humaine|human|ethic|éthique|philosoph/i, { icon: "head-lightbulb-outline", motif: ["scale-balance", "heart-outline", "lightbulb-on-outline"], colors: ["#4A3A12", "#8A6A20", "#C9A23A"], about: ["Reflection on the person, values and life in society.", "Réflexion sur la personne, les valeurs et la vie en société."] }],
  [/econom|numérique|manage|gestion|entrepreneur|project|projet|account|market|law|droit/i, { icon: "briefcase-variant", motif: ["chart-line", "cash-multiple", "domain"], colors: ["#3A3A12", "#7A7420", "#B5AA38"], about: ["The economic and business side of the digital world.", "Le versant économique et commercial du monde numérique."] }],
  [/algorithm|algorithmique|structure de données|data structure/i, { icon: "graph-outline", motif: ["sort-ascending", "file-tree-outline", "code-braces"], colors: ["#0A2F7A", "#1558C8", "#2E86F0"], about: ["Solve problems step by step and organise data efficiently.", "Résoudre des problèmes pas à pas et organiser efficacement les données."] }],
  [/program|object|objet|java|python|langage c|en c\b|code|software|logiciel|développ|develop/i, { icon: "code-braces", motif: ["language-java", "console", "bug-outline"], colors: ["#0A2F7A", "#1558C8", "#2E86F0"], about: ["Write, test and debug programs.", "Écrire, tester et déboguer des programmes."] }],
];
const FALLBACK: Theme = { icon: "school", motif: ["book-open-variant", "pencil-outline", "lightbulb-on-outline"], colors: ["#0C3897", "#185BDD", "#3B82FF"], about: ["A course of your programme.", "Un cours de votre programme."] };
// The course title decides; the teaching-unit title only helps when the course title says nothing.
const match = (text: string) => THEMES.find(([re]) => re.test(text))?.[1];
export const themeForCourse = (title: string, unitTitle = ""): Theme => match(title) ?? match(unitTitle) ?? FALLBACK;

// Subject backdrop: the main symbol large on the right, related symbols scattered around it.
function Art({ theme, scale = 1 }: { theme: Theme; scale?: number }) {
  const spots = [
    { right: 128 * scale, top: 10 * scale, size: 34 * scale, o: 0.16 },
    { right: 150 * scale, bottom: 14 * scale, size: 28 * scale, o: 0.12 },
    { right: 8 * scale, bottom: 8 * scale, size: 30 * scale, o: 0.14 },
  ];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={s.circleA} />
      <View style={s.circleB} />
      <View style={{ position: "absolute", right: 14 * scale, top: 8 * scale }}>
        <MaterialCommunityIcons name={theme.icon} size={118 * scale} color="rgba(255,255,255,0.2)" />
      </View>
      {theme.motif.map((name, i) => (
        <View key={name} style={{ position: "absolute", right: spots[i].right, top: spots[i].top, bottom: spots[i].bottom }}>
          <MaterialCommunityIcons name={name} size={spots[i].size} color={`rgba(255,255,255,${spots[i].o})`} />
        </View>
      ))}
    </View>
  );
}

function SubjectTag({ theme, code }: { theme: Theme; code: string }) {
  return (
    <View style={s.tag}>
      <MaterialCommunityIcons name={theme.icon} size={15} color="#FFFFFF" />
      <Text style={s.code}>{code}</Text>
    </View>
  );
}

export type CourseCoverData = { code: string; title: string; description?: string | null; teachingUnit: { title: string } };

// Course card for lists: subject backdrop, name, description and publication status.
export function CourseCover({ course, published, total, onPress }: { course: CourseCoverData; published: number; total: number; onPress?: () => void }) {
  useLang();
  const theme = themeForCourse(course.title, course.teachingUnit.title);
  const status = published === 0 ? tr("Not published", "Non publiée") : published === total ? tr("Published", "Publiée") : tr(`${published} of ${total} published`, `${published} sur ${total} publiées`);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${course.title}, ${status}`} style={({ pressed }) => [s.shadow, pressed && { transform: [{ scale: 0.985 }] }]}>
      <LinearGradient colors={theme.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.banner, { minHeight: 150, padding: 18 }]}>
        <Art theme={theme} scale={0.85} />
        <View style={s.coverTop}>
          <SubjectTag theme={theme} code={course.code} />
          <View style={[s.status, published ? s.statusOn : s.statusOff]}>
            <Text style={[s.statusText, { color: published ? "#0B6B3A" : "#FFFFFF" }]}>{status}</Text>
          </View>
        </View>
        <Text style={s.title} numberOfLines={2}>{course.title}</Text>
        <Text style={s.about} numberOfLines={2}>{course.description || tr(theme.about[0], theme.about[1])}</Text>
      </LinearGradient>
    </Pressable>
  );
}

export type CourseFacts = {
  code: string;
  title: string;
  description?: string | null;
  coefficient: number;
  maxScore: number;
  curriculumSemester: number;
  teachingUnit: { code: string; title: string; credits: number };
};

export function CourseBanner({ course, value, extra }: { course: CourseFacts; value: string; extra?: string }) {
  useLang();
  const theme = themeForCourse(course.title, course.teachingUnit.title);
  return (
    <View style={{ gap: 10 }}>
      <View style={s.shadow}>
        <LinearGradient colors={theme.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.banner}>
          <Art theme={theme} />
          <View style={[s.coverTop, { marginBottom: "auto" }]}>
            <SubjectTag theme={theme} code={course.code} />
          </View>
          <Text style={s.title}>{course.title}</Text>
          <Text style={s.about}>{course.description || tr(theme.about[0], theme.about[1])}</Text>
          <View style={s.top}>
            <GlassIcon name="school-outline" size={34} tone="onDark" />
            <Text style={s.label}>{tr("Published assessments", "Évaluations publiées")}</Text>
          </View>
          <Text style={s.value}>{value}</Text>
          {!!extra && <Text style={s.extra}>{extra}</Text>}
        </LinearGradient>
      </View>
      <View style={s.facts}>
        <View style={s.chips}>
          <Chip text={course.code} strong />
          <Chip text={`Coef. ${course.coefficient}`} />
          <Chip text={tr(`${course.teachingUnit.credits} credits`, `${course.teachingUnit.credits} crédits`)} />
          <Chip text={tr(`Semester ${course.curriculumSemester}`, `Semestre ${course.curriculumSemester}`)} />
          <Chip text={tr(`Out of ${course.maxScore}`, `Sur ${course.maxScore}`)} />
        </View>
        <Text style={s.unit}>
          {course.teachingUnit.code} · {course.teachingUnit.title}
        </Text>
      </View>
    </View>
  );
}

function Chip({ text, strong = false }: { text: string; strong?: boolean }) {
  return (
    <View style={[s.chip, strong && s.chipStrong]}>
      <Text style={[s.chipText, strong && { color: "#FFFFFF" }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  shadow: { borderRadius: 26, boxShadow: "0 14px 30px rgba(20,60,150,0.28)" },
  banner: { borderRadius: 26, padding: 20, gap: 10, minHeight: 168, overflow: "hidden", justifyContent: "flex-end" },
  coverTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: "auto" },
  circleA: { position: "absolute", width: 220, height: 220, borderRadius: 110, right: -70, top: -90, backgroundColor: "rgba(255,255,255,0.10)" },
  circleB: { position: "absolute", width: 140, height: 140, borderRadius: 70, right: 60, bottom: -80, backgroundColor: "rgba(255,255,255,0.07)" },
  tag: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.28)", borderWidth: 1, borderColor: "rgba(255,255,255,0.35)" },
  code: { color: "#FFFFFF", fontSize: 12, fontWeight: "800", letterSpacing: 0.8 },
  status: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 12 },
  statusOn: { backgroundColor: "#D7F5E4" },
  statusOff: { backgroundColor: "rgba(255,255,255,0.2)", borderWidth: 1, borderColor: "rgba(255,255,255,0.45)" },
  statusText: { fontSize: 11, fontWeight: "800" },
  title: { color: "#FFFFFF", fontSize: 20, fontWeight: "800", letterSpacing: -0.3, maxWidth: "85%" },
  about: { color: "rgba(255,255,255,0.88)", fontSize: 13, lineHeight: 18, fontWeight: "500", maxWidth: "88%" },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  label: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  value: { color: "#FFFFFF", fontSize: 34, fontWeight: "800", letterSpacing: -0.6 },
  extra: { color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: "600" },
  facts: { gap: 8, paddingHorizontal: 2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.9)", borderWidth: 1, borderColor: "rgba(120,160,255,0.35)" },
  chipStrong: { backgroundColor: colors.blue, borderColor: colors.blue },
  chipText: { fontSize: 12, fontWeight: "800", color: colors.ink },
  unit: { fontSize: 13, lineHeight: 18, color: "#4A5C7D" },
});
