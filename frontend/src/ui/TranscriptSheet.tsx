// The published semester as the institution's paper relevé de notes (same layout as the PDF statement).
// Drawn at paper width and scaled to the screen; "Zoom" shows it larger with sideways scrolling.
// The signatures are left blank: the administration signs the official copy.
import React, { useEffect, useState } from "react";
import { useLang, tr } from "../core/i18n/i18n";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Final, StudentStatus } from "../domain/types";
import { ROMAN, gradeOf, transcriptSummary } from "../domain/transcript";

type Lang = "fr" | "en";
const T = {
  fr: {
    republic: "RÉPUBLIQUE DU CAMEROUN", motto: "PAIX-TRAVAIL-PATRIE", ministry: "MINISTÈRE DE L'ENSEIGNEMENT SUPÉRIEUR", univ: "UNIVERSITÉ DE YAOUNDÉ I",
    school: "ÉCOLE NATIONALE SUPÉRIEURE POLYTECHNIQUE DE YAOUNDÉ", institute: "INSTITUT UNIVERSITAIRE SAINT JEAN", title: "RELEVÉ DE NOTES - Année Académique",
    name: "Nom de l'Étudiant(e)", matricule: "N° Matricule :", born: "Né(e) le :", at: "À", track: "Cycle/Filière :", sex: "Sexe :", M: "MASCULIN", F: "FÉMININ",
    entry: "Année d'entrée au niveau I :", level: "Niveau :", semester: "Semestre",
    cols: ["Code UE", "Code Matière", "Intitulé de l'Unité d'enseignement et matière", "Note/20", "Grade", "Décision", "Crédits", "Session"],
    session: "Normale", resit: "Rattrapage", discipline: "DISCIPLINE :", penalties: "Pénalités", bilan: "BILAN", bilanCols: ["Désignation", "Crédits obtenus", "MGP/4", "Mention"], result: "Résultats",
    mentions: ["Excellent", "Très Bien", "Bien", "Assez Bien", "Passable", "Insuffisant"],
    decision: "CA : Capitalisé ; CANT : Capitalisé Non Transférable ; NC : Non Capitalisé ; CPC : Capitalisé Par Compensation ; EL : Éliminé",
    decisionLabel: "Décision :", gradesLabel: "Grades et MGP sur 4 :",
    grades: "A+:4 ; A:[3,7-4[ ; B+:[3,3-3,7[ ; B:[3-3,3[ ; B-:[2,7-3[ ; C+:[2,3-2,7[ ; C:[2-2,3[ ; C-:[1,7-2[ ; D:[1,3-1,7[ ; E:[1-1,3[ ; F:[0-1[",
    place: "Yaoundé, le", head: "Le Responsable Pédagogique", director: "Le Directeur de SJI", sign: "Signature et cachet de l'administration",
    nb: "N.B. Il n'est délivré qu'un relevé de notes gratuit. Le titulaire peut établir et faire certifier des copies conformes.", locale: "fr-FR",
    ref: (lvl: string) => `N° ………/ISJ/DPISJ/RP/SCO/LicenceProfessionnelle${lvl}Annee`,
  },
  en: {
    republic: "REPUBLIC OF CAMEROON", motto: "PEACE-WORK-FATHERLAND", ministry: "MINISTRY OF HIGHER EDUCATION", univ: "UNIVERSITY OF YAOUNDÉ I",
    school: "NATIONAL ADVANCED SCHOOL OF ENGINEERING OF YAOUNDÉ", institute: "SAINT JEAN UNIVERSITY INSTITUTE", title: "ACADEMIC TRANSCRIPT - Academic Year",
    name: "Student name", matricule: "Matricule No.:", born: "Born on:", at: "in", track: "Cycle/Programme:", sex: "Sex:", M: "MALE", F: "FEMALE",
    entry: "Year of entry at level I:", level: "Level:", semester: "Semester",
    cols: ["Unit code", "Course code", "Title of teaching unit and course", "Mark/20", "Grade", "Decision", "Credits", "Session"],
    session: "Regular", resit: "Resit", discipline: "DISCIPLINE:", penalties: "Penalties", bilan: "SUMMARY", bilanCols: ["Designation", "Credits earned", "GPA/4", "Honours"], result: "Results",
    mentions: ["Excellent", "Very Good", "Good", "Fairly Good", "Pass", "Fail"],
    decision: "CA: Capitalised; CANT: Capitalised Non-Transferable; NC: Not Capitalised; CPC: Capitalised by Compensation; EL: Eliminated",
    decisionLabel: "Decision:", gradesLabel: "Grades and GPA out of 4:",
    grades: "A+:4; A:[3.7-4[; B+:[3.3-3.7[; B:[3-3.3[; B-:[2.7-3[; C+:[2.3-2.7[; C:[2-2.3[; C-:[1.7-2[; D:[1.3-1.7[; E:[1-1.3[; F:[0-1[",
    place: "Yaoundé,", head: "The Academic Head", director: "The Director of SJI", sign: "Signature and stamp of the administration",
    nb: "N.B. Only one transcript is issued free of charge. The holder may make copies and have them certified.", locale: "en-GB",
    ref: (lvl: string) => `No. ………/ISJ/DPISJ/RP/SCO/ProfessionalLicence${lvl}Year`,
  },
};

const W = 600; // paper width in points (A4 ≈ 595)
const COLS = [47, 60, 183, 43, 36, 47, 40, 96]; // sums to 552 = W - 2 × 24
const GREY = "#D9D9D9";
const dash = (s: string | null | undefined) => (s ?? "").replace(/[–—]/g, "-");

export function TranscriptSheet({
  final,
  status,
  penalty = 0,
  year,
  level,
  semester,
}: {
  final: Final;
  status: StudentStatus;
  penalty?: number; // discipline points of the semester
  year: string;
  level: number;
  semester: number; // curriculum semester, as printed ("Semestre 1")
}) {
  const { lang: appLang } = useLang();
  const [lang, setLang] = useState<Lang>(appLang);
  useEffect(() => setLang(appLang), [appLang]);
  const [zoom, setZoom] = useState(false);
  const [avail, setAvail] = useState(0);
  const [height, setHeight] = useState(0);
  const t = T[lang];
  const scale = zoom ? 1.35 : avail / W;
  const date = (d: Date) => d.toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" });
  const lvl = ROMAN[level] ?? String(level);
  const { earned, mgp, mention } = transcriptSummary(final);
  const session = (c: Final["courses"][number]) => `${c.session === "RESIT" ? t.resit : t.session} ${dash(year)}`;
  const units = [...final.teachingUnits].sort((a, b) => a.code.localeCompare(b.code));

  return (
    <View style={{ gap: 10 }} onLayout={(e) => setAvail(e.nativeEvent.layout.width)}>
      <View style={s.toolbar}>
        <Toggle on={lang === "fr"} label="FR" onPress={() => setLang("fr")} />
        <Toggle on={lang === "en"} label="EN" onPress={() => setLang("en")} />
        <View style={{ flex: 1 }} />
        <Toggle on={zoom} label={zoom ? tr("Fit to screen", "Ajuster à l'écran") : tr("Zoom", "Agrandir")} onPress={() => setZoom(!zoom)} />
      </View>
      {avail > 0 && (
        <ScrollView horizontal scrollEnabled={zoom} showsHorizontalScrollIndicator={zoom}>
          <View style={{ width: W * scale, height: height * scale }}>
            <View
              onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
              style={[s.paper, { transform: [{ scale }], transformOrigin: "top left" }]}
            >
              <Image source={require("../../assets/saint-jean-logo.png")} style={s.watermark} resizeMode="contain" />

              <View style={s.header}>
                <View style={s.headBlock}>
                  <Text style={s.headBold}>{t.republic}</Text>
                  <Text style={s.headBold}>{t.motto}</Text>
                  <Text style={s.headBold}>{t.ministry}</Text>
                  <Text style={s.headBold}>SAINT JEAN INGENIEUR</Text>
                  <Image source={require("../../assets/saint-jean-logo.png")} style={s.logo} resizeMode="contain" />
                  <Text style={s.headSmall}>{t.institute}</Text>
                </View>
                <View style={s.headBlock}>
                  <Text style={s.headBold}>{t.republic}</Text>
                  <Text style={s.headBold}>{t.motto}</Text>
                  <Text style={s.headBold}>{t.univ}</Text>
                  <Text style={s.headBold}>{t.school}</Text>
                </View>
              </View>

              <Text style={s.title}>
                {t.title} {dash(year)}
              </Text>
              <Text style={s.ref}>{t.ref(lvl)}</Text>

              <View style={s.info}>
                <Line k={t.name} v={status.name.toUpperCase()} />
                <Line k={t.matricule} v={status.matricule} right />
              </View>
              <View style={s.info}>
                <Line k={t.born} v={`${status.birthDate ? date(new Date(status.birthDate)) : "—"}${status.birthPlace ? `      ${t.at}  ${status.birthPlace.toUpperCase()}` : ""}`} />
                <Line k={t.track} v={`LIC/${status.program}`} right />
              </View>
              <View style={s.info}>
                <Line k={t.sex} v={status.sex ? t[status.sex] : "—"} />
                <Line k={t.entry} v={`${dash(status.intake)}      ${t.level} ${lvl}`} right />
              </View>

              <View style={s.table}>
                <View style={[s.row, { backgroundColor: "#FFFFFF" }]}>
                  <Text style={[s.cell, s.bold, { flex: 1, paddingVertical: 2 }]}>
                    {t.semester} {semester}
                  </Text>
                </View>
                <Row cells={t.cols} bold />
                {units.map((u) => {
                  const [, grade] = gradeOf(u.average);
                  return (
                    <React.Fragment key={u.id}>
                      <View style={s.row}>
                        <Cell w={COLS[0]} text={u.code} bold fill />
                        <Cell w={COLS[1] + COLS[2]} text={u.title} bold fill />
                        {[u.average.toFixed(2), grade, u.validated ? "CA" : "NC", `${u.creditsEarned}/${u.credits}`].map((v, i) => (
                          <Cell key={i} w={COLS[3 + i]} text={v} bold center fill />
                        ))}
                        <Cell w={COLS[7]} text="" fill last />
                      </View>
                      {u.courses.map((c) => (
                          <Row
                            key={c.courseId}
                            cells={["", c.code, c.title, c.score.toFixed(2), gradeOf(c.score)[1], u.validated ? "CA" : "NC", `${u.validated ? c.coefficient : 0}/${c.coefficient}`, session(c)]}
                          />
                        ))}
                    </React.Fragment>
                  );
                })}
                <View style={[s.row, { borderBottomWidth: 0 }]}>
                  <Cell w={COLS[0] + COLS[1]} text={t.discipline} bold />
                  <Cell w={COLS[2]} text={t.penalties} />
                  <Cell w={COLS.slice(3).reduce((a, b) => a + b, 0)} text={penalty.toFixed(1)} center last />
                </View>
              </View>

              <Text style={[s.small, s.bold, { marginTop: 6 }]}>
                {t.bilan} {t.semester.toUpperCase()} {semester}
              </Text>
              <View style={s.table}>
                {[t.bilanCols, [t.result, earned.toFixed(1), mgp.toFixed(2), t.mentions[mention]]].map((r, ri) => (
                  <View key={ri} style={[s.row, ri === 1 && { borderBottomWidth: 0 }]}>
                    {r.map((v, i) => (
                      <Cell key={i} w={[150, 152, 125, 125][i]} text={v} bold center last={i === 3} />
                    ))}
                  </View>
                ))}
              </View>

              <View style={s.rule} />
              <Text style={s.legend}>
                <Text style={s.bold}>{t.decisionLabel} </Text>
                {t.decision}
              </Text>
              <Text style={s.legend}>
                <Text style={s.bold}>{t.gradesLabel} </Text>
                {t.grades}
              </Text>

              <Text style={[s.text, { textAlign: "right", marginTop: 14 }]}>
                {t.place} {date(new Date())}
              </Text>
              <View style={s.signs}>
                {[t.head, t.director].map((who) => (
                  <View key={who} style={s.sign}>
                    <Text style={s.text}>{who}</Text>
                    <View style={s.signBox}>
                      <Text style={s.signHint}>{t.sign}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <View style={[s.rule, { borderStyle: "solid", marginTop: 18 }]} />
              <Text style={[s.legend, { textAlign: "center" }]}>{t.nb}</Text>
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function Line({ k, v, right = false }: { k: string; v: string; right?: boolean }) {
  return (
    <Text style={[s.text, right ? { width: 280 } : { flex: 1 }]} numberOfLines={2}>
      {k} <Text style={s.bold}>{v}</Text>
    </Text>
  );
}

function Row({ cells, bold = false }: { cells: string[]; bold?: boolean }) {
  return (
    <View style={[s.row, bold && { backgroundColor: "#ECECEC" }]}>
      {cells.map((v, i) => (
        <Cell key={i} w={COLS[i]} text={v} bold={bold} center={i >= 3 || bold} last={i === COLS.length - 1} />
      ))}
    </View>
  );
}

function Cell({ w, text, bold, center, fill, last }: { w: number; text: string; bold?: boolean; center?: boolean; fill?: boolean; last?: boolean }) {
  return (
    <View style={[s.cellBox, { width: w }, fill && { backgroundColor: GREY }, last && { borderRightWidth: 0 }]}>
      <Text style={[s.cell, bold && s.bold, center && { textAlign: "center" }]} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

function Toggle({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={6} style={[s.toggle, on && s.toggleOn]}>
      <Text style={[s.toggleText, on && { color: "#FFFFFF" }]}>{label}</Text>
    </Pressable>
  );
}

const INK = "#111111";
const s = StyleSheet.create({
  toolbar: { flexDirection: "row", alignItems: "center", gap: 8 },
  toggle: { minHeight: 36, paddingHorizontal: 14, justifyContent: "center", borderRadius: 18, borderWidth: 1, borderColor: "rgba(30,79,214,0.35)", backgroundColor: "#FFFFFF" },
  toggleOn: { backgroundColor: "#1E4FD6", borderColor: "#1E4FD6" },
  toggleText: { fontSize: 13, fontWeight: "800", color: "#1E4FD6" },
  paper: { width: W, paddingHorizontal: 24, paddingTop: 22, paddingBottom: 14, backgroundColor: "#FDFDFB", borderWidth: StyleSheet.hairlineWidth, borderColor: "#C8C8C8" },
  watermark: { position: "absolute", width: 300, height: 300, left: (W - 300) / 2, top: 300, opacity: 0.06 },
  header: { flexDirection: "row", justifyContent: "space-between" },
  headBlock: { width: 270, alignItems: "center" },
  headBold: { fontSize: 8, fontWeight: "700", color: INK, textAlign: "center", lineHeight: 11 },
  headSmall: { fontSize: 5.5, fontWeight: "700", color: "#7A4E2D", letterSpacing: 0.3 },
  logo: { width: 70, height: 34, marginTop: 6 },
  title: { marginTop: 14, fontSize: 14, fontWeight: "800", color: INK, textAlign: "center" },
  ref: { marginTop: 2, fontSize: 7.5, color: INK, textAlign: "center" },
  info: { flexDirection: "row", marginTop: 4 },
  text: { fontSize: 8.5, color: INK },
  small: { fontSize: 8, color: INK },
  bold: { fontWeight: "800" },
  table: { marginTop: 4, borderWidth: 0.8, borderColor: INK },
  row: { flexDirection: "row", borderBottomWidth: 0.6, borderColor: INK, minHeight: 14 },
  cellBox: { borderRightWidth: 0.6, borderColor: INK, justifyContent: "center", paddingHorizontal: 3, paddingVertical: 1.5 },
  cell: { fontSize: 7, color: INK, paddingHorizontal: 3 },
  rule: { marginTop: 24, borderTopWidth: 0.8, borderColor: "#555555", borderStyle: "dashed" },
  legend: { marginTop: 4, fontSize: 6.5, color: "#222222" },
  signs: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  sign: { width: 230, alignItems: "center", gap: 6 },
  signBox: { width: 190, height: 110, borderRadius: 4, borderWidth: 0.8, borderColor: "#B0B0B0", borderStyle: "dashed", alignItems: "center", justifyContent: "flex-end", paddingBottom: 6 },
  signHint: { fontSize: 6.5, fontStyle: "italic", color: "#8A8A8A" },
});
