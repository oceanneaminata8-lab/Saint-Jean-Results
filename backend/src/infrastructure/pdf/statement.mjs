// Relevé de notes of a student's published results, laid out like the institution's official transcript.
// The signatures are left blank: the administration signs the printed or digital copy.
import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";
import { localizeOfficial } from "../database/curriculum/catalogue.mjs";

const LOGO = fileURLToPath(new URL("../../../public/saint-jean-logo.png", import.meta.url));

// shortcut: points follow the legend printed on the transcript; the mark bounds are read off issued transcripts and E from 7/20 continues them, the institution must confirm the bounds.
const GRADES = [
  [17, "A+", 4.0], [16, "A", 3.7], [14, "B+", 3.3], [13, "B", 3.0], [12, "B-", 2.7],
  [11, "C+", 2.3], [10, "C", 2.0], [9, "C-", 1.7], [8, "D", 1.3], [7, "E", 1.0], [0, "F", 0],
];
const gradeOf = (score) => GRADES.find(([min]) => score >= min);
const MENTION_FROM = [3.7, 3.3, 2.7, 2.0, 1.0, 0];
const TX = {
  fr: {
    republic: "RÉPUBLIQUE DU CAMEROUN", motto: "PAIX-TRAVAIL-PATRIE", ministry: "MINISTÈRE DE L'ENSEIGNEMENT SUPÉRIEUR", univ: "UNIVERSITÉ DE YAOUNDÉ I",
    school: "ÉCOLE NATIONALE SUPÉRIEURE POLYTECHNIQUE DE YAOUNDÉ", title: "RELEVÉ DE NOTES - Année Académique", name: "Nom de l'Étudiant(e)  ", ref: (l) => `N° ………/ISJ/DPISJ/RP/SCO/LicenceProfessionnelle${l}Annee`, matricule: "N° Matricule : ",
    born: "Né(e) le : ", at: "À", track: "Cycle/Filière : ", sex: "Sexe : ", M: "MASCULIN", F: "FÉMININ", entry: "Année d'entrée au niveau I : ", level: "Niveau", semester: "Semestre",
    cols: ["Code UE", "Code Matière", "Intitulé de l'Unité d'enseignement et matière", "Note/20", "Grade", "Décision", "Crédits", "Session"],
    session: "Normale", resit: "Rattrapage", discipline: "DISCIPLINE :", penalties: "Pénalités", bilan: "BILAN", bilanCols: ["Désignation", "Crédits obtenus", "MGP/4", "Mention"], result: "Résultats",
    mentions: ["Excellent", "Très Bien", "Bien", "Assez Bien", "Passable", "Insuffisant"],
    decision: "Décision :   CA : Capitalisé ; CANT : Capitalisé Non Transférable ; NC : Non Capitalisé ; CPC : Capitalisé Par Compensation ; EL : Éliminé",
    grades: "Grades et MGP sur 4 :   A+:4 ; A:[3,7-4[ ; B+:[3,3-3,7[ ; B:[3-3,3[ ; B-:[2,7-3[ ; C+:[2,3-2,7[ ; C:[2-2,3[ ; C-:[1,7-2[ ; D:[1,3-1,7[ ; E:[1-1,3[ ; F:[0-1[",
    place: "Yaoundé, le", head: "Le Responsable Pédagogique", director: "Le Directeur de SJI", sign: "Signature à apposer par l'administration",
    nb: "N.B. Il n'est délivré qu'un relevé de notes gratuit. Le titulaire peut établir et faire certifier des copies conformes.", locale: "fr-FR",
  },
  en: {
    republic: "REPUBLIC OF CAMEROON", motto: "PEACE-WORK-FATHERLAND", ministry: "MINISTRY OF HIGHER EDUCATION", univ: "UNIVERSITY OF YAOUNDÉ I",
    school: "NATIONAL ADVANCED SCHOOL OF ENGINEERING OF YAOUNDÉ", title: "ACADEMIC TRANSCRIPT - Academic Year", name: "Student name: ", ref: (l) => `No. ………/ISJ/DPISJ/RP/SCO/ProfessionalLicence${l}Year`, matricule: "Matricule No.: ",
    born: "Born on: ", at: "in", track: "Cycle/Programme: ", sex: "Sex: ", M: "MALE", F: "FEMALE", entry: "Year of entry at level I: ", level: "Level", semester: "Semester",
    cols: ["Unit code", "Course code", "Title of teaching unit and course", "Mark/20", "Grade", "Decision", "Credits", "Session"],
    session: "Regular", resit: "Resit", discipline: "DISCIPLINE:", penalties: "Penalties", bilan: "SUMMARY", bilanCols: ["Designation", "Credits earned", "GPA/4", "Honours"], result: "Results",
    mentions: ["Excellent", "Very Good", "Good", "Fairly Good", "Pass", "Fail"],
    decision: "Decision:   CA: Capitalised; CANT: Capitalised Non-Transferable; NC: Not Capitalised; CPC: Capitalised by Compensation; EL: Eliminated",
    grades: "Grades and GPA out of 4:   A+:4; A:[3.7-4[; B+:[3.3-3.7[; B:[3-3.3[; B-:[2.7-3[; C+:[2.3-2.7[; C:[2-2.3[; C-:[1.7-2[; D:[1.3-1.7[; E:[1-1.3[; F:[0-1[",
    place: "Yaoundé,", head: "The Academic Head", director: "The Director of SJI", sign: "Signature to be affixed by the administration",
    nb: "N.B. Only one transcript is issued free of charge. The holder may make copies and have them certified.", locale: "en-GB",
  },
};
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI"];
const fr = (n) => n.toFixed(2);
const dash = (s) => String(s ?? "").replace(/[–—]/g, "-");

const WIDTHS = [44, 56, 172, 40, 34, 44, 38, 90];
const X0 = 40;
const WIDTH = WIDTHS.reduce((a, w) => a + w, 0);

export function writeStatement(res, data) {
  const { status, period, results, lang = "en" } = localizeOfficial(data, data.lang);
  const t = TX[lang] ?? TX.en;
  const dateFr = (d) => d.toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" });
  const dateOf = (iso) => (iso ? dateFr(new Date(iso)) : "");
  const pdf = new PDFDocument({ size: "A4", margin: 40, info: { Title: "Academic transcript", Author: "Institut Saint Jean" } });
  pdf.on("error", (error) => res.destroy(error));
  pdf.pipe(res);
  const final = results.finals[0];

  const centered = (text, x, w, y, size, opts = {}) =>
    pdf.font(opts.bold ? "Helvetica-Bold" : "Helvetica").fontSize(size).fillColor("#000").text(text, x, y, { width: w, align: "center" });
  centered(t.republic, 40, 230, 36, 8, { bold: true });
  centered(t.motto, 40, 230, 46, 8, { bold: true });
  centered(t.ministry, 40, 230, 56, 8, { bold: true });
  centered("SAINT JEAN INGENIEUR", 40, 230, 66, 8, { bold: true });
  pdf.image(LOGO, 105, 80, { fit: [100, 42], align: "center" });
  centered(t.republic, 320, 235, 36, 8, { bold: true });
  centered(t.motto, 320, 235, 46, 8, { bold: true });
  centered(t.univ, 320, 235, 56, 8, { bold: true });
  centered(t.school, 320, 235, 66, 8, { bold: true });

  pdf.font("Helvetica-Bold").fontSize(13).text(`${t.title} ${dash(period.year)}`, 40, 130, { width: WIDTH, align: "center" });
  const lv = period.level ?? status.level;
  const level = ROMAN[lv] || String(lv ?? "");
  pdf.font("Helvetica").fontSize(8).text(t.ref(level), 40, 146, { width: WIDTH, align: "center" });
  const lines = [
    [[t.name, status.name.toUpperCase()], [t.matricule, status.matricule]],
    [[t.born, `${dateOf(status.birthDate)}${status.birthPlace ? `    ${t.at}  ${status.birthPlace.toUpperCase()}` : ""}`], [t.track, `LIC/${status.program}`]],
    [[t.sex, status.sex ? t[status.sex] : ""], [t.entry, `${dash(status.intake)}      ${t.level}: ${level}`]],
  ];
  let y = 160;
  const info = (k, v, x, w) => {
    pdf.font("Helvetica").fontSize(8.5).text(k, x, y, { continued: true, width: w }).font("Helvetica-Bold").text(v);
    return pdf.y;
  };
  for (const [[k1, v1], [k2, v2]] of lines) y = Math.max(info(k1, v1, 40, 262), info(k2, v2, 305, 250)) + 2;

  // Table
  y += 6;
  pdf.font("Helvetica-Bold").fontSize(9).text(`${t.semester} ${period.semester}`, X0, y);
  y += 13;
  // A cell is a text or [text, number of columns it spans]; text is cut to the cell, never wrapped.
  const row = (cells, opts = {}) => {
    const h = 15;
    if (y + h > 740) { pdf.addPage(); y = 40; }
    if (opts.fill) pdf.rect(X0, y, WIDTH, h).fill(opts.fill);
    let i = 0;
    for (const c of cells) {
      const [text, span = 1] = Array.isArray(c) ? c : [c];
      const x = X0 + WIDTHS.slice(0, i).reduce((a, w) => a + w, 0);
      const w = WIDTHS.slice(i, i + span).reduce((a, b) => a + b, 0);
      pdf.rect(x, y, w, h).stroke("#000");
      pdf.font(opts.bold ? "Helvetica-Bold" : "Helvetica").fontSize(7.5).fillColor("#000")
        .text(String(text ?? ""), x + 3, y + 4, { width: w - 6, height: 9, ellipsis: true, align: opts.center || i >= 3 ? "center" : "left" });
      i += span;
    }
    y += h;
  };
  row(t.cols, { bold: true, center: true, fill: "#E4E4E4" });
  const session = (c) => `${c.session === "RESIT" ? t.resit : t.session} ${dash(period.year)}`;
  let points = 0;
  let earned = 0;
  let total = 0;
  const units = final?.teachingUnits ?? [];
  for (const u of [...units].sort((a, b) => a.code.localeCompare(b.code))) {
    const [, grade, pts] = gradeOf(u.average);
    const decision = u.validated ? "CA" : "NC";
    row([u.code, [u.title, 2], fr(u.average), grade, decision, `${u.creditsEarned}/${u.credits}`, ""], { bold: true, fill: "#D9D9D9" });
    for (const c of u.courses) {
      const [, g] = gradeOf(c.score);
      const ok = u.validated ? "CA" : "NC";
      row(["", c.code, c.title, fr(c.score), g, ok, `${u.validated ? c.coefficient : 0}/${c.coefficient}`, session(c)]);
    }
    points += pts * u.credits;
    earned += u.creditsEarned;
    total += u.credits;
  }
  row([[t.discipline, 2], t.penalties, [(results.penalties?.[0]?.points ?? 0).toFixed(1), 5]]);
  y += 8;
  const mgp = total ? points / total : 0;
  const mention = t.mentions[MENTION_FROM.findIndex((min) => mgp >= min)];
  const bilan = [t.bilanCols, [t.result, earned.toFixed(1), fr(mgp), mention]];
  pdf.font("Helvetica-Bold").fontSize(8).text(`${t.bilan}  ${t.semester.toUpperCase()} ${period.semester}`, X0, y);
  y += 11;
  const bw = [130, 160, 120, 105];
  for (const r of bilan) {
    let x = X0;
    r.forEach((t, i) => {
      pdf.rect(x, y, bw[i], 15).stroke("#000");
      pdf.font(r === bilan[0] || i === 0 ? "Helvetica-Bold" : "Helvetica-Bold").fontSize(8).text(t, x + 3, y + 4, { width: bw[i] - 6, align: "center", lineBreak: false });
      x += bw[i];
    });
    y += 15;
  }
  y += 18;
  pdf.moveTo(X0, y).lineTo(X0 + WIDTH, y).dash(1, { space: 2 }).stroke("#555").undash();
  y += 6;
  pdf.font("Helvetica").fontSize(6.5).fillColor("#222")
    .text(t.decision, X0, y, { width: WIDTH })
    .text(t.grades, X0, y + 10, { width: WIDTH });
  y += 40;
  pdf.font("Helvetica").fontSize(8.5).fillColor("#000").text(`${t.place} ${dateFr(new Date())}`, X0, y, { width: WIDTH, align: "right" });
  y += 16;
  pdf.text(t.head, X0, y);
  pdf.text(t.director, X0, y, { width: WIDTH, align: "right" });
  pdf.font("Helvetica-Oblique").fontSize(7).fillColor("#666")
    .text(t.sign, X0, y + 70, { width: WIDTH, align: "center" });
  pdf.font("Helvetica").fontSize(7).fillColor("#000")
    .text(t.nb, X0, 790, { width: WIDTH, align: "center" });
  pdf.end();
}
