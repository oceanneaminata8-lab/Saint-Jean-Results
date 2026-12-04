// Official documents: the programme (teaching grid) and the rank attestation.
import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";

const LOGO = fileURLToPath(new URL("../../../public/saint-jean-logo.png", import.meta.url));
const INK = "#13356B";
const MUTED = "#42546C";

function open(res, title) {
  const pdf = new PDFDocument({ size: "A4", margin: 42, info: { Title: title, Author: "Saint Jean Ingénieur" } });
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

const hoursText = (h) =>
  h ? ["cm", "td", "tp", "ti", "total"].map((k) => (h[k] === null || h[k] === undefined ? "–" : String(h[k]))) : ["–", "–", "–", "–", "–"];

export function writeProgramme(res, { program, semesters, academicYearLabel, revision }) {
  const pdf = open(res, `${program.code} programme${academicYearLabel ? ` ${academicYearLabel}` : ""}`);
  header(pdf);
  pdf.fontSize(15).fillColor(INK).text("TRAINING PROGRAMME", { align: "center" });
  pdf.fontSize(11).text(program.degree, { align: "center" });
  if (academicYearLabel)
    pdf.fontSize(9).fillColor(MUTED).text(`Academic year ${academicYearLabel} · Revision ${revision}`, { align: "center" });
  pdf.moveDown(0.4).fontSize(9).fillColor(MUTED);
  for (const [k, v] of [
    ["Track", program.track],
    ["Field", program.field],
    ["Major", program.major],
    ["Specialization", program.specialization],
    ["Option", program.option],
    ["Version", program.version],
    ["Followed by the cohorts admitted in", program.intakes.join(", ")],
  ])
    if (v) pdf.text(`${k}: ${v}`, { align: "center" });
  if (program.supervision) pdf.text(program.supervision, { align: "center" });
  const cols = [42, 92, 300, 335, 370, 405, 440, 475, 515];
  for (const s of semesters) {
    if (pdf.y > 640) pdf.addPage();
    pdf.moveDown(0.8).fontSize(11).fillColor(INK).text(`Year ${s.level} – Semester ${s.curriculumSemester} · ${s.credits} credits`, 42);
    pdf.moveDown(0.2).fontSize(7.5).fillColor(MUTED);
    const y0 = pdf.y;
    ["Code", "Course", "Coef.", "CM", "TD", "TP", "TI", "Total"].forEach((h, i) => pdf.text(h, cols[i], y0, { width: cols[i + 1] - cols[i] - 2 }));
    pdf.y = y0 + 11;
    for (const unit of s.teachingUnits) {
      if (pdf.y > 760) pdf.addPage();
      pdf.fontSize(8).fillColor(INK).text(`${unit.code} · ${unit.title} · ${unit.credits} credits`, 42, pdf.y);
      for (const c of unit.courses) {
        if (pdf.y > 770) pdf.addPage();
        const y = pdf.y;
        pdf.fontSize(7.5).fillColor(MUTED);
        [c.code, c.title, String(c.coefficient), ...hoursText(c.hours)].forEach((v, i) => pdf.text(v, cols[i], y, { width: cols[i + 1] - cols[i] - 2 }));
        pdf.y = Math.max(pdf.y, y + 10);
      }
    }
    pdf.fontSize(8).fillColor(INK).text(`Total: ${hoursText(s.hours).join(" / ")} (CM / TD / TP / TI / total hours)`, 42);
  }
  pdf.moveDown().fontSize(7).fillColor("#7C8DA8").text(`Made available by the administration. Generated ${new Date().toISOString().slice(0, 10)}.`, 42);
  pdf.end();
}

export function writeAttestation(res, attestation) {
  const a = attestation.snapshot;
  const pdf = open(res, `Attestation of rank ${attestation.reference}`);
  header(pdf);
  pdf.moveDown(1).fontSize(18).fillColor(INK).text("ATTESTATION OF RANK", { align: "center" });
  pdf.fontSize(10).fillColor(MUTED).text(`Reference ${attestation.reference}`, { align: "center" });
  pdf.moveDown(1.5).fontSize(11).fillColor("#1E2A3A");
  pdf.text(
    `The undersigned certifies that ${a.name}, matricule ${a.matricule}, student of the ${a.degree} — ${a.programme}, ` +
      `cohort ${a.cohort}, enrolled in level L${a.level} for the academic year ${a.yearLabel}, obtained at the end of ` +
      `${a.semesterName} (curriculum semester S${a.curriculumSemester}) the following official result:`,
    { align: "justify", lineGap: 3 },
  );
  pdf.moveDown(1).fontSize(12).fillColor(INK);
  pdf.text(`Rank: ${a.position}${a.position === 1 ? "st" : a.position === 2 ? "nd" : a.position === 3 ? "rd" : "th"} out of ${a.total} students of the class`, { align: "center" });
  pdf.text(`Semester average: ${a.finalAverage.toFixed(2)} / 20`, { align: "center" });
  pdf.text(`Credits earned: ${a.creditsEarned} / ${a.creditsTotal}`, { align: "center" });
  pdf.moveDown(1).fontSize(10).fillColor(MUTED).text("Tied averages share the same rank (competition ranking). This attestation is issued for all legal purposes.", { align: "center" });
  pdf.moveDown(2).fontSize(11).fillColor("#1E2A3A");
  if (attestation.status === "SIGNED") {
    pdf.text(`Yaoundé, ${new Date(attestation.signedAt).toISOString().slice(0, 10)}`, 330);
    pdf.moveDown(0.5).text(attestation.signatoryTitle, 330);
    pdf.text(attestation.signedByName, 330);
    pdf.moveDown(0.3).fontSize(8).fillColor(MUTED).text(`Electronically signed · signature ${attestation.signature.slice(0, 16)}…`, 330);
  } else {
    pdf.fontSize(12).fillColor("#B3261E").text("NOT SIGNED — draft for the administration", { align: "center" });
  }
  pdf.moveDown(3).fontSize(8).fillColor("#7C8DA8").text(`Verify this document: GET /api/attestations/verify/${attestation.reference}`, 42);
  pdf.end();
}
