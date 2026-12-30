// Official documents: the programme (teaching grid) and the rank attestation.
import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";
import { localizeOfficial } from "../database/curriculum/catalogue.mjs";
import { programmeContent } from "../database/curriculum/lp-adde-2019.content.mjs";

const LOGO = fileURLToPath(new URL("../../../public/saint-jean-logo.png", import.meta.url));
const INK = "#13356B";
const MUTED = "#42546C";
const BODY = "#1E2A3A";
const BORDER = "#9AA9BE";
const ADDRESS = "B.P 749, Yaoundé, Cameroun / Site : www.institutsaintjean.org / Email : info@institutsaintjean.org / Tél : (+237) 657 07 98 07 / 651 36 96 96";

function open(res, title, options = {}) {
  const pdf = new PDFDocument({ size: "A4", margin: 42, info: { Title: title, Author: "Saint Jean Ingénieur" }, ...options });
  pdf.on("error", (error) => res.destroy(error));
  pdf.pipe(res);
  return pdf;
}

// Bilingual institutional header, as on the institute's documents.
function header(pdf) {
  const top = 36;
  pdf.fontSize(8).fillColor(MUTED);
  pdf.text("République du Cameroun\nPaix – Travail – Patrie\nMinistère de l'Enseignement Supérieur\nUniversité de Yaoundé I\nSaint Jean Ingénieur", 42, top, { width: 170, align: "center" });
  pdf.text("Republic of Cameroon\nPeace – Work – Fatherland\nMinistry of Higher Education\nUniversity of Yaoundé I\nSaint Jean Ingénieur", 383, top, { width: 170, align: "center" });
  pdf.image(LOGO, 247, top, { width: 100 });
  pdf.y = 120;
  pdf.x = 42;
}

// Fixed wording of the two documents, per language.
const TX = {
  en: {
    programme: "TRAINING PROGRAMS", degreeTitle: "PROFESSIONAL BACHELOR'S DEGREE (LICENCE PROFESSIONNELLE)", year: (y, r) => `Academic year ${y} · Revision ${r}`,
    responsibility: "Scientific and technical responsibility", version: (v) => `Version of ${v}`, intakes: "Followed by the cohorts admitted in",
    meta: { degree: "Degree", track: "Purpose / Track", field: "Field", major: "Major (Mention)", specialization: "Specialization (Parcours)", option: "Option" },
    grid: "Teaching Grid", abbreviations: "Abbreviations: TU = Teaching Unit (UE); Coef. = coefficient; CM = lectures (cours magistraux); TD = tutorials (travaux dirigés); TP = practical work (travaux pratiques); TI = independent/personal study (travail individuel de l'étudiant); hours (H).",
    semester: (l, n) => `Bachelor's Degree – Year ${l} – Semester ${n}`, cols: ["TU Code", "TU Title", "TU Credits", "Course Code", "Course Title", "Coef.", "CM", "TD", "TP", "TI", "TOTAL"], total: "TOTAL",
    descriptions: "Course Descriptions", level: (l, n) => `LEVEL L${l}: Semester ${n}`, tu: "TU", objectives: "Objectives", prerequisites: "Prerequisites", content: "Content", methods: "Teaching methods", keywords: "Keywords", references: "Reference works",
    noDescription: "The description of this course is provided by the teacher at the start of the semester.", page: (n, c) => `Page ${n} of ${c}`,
    generated: (d) => `Made available by the administration. Generated ${d}.`, colon: ":",
    attestation: "ATTESTATION OF RANK", reference: "Reference",
    certifies: (a) => `The undersigned certifies that ${a.name}, matricule ${a.matricule}, student of the ${a.degree}, ${a.programme}, ` +
      `cohort ${a.cohort}, enrolled in level L${a.level} for the academic year ${a.yearLabel}, obtained at the end of ` +
      `${a.semesterName} (curriculum semester S${a.curriculumSemester}) the following official result:`,
    rank: (p, t) => `Rank: ${p}${p === 1 ? "st" : p === 2 ? "nd" : p === 3 ? "rd" : "th"} out of ${t} students of the class`,
    average: (v) => `Semester average: ${v} / 20`, credits: (e, t) => `Credits earned: ${e} / ${t}`,
    ties: "Tied averages share the same rank (competition ranking). This attestation is issued for all legal purposes.",
    place: (d) => `Yaoundé, ${d}`, signed: (s) => `Electronically signed · signature ${s}…`, unsigned: "NOT SIGNED: draft for the administration", verify: "Verify this document:",
  },
  fr: {
    programme: "PROGRAMMES DE FORMATION", degreeTitle: "LICENCE PROFESSIONNELLE", year: (y, r) => `Année académique ${y} · Révision ${r}`,
    responsibility: "Responsabilité scientifique et technique", version: (v) => `Version du ${v}`, intakes: "Suivi par les promotions admises en",
    meta: { degree: "Diplôme", track: "Finalité", field: "Domaine", major: "Mention", specialization: "Parcours", option: "Option" },
    grid: "Grille des enseignements", abbreviations: "Abréviations : UE = Unité d'enseignement ; Coef. = coefficient ; CM = cours magistraux ; TD = travaux dirigés ; TP = travaux pratiques ; TI = travail individuel de l'étudiant ; heures (H).",
    semester: (l, n) => `Licence – Niveau L${l} – Semestre ${n}`, cols: ["Code UE", "Intitulé UE", "Crédits UE", "Code cours", "Intitulé du cours", "Coef.", "CM", "TD", "TP", "TI", "TOTAL"], total: "TOTAL PAR PARCOURS",
    descriptions: "Descriptifs des enseignements", level: (l, n) => `NIVEAU L${l} : Semestre ${n}`, tu: "UE", objectives: "Objectifs", prerequisites: "Prérequis", content: "Contenu", methods: "Méthodes pédagogiques", keywords: "Mots-clés", references: "Ouvrages de référence",
    noDescription: "Le descriptif de cet enseignement est communiqué par l'enseignant en début de semestre.", page: (n, c) => `Page ${n} sur ${c}`,
    generated: (d) => `Mis à disposition par l'administration. Généré le ${d}.`, colon: " :",
    attestation: "ATTESTATION DE RANG", reference: "Référence",
    certifies: (a) => `Le soussigné atteste que ${a.name}, matricule ${a.matricule}, étudiant(e) du ${a.degree}, ${a.programme}, ` +
      `promotion ${a.cohort}, inscrit(e) au niveau L${a.level} pour l'année académique ${a.yearLabel}, a obtenu à l'issue du ` +
      `${a.semesterName} (semestre S${a.curriculumSemester} du programme) le résultat officiel suivant :`,
    rank: (p, t) => `Rang : ${p === 1 ? "1er" : `${p}e`} sur ${t} étudiants de la classe`,
    average: (v) => `Moyenne du semestre : ${v} / 20`, credits: (e, t) => `Crédits obtenus : ${e} / ${t}`,
    ties: "Les moyennes ex aequo partagent le même rang (classement sportif). La présente attestation est délivrée pour servir et valoir ce que de droit.",
    place: (d) => `Yaoundé, le ${d}`, signed: (s) => `Signée électroniquement · signature ${s}…`, unsigned: "NON SIGNÉE : brouillon pour l'administration", verify: "Vérifier ce document :",
  },
};

// The programme document laid out like the institute's "Training Programs": cover with the
// presentation table, presentation sections, teaching grid per semester, course descriptions.
export function writeProgramme(res, data) {
  const lang = data.lang === "fr" ? "fr" : "en";
  const { program, semesters, academicYearLabel, revision } = localizeOfficial(data, lang);
  const t = TX[lang];
  const content = programmeContent(program.code, lang);
  const pdf = open(res, `${program.code} programme${academicYearLabel ? ` ${academicYearLabel}` : ""}`, { bufferPages: true });
  const L = 42, W = 511, BOTTOM = 780;
  const room = (h) => { if (pdf.y + h > BOTTOM) pdf.addPage(); };
  const heading = (text, size = 12) => { room(40); pdf.moveDown(0.6).font("Helvetica-Bold").fontSize(size).fillColor(INK).text(text, L, pdf.y, { width: W }); pdf.font("Helvetica").moveDown(0.2); };
  const para = (text) => { pdf.font("Helvetica").fontSize(9).fillColor(BODY).text(text, L, pdf.y, { width: W, align: "justify", lineGap: 1.5 }); pdf.moveDown(0.3); };
  const items = (list) => {
    for (const item of list) {
      const sub = item.startsWith("– ");
      const indent = sub ? 26 : 12;
      room(14);
      const y = pdf.y;
      pdf.font("Helvetica").fontSize(9).fillColor(BODY).text(sub ? "–" : "•", L + indent - 9, y);
      pdf.text(sub ? item.slice(2) : item, L + indent, y, { width: W - indent, lineGap: 1 });
      pdf.moveDown(0.15);
    }
    pdf.moveDown(0.2);
  };

  // Cover
  header(pdf);
  pdf.moveDown(0.5).font("Helvetica-Bold").fontSize(17).fillColor(INK).text(t.programme, L, pdf.y, { width: W, align: "center" });
  pdf.fontSize(12).text(t.degreeTitle, { width: W, align: "center" });
  pdf.font("Helvetica").fontSize(10).fillColor(MUTED).text("Saint Jean Ingénieur", { width: W, align: "center" });
  pdf.moveDown(0.4).fontSize(9);
  if (program.supervision) pdf.text(program.supervision, { width: W, align: "center" });
  if (program.scientificResponsibility) pdf.text(`${t.responsibility}${t.colon} ${program.scientificResponsibility}`, { width: W, align: "center" });
  pdf.moveDown(0.8);
  const rows = [[t.meta.degree, program.degree], [t.meta.track, program.track], [t.meta.field, program.field], [t.meta.major, program.major], [t.meta.specialization, program.specialization], [t.meta.option, program.option ?? program.name]].filter(([, v]) => v);
  for (const [k, v] of rows) {
    const y = pdf.y;
    const h = Math.max(pdf.font("Helvetica").fontSize(9.5).heightOfString(v, { width: W - 176 }), 12) + 10;
    pdf.rect(L, y, 160, h).fillAndStroke("#EEF3FA", BORDER);
    pdf.rect(L + 160, y, W - 160, h).stroke(BORDER);
    pdf.font("Helvetica-Bold").fillColor(INK).text(k, L + 8, y + 5, { width: 146 });
    pdf.font("Helvetica").fillColor(BODY).text(v, L + 168, y + 5, { width: W - 176 });
    pdf.y = y + h;
  }
  pdf.moveDown(0.8).font("Helvetica-Bold").fontSize(10).fillColor(INK).text(t.version(program.version), L, pdf.y, { width: W, align: "center" });
  if (academicYearLabel) pdf.font("Helvetica").fontSize(9).fillColor(MUTED).text(t.year(academicYearLabel, revision), { width: W, align: "center" });
  if (program.intakes?.length) pdf.font("Helvetica").fontSize(9).fillColor(MUTED).text(`${t.intakes}${t.colon} ${program.intakes.join(", ")}`, { width: W, align: "center" });

  // Presentation
  if (content) {
    pdf.addPage();
    for (const section of content.presentation) {
      heading(section.heading);
      (section.paragraphs ?? []).forEach(para);
      if (section.items) items(section.items);
    }
  }

  // Teaching grid: a bordered table per semester, TU cells spanning their courses.
  pdf.addPage();
  heading(t.grid, 14);
  pdf.font("Helvetica-Oblique").fontSize(8).fillColor(MUTED).text(t.abbreviations, L, pdf.y, { width: W });
  const COLS = [38, 92, 34, 44, 133, 30, 26, 26, 26, 26, 36];
  const X = COLS.reduce((xs, w) => [...xs, xs[xs.length - 1] + w], [L]);
  const cell = (text, i, y, h, { bold = false, align = "center", span = 1, fill } = {}) => {
    const w = COLS.slice(i, i + span).reduce((a, b) => a + b, 0);
    if (fill) pdf.rect(X[i], y, w, h).fillAndStroke(fill, BORDER); else pdf.rect(X[i], y, w, h).stroke(BORDER);
    const str = text === null || text === undefined ? "" : String(text);
    pdf.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(7.5).fillColor(bold ? INK : BODY);
    const th = pdf.heightOfString(str, { width: w - 6 });
    pdf.text(str, X[i] + 3, y + Math.max(2, (h - th) / 2), { width: w - 6, align });
  };
  const gridHead = () => {
    const y = pdf.y;
    t.cols.forEach((c, i) => cell(c, i, y, 22, { bold: true, fill: "#EEF3FA" }));
    pdf.y = y + 22;
  };
  const hourCells = (hrs, y, h, bold) => ["cm", "td", "tp", "ti", "total"].forEach((k, j) => cell(hrs?.[k], 6 + j, y, h, { bold }));
  for (const s of semesters) {
    room(120);
    pdf.moveDown(0.8).font("Helvetica-Bold").fontSize(10.5).fillColor(INK).text(t.semester(s.level, s.curriculumSemester), L, pdf.y, { width: W });
    pdf.moveDown(0.2);
    gridHead();
    for (const unit of s.teachingUnits) {
      pdf.font("Helvetica").fontSize(7.5);
      const heights = unit.courses.map((c) => Math.max(pdf.heightOfString(c.title, { width: COLS[4] - 6 }), 9) + 7);
      const unitH = Math.max(heights.reduce((a, b) => a + b, 0), pdf.heightOfString(unit.title, { width: COLS[1] - 6 }) + 7, 16);
      if (pdf.y + unitH > BOTTOM) { pdf.addPage(); gridHead(); }
      const y0 = pdf.y;
      const extra = unitH - heights.reduce((a, b) => a + b, 0);
      cell(unit.code, 0, y0, unitH, { bold: true });
      cell(unit.title, 1, y0, unitH, { align: "left" });
      cell(unit.credits, 2, y0, unitH, { bold: true });
      let y = y0;
      unit.courses.forEach((c, i) => {
        const h = heights[i] + (i === unit.courses.length - 1 ? extra : 0);
        cell(c.code, 3, y, h);
        cell(c.title, 4, y, h, { align: "left" });
        cell(c.coefficient, 5, y, h);
        hourCells(c.hours, y, h, false);
        y += h;
      });
      pdf.y = y0 + unitH;
    }
    room(16);
    const y = pdf.y;
    cell(t.total, 0, y, 16, { bold: true, span: 2, fill: "#EEF3FA" });
    cell(s.credits, 2, y, 16, { bold: true, fill: "#EEF3FA" });
    cell("", 3, y, 16, { span: 3, fill: "#EEF3FA" });
    hourCells(s.hours, y, 16, true);
    pdf.y = y + 16;
  }

  // Course descriptions
  if (content) {
    pdf.addPage();
    heading(t.descriptions, 14);
    for (const s of semesters) {
      heading(t.level(s.level, s.curriculumSemester), 11.5);
      for (const unit of s.teachingUnits) {
        heading(`${t.tu} ${unit.code}${t.colon} ${unit.title}`, 10.5);
        for (const c of unit.courses) {
          const d = content.descriptions[c.code];
          room(60);
          pdf.moveDown(0.3).font("Helvetica-Bold").fontSize(10).fillColor(INK).text(`${c.code}${t.colon} ${c.title}`, L, pdf.y, { width: W });
          pdf.moveDown(0.2);
          if (!d) { para(t.noDescription); continue; }
          for (const [key, label] of [["objectives", t.objectives], ["prerequisites", t.prerequisites], ["content", t.content], ["methods", t.methods]])
            if (d[key]?.length) {
              room(30);
              pdf.font("Helvetica-Bold").fontSize(9).fillColor(INK).text(`${label}${t.colon}`, L, pdf.y);
              d[key].length === 1 && !d[key][0].startsWith("– ") ? para(d[key][0]) : items(d[key]);
            }
          if (d.keywords) {
            room(24);
            pdf.font("Helvetica-Bold").fontSize(9).fillColor(INK).text(`${t.keywords}${t.colon} `, L, pdf.y, { continued: true }).font("Helvetica").fillColor(BODY).text(d.keywords, { width: W });
            pdf.moveDown(0.3);
          }
          if (d.references?.length) {
            room(30);
            pdf.font("Helvetica-Bold").fontSize(9).fillColor(INK).text(`${t.references}${t.colon}`, L, pdf.y);
            for (const ref of d.references) { room(12); pdf.font("Helvetica").fontSize(8).fillColor(BODY).text(ref, L + 12, pdf.y, { width: W - 12 }); pdf.moveDown(0.1); }
            pdf.moveDown(0.3);
          }
        }
      }
    }
  }

  // Footer on every page: the institute's address and the page number.
  const range = pdf.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    pdf.switchToPage(i);
    pdf.page.margins.bottom = 0;
    pdf.moveTo(L, 800).lineTo(L + W, 800).stroke(BORDER);
    pdf.font("Helvetica").fontSize(6.5).fillColor(MUTED).text(ADDRESS, L, 804, { width: W, align: "center", lineBreak: false });
    pdf.text(t.page(i + 1, range.count), L, 814, { width: W, align: "right", lineBreak: false });
    pdf.text(t.generated(new Date().toISOString().slice(0, 10)), L, 814, { width: W, align: "left", lineBreak: false });
  }
  pdf.end();
}

export function writeAttestation(res, attestation, lang = "en") {
  const t = TX[lang] ?? TX.en;
  const a = localizeOfficial(attestation.snapshot, lang);
  const pdf = open(res, `Attestation of rank ${attestation.reference}`);
  header(pdf);
  pdf.moveDown(1).fontSize(18).fillColor(INK).text(t.attestation, { align: "center" });
  pdf.fontSize(10).fillColor(MUTED).text(`${t.reference} ${attestation.reference}`, { align: "center" });
  pdf.moveDown(1.5).fontSize(11).fillColor("#1E2A3A");
  pdf.text(t.certifies(a), { align: "justify", lineGap: 3 });
  pdf.moveDown(1).fontSize(12).fillColor(INK);
  pdf.text(t.rank(a.position, a.total), { align: "center" });
  pdf.text(t.average(a.finalAverage.toFixed(2)), { align: "center" });
  pdf.text(t.credits(a.creditsEarned, a.creditsTotal), { align: "center" });
  pdf.moveDown(1).fontSize(10).fillColor(MUTED).text(t.ties, { align: "center" });
  pdf.moveDown(2).fontSize(11).fillColor("#1E2A3A");
  if (attestation.status === "SIGNED") {
    pdf.text(t.place(new Date(attestation.signedAt).toISOString().slice(0, 10)), 330);
    pdf.moveDown(0.5).text(attestation.signatoryTitle, 330);
    pdf.text(attestation.signedByName, 330);
    pdf.moveDown(0.3).fontSize(8).fillColor(MUTED).text(t.signed(attestation.signature.slice(0, 16)), 330);
  } else {
    pdf.fontSize(12).fillColor("#B3261E").text(t.unsigned, { align: "center" });
  }
  pdf.moveDown(3).fontSize(8).fillColor("#7C8DA8").text(`${t.verify} GET /api/attestations/verify/${attestation.reference}`, 42);
  pdf.end();
}

const REPORT_TX = {
  en: {
    title: "STUDENT REPORT FORM", colon: ":",
    rows: { reference: "Reference", filed: "Filed on", type: "Type of report", office: "Filed to", status: "Status", student: "Student", matricule: "Matricule", programme: "Programme", cohort: "Cohort" },
    types: { MARK: "Mark error", RECORD: "Personal record", COURSE: "Course or programme" },
    offices: { RESULTS_OFFICER: "Results Officer", ADMIN: "Administrator", COURSE_ADMIN: "Course Administrator" },
    status: { OPEN: "Under review", RESOLVED: "Answered" },
    subject: "Subject of the report", markCols: ["Code", "Course", "Assessment", "Mark"], courseCols: ["Code", "Course"],
    recordSubject: "The student's personal record (identity, birth details, cohort or section).", noCourse: "No particular course was selected.",
    description: "Description by the student", attachment: "Proof attached", none: "None", size: (kb) => `${kb} KB`,
    response: "Response of the office", awaiting: "Awaiting the office's response.", answered: (d) => `Answered on ${d}`,
    note: "Filing a report changes nothing by itself: the office in charge reviews it and replies to the student.",
    generated: (d) => `Generated ${d}.`, page: (n, c) => `Page ${n} of ${c}`,
  },
  fr: {
    title: "FICHE DE SIGNALEMENT", colon: " :",
    rows: { reference: "Référence", filed: "Déposé le", type: "Type de signalement", office: "Transmis à", status: "Statut", student: "Étudiant(e)", matricule: "Matricule", programme: "Programme", cohort: "Promotion" },
    types: { MARK: "Erreur de note", RECORD: "Dossier personnel", COURSE: "Cours ou programme" },
    offices: { RESULTS_OFFICER: "Responsable des résultats", ADMIN: "Administrateur", COURSE_ADMIN: "Administrateur des cours" },
    status: { OPEN: "En cours d'examen", RESOLVED: "Traité" },
    subject: "Objet du signalement", markCols: ["Code", "Cours", "Évaluation", "Note"], courseCols: ["Code", "Cours"],
    recordSubject: "Le dossier personnel de l'étudiant(e) (identité, informations de naissance, promotion ou section).", noCourse: "Aucun cours particulier n'a été sélectionné.",
    description: "Description par l'étudiant(e)", attachment: "Pièce justificative", none: "Aucune", size: (kb) => `${kb} Ko`,
    response: "Réponse du service", awaiting: "En attente de la réponse du service.", answered: (d) => `Répondu le ${d}`,
    note: "Un signalement ne modifie rien à lui seul : le service concerné l'examine et répond à l'étudiant(e).",
    generated: (d) => `Généré le ${d}.`, page: (n, c) => `Page ${n} sur ${c}`,
  },
};

// The structured report document: identification table, subject (marks or courses), description,
// proof and the office's response.
export function writeReport(res, data, lang = "en") {
  const t = REPORT_TX[lang] ?? REPORT_TX.en;
  const r = localizeOfficial(data, lang);
  const day = (d) => (d ? new Date(d).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
  const pdf = open(res, `${t.title} ${r.reference ?? ""}`, { bufferPages: true });
  const L = 42, W = 511;
  header(pdf);
  pdf.moveDown(0.5).font("Helvetica-Bold").fontSize(16).fillColor(INK).text(t.title, L, pdf.y, { width: W, align: "center" });
  if (r.reference) pdf.font("Helvetica").fontSize(10).fillColor(MUTED).text(r.reference, { width: W, align: "center" });
  pdf.moveDown(0.8);
  const row = (k, v) => {
    const y = pdf.y;
    const h = Math.max(pdf.font("Helvetica").fontSize(9.5).heightOfString(v || "–", { width: W - 176 }), 12) + 9;
    pdf.rect(L, y, 160, h).fillAndStroke("#EEF3FA", BORDER);
    pdf.rect(L + 160, y, W - 160, h).stroke(BORDER);
    pdf.font("Helvetica-Bold").fillColor(INK).text(k, L + 8, y + 5, { width: 146 });
    pdf.font("Helvetica").fillColor(BODY).text(v || "–", L + 168, y + 5, { width: W - 176 });
    pdf.y = y + h;
  };
  row(t.rows.reference, r.reference ?? r.id);
  row(t.rows.filed, day(r.createdAt));
  row(t.rows.type, t.types[r.category]);
  row(t.rows.office, t.offices[r.office]);
  row(t.rows.status, t.status[r.status]);
  row(t.rows.student, r.student?.name);
  row(t.rows.matricule, r.student?.matricule);
  row(t.rows.programme, r.program ? `${r.program.degree ?? ""} – ${r.program.option ?? r.program.name}` : "");
  row(t.rows.cohort, r.batch);
  const section = (title) => { if (pdf.y > 700) pdf.addPage(); pdf.moveDown(0.9).font("Helvetica-Bold").fontSize(11).fillColor(INK).text(title, L, pdf.y, { width: W }); pdf.moveDown(0.3); };
  const table = (cols, widths, rows) => {
    const X = widths.reduce((xs, w) => [...xs, xs[xs.length - 1] + w], [L]);
    const line = (cells, head) => {
      pdf.font(head ? "Helvetica-Bold" : "Helvetica").fontSize(9);
      const h = Math.max(...cells.map((c, i) => pdf.heightOfString(String(c ?? ""), { width: widths[i] - 8 }))) + 8;
      if (pdf.y + h > 780) pdf.addPage();
      const y = pdf.y;
      cells.forEach((c, i) => {
        if (head) pdf.rect(X[i], y, widths[i], h).fillAndStroke("#EEF3FA", BORDER); else pdf.rect(X[i], y, widths[i], h).stroke(BORDER);
        pdf.fillColor(head ? INK : BODY).text(String(c ?? ""), X[i] + 4, y + 4, { width: widths[i] - 8 });
      });
      pdf.y = y + h;
    };
    line(cols, true);
    rows.forEach((cells) => line(cells, false));
  };
  section(t.subject);
  if (r.category === "MARK") table(t.markCols, [70, 271, 100, 70], r.marks.map((m) => [m.course?.code, m.course?.title, m.assessment, m.score === null ? "–" : `${m.score} / ${m.maxScore}`]));
  else if (r.category === "COURSE" && r.courses.length) table(t.courseCols, [90, 421], r.courses.map((c) => [c.code, c.title]));
  else pdf.font("Helvetica").fontSize(9.5).fillColor(BODY).text(r.category === "RECORD" ? t.recordSubject : t.noCourse, L, pdf.y, { width: W });
  section(t.description);
  pdf.font("Helvetica").fontSize(10).fillColor(BODY).text(r.message, L + 8, pdf.y, { width: W - 16, align: "justify", lineGap: 2 });
  section(t.attachment);
  pdf.font("Helvetica").fontSize(9.5).fillColor(BODY).text(r.attachment ? `${r.attachment.fileName} (${t.size(Math.ceil(r.attachment.size / 1024))})` : t.none, L, pdf.y, { width: W });
  section(t.response);
  if (r.status === "RESOLVED") {
    pdf.font("Helvetica").fontSize(10).fillColor(BODY).text(r.response ?? "", L + 8, pdf.y, { width: W - 16, align: "justify", lineGap: 2 });
    pdf.moveDown(0.3).font("Helvetica-Oblique").fontSize(9).fillColor(MUTED).text(t.answered(day(r.resolvedAt)), L, pdf.y, { width: W });
  } else pdf.font("Helvetica-Oblique").fontSize(9.5).fillColor(MUTED).text(t.awaiting, L, pdf.y, { width: W });
  pdf.moveDown(1.2).font("Helvetica").fontSize(8).fillColor(MUTED).text(t.note, L, pdf.y, { width: W });
  const range = pdf.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    pdf.switchToPage(i);
    pdf.page.margins.bottom = 0;
    pdf.moveTo(L, 800).lineTo(L + W, 800).stroke(BORDER);
    pdf.font("Helvetica").fontSize(6.5).fillColor(MUTED).text(ADDRESS, L, 804, { width: W, align: "center", lineBreak: false });
    pdf.text(t.page(i + 1, range.count), L, 814, { width: W, align: "right", lineBreak: false });
    pdf.text(t.generated(new Date().toISOString().slice(0, 10)), L, 814, { width: W, align: "left", lineBreak: false });
  }
  pdf.end();
}
