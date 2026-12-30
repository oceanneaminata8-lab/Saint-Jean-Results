// Email templates and SMTP transport security (no network, no database).
import test from "node:test";
import assert from "node:assert/strict";
import { renderEmail, smtpSettings } from "../src/infrastructure/mail/mailer.mjs";

test("verification emails show the code prominently in text and HTML, with escaping", () => {
  const { text, html } = renderEmail({ subject: "Verify <you>", body: "Your verification code is 482913. It expires in 10 minutes." });
  assert.match(text, /482913/);
  assert.match(html, />482913</);
  assert.match(html, /Verify &lt;you&gt;/);
  assert.doesNotMatch(html, /<you>/);
});

test("SMTP always requires TLS unless explicitly allowed for a local catcher", () => {
  assert.equal(smtpSettings({ SMTP_HOST: "smtp.example.org" }).requireTLS, true);
  assert.equal(smtpSettings({ SMTP_HOST: "smtp.example.org" }).port, 587);
  const ssl = smtpSettings({ SMTP_HOST: "smtp.example.org", SMTP_SECURE: "true" });
  assert.equal(ssl.secure, true);
  assert.equal(ssl.port, 465);
  assert.equal(smtpSettings({ SMTP_HOST: "localhost", SMTP_ALLOW_INSECURE: "true" }).requireTLS, false);
  assert.equal(smtpSettings({}).tls.minVersion, "TLSv1.2");
});

test("verification emails carry the logo, a 25-minute counter and the student's programme", () => {
  const { text, html } = renderEmail({
    subject: "Verify your Saint Jean account",
    body: "Your verification code is 482913. It expires in 25 minutes.",
    details: { expiresAt: new Date("2026-12-05T13:07:00Z"), minutes: 25, programme: { name: "A B", matricule: "2425L001", programme: "Concepteur <Dev>", code: "LP-ADDE", batch: "LP-ADDE-2024" } },
  });
  assert.match(html, /cid:sji-logo/);
  assert.match(html, />25:00</);
  assert.match(html, /14:07/); // Yaoundé time (UTC+1)
  assert.match(html, /Concepteur &lt;Dev&gt; \(LP-ADDE\)/);
  assert.match(text, /until 14:07/);
  assert.match(text, /Matricule: 2425L001/);
});
