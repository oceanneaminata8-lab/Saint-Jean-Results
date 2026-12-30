import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLang } from "../core/i18n/i18n";

export type IdCardData = {
  year: string;
  matricule: string;
  name: string;
  filiere: string;
  specialite: string;
  level: string;
  section: "ANGLOPHONE" | "FRANCOPHONE" | "UNASSIGNED";
  sex?: "M" | "F" | null;
  birthDate?: string | null;
  birthPlace?: string | null;
  picture?: string | null;
  // Photo actions under the picture; the card never offers to delete the photo.
  photoActions?: React.ReactNode;
};

type Lang = "fr" | "en";
const T = {
  fr: { ministry: "MINISTÈRE DE L'ENSEIGNEMENT SUPÉRIEUR", title: "CARTE D'ÉTUDIANT", year: "Année Académique", matricule: "Matricule", name: "Nom(s)", born: "Né(e) le", at: "à", sex: "Sexe", M: "Masculin", F: "Féminin", track: "Filière", specialty: "Spécialité", level: "Niveau", section: "Section", ANGLOPHONE: "Anglophone", FRANCOPHONE: "Francophone", UNASSIGNED: "Non défini", director: "Le Directeur", stampTop: "République du Cameroun", stampMid: "Le Directeur", stampBottom: "Institut Saint Jean", photo: "Photo" },
  en: { ministry: "MINISTRY OF HIGHER EDUCATION", title: "STUDENT CARD", year: "Academic Year", matricule: "Matricule", name: "Name(s)", born: "Born on", at: "in", sex: "Sex", M: "Male", F: "Female", track: "Programme type", specialty: "Specialty", level: "Level", section: "Section", ANGLOPHONE: "Anglophone", FRANCOPHONE: "Francophone", UNASSIGNED: "Not set", director: "The Director", stampTop: "Republic of Cameroon", stampMid: "The Director", stampBottom: "Institut Saint Jean", photo: "Photo" },
};
const dateOf = (iso: string, lang: Lang) => new Date(iso).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });


// Institut Saint Jean student card, same layout as the printed card, English by default with an FR/EN switch.
export function StudentIdCard(d: IdCardData) {
  const { lang: appLang } = useLang();
  const [lang, setLang] = React.useState<Lang>(appLang);
  React.useEffect(() => setLang(appLang), [appLang]);
  const t = T[lang];
  const born = d.birthDate ? `${dateOf(d.birthDate, lang)}${d.birthPlace ? `  ${t.at}  ${d.birthPlace}` : ""}` : null;
  const rows: [string, string][] = [
    [t.matricule, d.matricule],
    [t.name, d.name],
    ...(born ? [[t.born, born] as [string, string]] : []),
    ...(d.sex ? [[t.sex, t[d.sex]] as [string, string]] : []),
    [t.track, d.filiere],
    [t.specialty, d.specialite],
    [t.level, d.level],
    [t.section, t[d.section]],
  ];
  return (
    <LinearGradient colors={["#DDF3D0", "#B9E2A4", "#CFEBC0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.card}>
      <View style={s.flag}>
        <View style={[s.band, { backgroundColor: "#1E8A3C" }]} />
        <View style={[s.band, { backgroundColor: "#E0332B" }]} />
        <View style={[s.band, { backgroundColor: "#F5C518" }]} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={lang === "fr" ? "Switch to English" : "Passer en français"}
        onPress={() => setLang(lang === "fr" ? "en" : "fr")}
        hitSlop={8}
        style={s.lang}
      >
        <Text style={[s.langText, lang === "fr" && s.langOn]}>FR</Text>
        <Text style={s.langText}>·</Text>
        <Text style={[s.langText, lang === "en" && s.langOn]}>EN</Text>
      </Pressable>
      <View style={s.head}>
        <Image source={require("../../assets/saint-jean-logo.png")} style={s.logo} resizeMode="contain" />
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Text style={s.ministry}>{t.ministry}</Text>
          <Text style={s.school}>INSTITUT SAINT JEAN</Text>
          <Text style={s.small}>B.P. 749 Yaoundé · Tél. (+237) 657 079 807 / 651 369 696</Text>
        </View>
      </View>
      <View style={s.title}>
        <Text style={s.titleText}>{t.title}</Text>
      </View>
      <Text style={s.year}>{t.year} : {d.year.replace(/[–—-]/g, "/")}</Text>
      <View style={s.body}>
        <View style={{ flex: 1, gap: 4 }}>
          {rows.map(([k, v]) => (
            <Text key={k} style={s.row}>
              <Text style={s.key}>{k} : </Text>
              {v}
            </Text>
          ))}
        </View>
        <View style={{ alignItems: "center", gap: 6 }}>
          <View style={s.photo}>
            {d.picture ? (
              <Image source={{ uri: d.picture }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
            ) : (
              <Text style={s.noPhoto}>{t.photo}</Text>
            )}
          </View>
          {d.photoActions}
        </View>
      </View>
      <View style={s.foot}>
        <View style={s.stamp}>
          <Text style={s.stampSmall}>{t.stampTop.toUpperCase()}</Text>
          <Text style={s.stampBig}>{t.stampMid.toUpperCase()}</Text>
          <Text style={s.stampSmall}>{t.stampBottom.toUpperCase()}</Text>
        </View>
        <Text style={s.director}>{t.director}</Text>
      </View>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 18, padding: 14, gap: 8, overflow: "hidden", borderWidth: 1, borderColor: "rgba(60,120,50,0.35)" },
  flag: { position: "absolute", top: 0, left: 0, right: 0, height: 6, flexDirection: "row" },
  band: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  logo: { width: 56, height: 56 },
  ministry: { fontSize: 8, fontWeight: "700", color: "#222", textAlign: "right" },
  school: { fontSize: 17, fontWeight: "900", color: "#1E4FD6", letterSpacing: 0.3 },
  small: { fontSize: 8, color: "#222", textAlign: "right" },
  title: { backgroundColor: "#2F6FE0", borderRadius: 4, paddingVertical: 3, alignItems: "center" },
  titleText: { color: "#fff", fontWeight: "900", letterSpacing: 1.5, fontSize: 13 },
  year: { textAlign: "center", fontWeight: "800", fontSize: 13, color: "#111" },
  body: { flexDirection: "row", gap: 10, alignItems: "flex-end" },
  row: { fontSize: 12, fontWeight: "700", color: "#111" },
  key: { fontWeight: "500", color: "#2B3A2B" },
  photo: { width: 84, height: 104, backgroundColor: "#2F6FE0", borderRadius: 4, overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#fff" },
  noPhoto: { color: "#fff", fontWeight: "700", fontSize: 12 },
  lang: { position: "absolute", top: 12, left: 14, flexDirection: "row", gap: 4, zIndex: 2 },
  langText: { fontSize: 10, fontWeight: "700", color: "rgba(20,40,20,0.45)" },
  langOn: { color: "#1E4FD6" },
  foot: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 10 },
  stamp: { width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: "rgba(200,40,50,0.75)", alignItems: "center", justifyContent: "center", transform: [{ rotate: "-12deg" }], padding: 4 },
  stampSmall: { fontSize: 4.5, fontWeight: "800", color: "rgba(200,40,50,0.85)", textAlign: "center" },
  stampBig: { fontSize: 7, fontWeight: "900", color: "rgba(200,40,50,0.9)", textAlign: "center", marginVertical: 2 },
  director: { fontWeight: "900", fontSize: 12, color: "#111" },
});
