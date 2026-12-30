// Sends one test email with the SMTP settings of backend/.env:
//   npm run mail:test -- you@example.org
import { configuration } from "../../config/env.mjs";
import { LOGO_ATTACHMENT, renderEmail, smtpSettings } from "../../infrastructure/mail/mailer.mjs";

const to = process.argv[2];
if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
  console.error("Usage: npm run mail:test -- recipient@example.org");
  process.exit(1);
}
const config = configuration();
if (config.emailMode !== "smtp") {
  console.error("EMAIL_MODE is not smtp. Set EMAIL_MODE=smtp and the SMTP_* values in backend/.env first.");
  process.exit(1);
}
const nodemailer = (await import("nodemailer")).default;
const transport = nodemailer.createTransport({ ...smtpSettings(), pool: false });
try {
  await transport.verify();
  console.log(`Signed in to ${process.env.SMTP_HOST}:${smtpSettings().port}.`);
  const message = {
    subject: "Saint Jean Results email test",
    body: "Your verification code is 123456. This is a test message; the code is not valid.",
    details: { expiresAt: new Date(Date.now() + 25 * 60000), minutes: 25, programme: { name: "Test Student", matricule: "2425L001", programme: "Concepteur Développeur d'Applications pour l'Economie Numérique", code: "LP-ADDE", degree: "Licence Professionnelle", years: 3, batch: "LP-ADDE-2024", intake: "2024–2025", section: "Anglophone" } },
  };
  const info = await transport.sendMail({ from: process.env.EMAIL_FROM, to, subject: message.subject, ...renderEmail(message), attachments: [LOGO_ATTACHMENT] });
  console.log(`Sent to ${to} (${info.response ?? "accepted"}). Check the inbox and the spam folder.`);
} catch (error) {
  console.error(`Email test failed: ${error.message}${error.responseCode ? ` (SMTP ${error.responseCode})` : ""}`);
  process.exitCode = 1;
} finally {
  transport.close();
}
