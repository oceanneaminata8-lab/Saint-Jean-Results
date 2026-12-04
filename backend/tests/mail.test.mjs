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
