// Email service (secondary actor, TRS Table 3). Messages are queued in the
// business transaction (mailOutbox) and delivered right after the request that
// queued them (plus a background retry every few seconds), so an SMTP failure
// never leaves a partial academic update.
//
// EMAIL_MODE=development keeps messages in the developer mailbox (no network).
// EMAIL_MODE=smtp sends real email over TLS (STARTTLS on 587, or SMTPS on 465).
import { fileURLToPath } from "node:url";

const MAX_ATTEMPTS = 5;
// The logo travels inside the message (cid:sji-logo), so it shows even when remote images are blocked.
export const LOGO_ATTACHMENT = { filename: "saint-jean-logo.png", path: fileURLToPath(new URL("../../../public/saint-jean-logo.png", import.meta.url)), cid: "sji-logo" };

let transport = null;
let running = null;
let again = false;

export function smtpSettings(env = process.env) {
  const secure = env.SMTP_SECURE === "true";
  return {
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT) || (secure ? 465 : 587),
    secure,
    // Never send credentials or one-time codes in clear text. Only a local
    // test catcher (e.g. Mailpit on localhost) may opt out.
    requireTLS: !secure && env.SMTP_ALLOW_INSECURE !== "true",
    tls: { minVersion: "TLSv1.2" },
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    pool: true,
    maxConnections: 2,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  };
}

async function smtp() {
  if (!transport) {
    const nodemailer = (await import("nodemailer")).default;
    transport = nodemailer.createTransport(smtpSettings());
  }
  return transport;
}

// Checks the SMTP login once at start-up so a wrong password is reported at
// once instead of when the first student asks for a code.
export async function verifyEmailTransport(ctx) {
  if (ctx.config.emailMode !== "smtp") return { ok: true, mode: "development" };
  try {
    await (await smtp()).verify();
    return { ok: true, mode: "smtp" };
  } catch (error) {
    return { ok: false, mode: "smtp", error: describe(error) };
  }
}

export function closeEmailTransport() {
  transport?.close();
  transport = null;
}

// Starts a delivery round now. Concurrent calls coalesce into one extra round.
export function kickDelivery(ctx) {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await deliverPending(ctx);
      } while (again);
    } catch (error) {
      console.error("Email delivery:", describe(error));
    } finally {
      running = null;
    }
  })();
  return running;
}

export async function deliverPending(ctx) {
  const outbox = ctx.repos.mailOutbox;
  if (ctx.config.emailMode === "development") {
    await outbox.updateMany({ status: "PENDING" }, { $set: { status: "DEVELOPMENT_INBOX" } });
    return;
  }
  const pending = await outbox.pending();
  if (!pending.length) return;
  const mailer = await smtp();
  for (const message of pending) {
    const { text, html } = renderEmail(message);
    try {
      await mailer.sendMail({
        from: process.env.EMAIL_FROM,
        replyTo: process.env.EMAIL_REPLY_TO || undefined,
        to: message.to,
        subject: message.subject,
        text,
        html,
        attachments: [LOGO_ATTACHMENT],
        headers: { "Auto-Submitted": "auto-generated", "X-Auto-Response-Suppress": "All" },
      });
      // The body (which may hold a one-time code) is not kept once delivered.
      await outbox.updateById(message._id, { status: "SENT", sentAt: ctx.now(), body: "[Delivered]" });
    } catch (error) {
      const attempts = (message.attempts ?? 0) + 1;
      const failed = attempts >= MAX_ATTEMPTS;
      await outbox.updateById(message._id, {
        attempts,
        lastAttemptAt: ctx.now(),
        ...(failed ? { status: "FAILED", body: "[Not delivered]" } : {}),
      });
      console.error(`Email to ${mask(message.to)} ${failed ? "failed for good" : `failed (attempt ${attempts})`}: ${describe(error)}`);
    }
  }
}

// ── Templates ──────────────────────────────────────────────────────────────
const escape = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Plain text plus a branded HTML version. A six-digit code in the body is shown
// large and spaced so it is easy to read and type.
const FONT = "-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

// Expiry shown in Cameroon time, e.g. "14:32".
const clockTime = (date) =>
  new Date(date).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" });

// Fixed wording of the template, per language of the recipient.
const LABELS = {
  en: {
    until: (minutes, time) => `Valid for ${minutes} minutes, until ${time} (Yaoundé time).`,
    validFor: "Code valid for", minutes: "minutes", untilWord: "until", tz: "(Yaoundé time)",
    programme: "Your programme", platform: "Results platform",
    student: "Student", matricule: "Matricule", programmeRow: "Programme", degree: "Degree", batch: "Batch", admitted: "admitted", section: "Section", duration: "Duration",
    years: (n) => `${n} year${n > 1 ? "s" : ""}`, colon: ":", lead: /\s*(is|:)?\s*$/,
    footerText: "This is an automatic message. If you did not ask for it, you can ignore it; nobody from the school will ever ask you for this code.",
    footerHtml: "This is an automatic message from the Saint Jean results service. If you did not ask for it, you can ignore it. Nobody from the school will ever ask you for this code.",
  },
  fr: {
    until: (minutes, time) => `Valable ${minutes} minutes, jusqu'à ${time} (heure de Yaoundé).`,
    validFor: "Code valable", minutes: "minutes", untilWord: "jusqu'à", tz: "(heure de Yaoundé)",
    programme: "Votre programme", platform: "Plateforme de résultats",
    student: "Étudiant(e)", matricule: "Matricule", programmeRow: "Programme", degree: "Diplôme", batch: "Promotion", admitted: "admis(e) en", section: "Section", duration: "Durée",
    years: (n) => `${n} an${n > 1 ? "s" : ""}`, colon: " :", lead: /\s*(est|:)?\s*$/,
    footerText: "Ceci est un message automatique. Si vous n'êtes pas à l'origine de cette demande, vous pouvez l'ignorer ; personne de l'école ne vous demandera jamais ce code.",
    footerHtml: "Ceci est un message automatique du service des résultats de Saint Jean. Si vous n'êtes pas à l'origine de cette demande, vous pouvez l'ignorer. Personne de l'école ne vous demandera jamais ce code.",
  },
};

export function renderEmail({ subject, body, details, lang = "en" }) {
  const L = LABELS[lang] ?? LABELS.en;
  const code = body.match(/\b(\d{6})\b/)?.[1];
  const intro = code ? body.slice(0, body.indexOf(code)).replace(L.lead, "").trim() : body;
  const after = code ? body.slice(body.indexOf(code) + code.length).replace(/^\.\s*/, "").trim() : "";
  const until = details?.expiresAt ? clockTime(details.expiresAt) : null;
  const minutes = details?.minutes ?? null;
  const p = details?.programme;
  const rows = p
    ? [
        [L.student, p.name],
        [L.matricule, p.matricule],
        [L.programmeRow, [p.programme, p.code && `(${p.code})`].filter(Boolean).join(" ")],
        [L.degree, p.degree],
        [L.batch, [p.batch, p.intake && `${L.admitted} ${p.intake}`].filter(Boolean).join(" · ")],
        [L.section, p.section],
        [L.duration, p.years ? L.years(p.years) : ""],
      ].filter(([, v]) => v)
    : [];
  const text = [
    body,
    until ? L.until(minutes, until) : "",
    rows.length ? `\n${L.programme}\n${rows.map(([k, v]) => `${k}${L.colon} ${v}`).join("\n")}` : "",
    "\nSaint Jean Ingénieur | Results",
    L.footerText,
  ]
    .filter(Boolean)
    .join("\n");
  const codeBlock = code
    ? `<tr><td style="padding:8px 32px 4px"><div style="font:700 34px/1.2 'SFMono-Regular',Consolas,Menlo,monospace;letter-spacing:10px;color:#0B1533;background:#EEF3FF;border:1px solid #D5E0FB;border-radius:14px;padding:18px 0;text-align:center">${code}</div></td></tr>`
    : "";
  // Email clients cannot run a live timer: show the full validity as a timer face and the exact end time.
  const counter = until
    ? `<tr><td style="padding:12px 32px 0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0B1533;border-radius:14px"><tr>
<td style="padding:14px 18px;font:700 26px/1 'SFMono-Regular',Consolas,Menlo,monospace;color:#FFFFFF;letter-spacing:2px;white-space:nowrap">${String(minutes).padStart(2, "0")}:00</td>
<td style="padding:14px 18px 14px 0;font:400 14px/1.45 ${FONT};color:#C9D6F5">${L.validFor} <b style="color:#FFFFFF">${minutes} ${L.minutes}</b>,<br>${L.untilWord} <b style="color:#FFFFFF">${until}</b> ${L.tz}.</td>
</tr></table></td></tr>`
    : "";
  const programme = rows.length
    ? `<tr><td style="padding:22px 32px 0"><div style="font:800 12px/1.4 ${FONT};letter-spacing:1.5px;color:#1E5BFF;padding-bottom:8px">${L.programme.toUpperCase()}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E1E8F7;border-radius:14px">${rows
        .map(
          ([k, v], i) =>
            `<tr><td style="padding:10px 14px;font:600 13px/1.4 ${FONT};color:#6A7894;width:34%;${i ? "border-top:1px solid #EEF2FB;" : ""}">${escape(k)}</td><td style="padding:10px 14px;font:700 14px/1.4 ${FONT};color:#0B1533;${i ? "border-top:1px solid #EEF2FB;" : ""}">${escape(String(v))}</td></tr>`,
        )
        .join("")}</table></td></tr>`
    : "";
  const html = `<!doctype html><html lang="${lang === "fr" ? "fr" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(subject)}</title></head>
<body style="margin:0;background:#EEF2FB;padding:24px 12px;font-family:${FONT}">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background:#FFFFFF;border-radius:22px;border:1px solid #E1E8F7;overflow:hidden">
<tr><td style="background:#0B2F86;padding:22px 32px"><table role="presentation" cellspacing="0" cellpadding="0"><tr>
<td style="background:#FFFFFF;border-radius:12px;padding:6px 10px"><img src="cid:sji-logo" width="96" alt="Saint Jean Ingénieur" style="display:block;border:0;height:auto"></td>
<td style="padding-left:14px;font:800 13px/1.4 ${FONT};letter-spacing:2px;color:#FFFFFF">SAINT JEAN INGÉNIEUR<br><span style="font-weight:500;letter-spacing:1px;color:#B9CBF5">${L.platform}</span></td>
</tr></table></td></tr>
<tr><td style="padding:26px 32px 10px;font:800 24px/1.3 ${FONT};color:#0B1533">${escape(subject)}</td></tr>
<tr><td style="padding:0 32px 14px;font:400 16px/1.55 ${FONT};color:#33415F">${escape(intro)}${code ? L.colon : ""}</td></tr>
${codeBlock}
${counter}
${after ? `<tr><td style="padding:14px 32px 0;font:400 15px/1.55 ${FONT};color:#33415F">${escape(after)}</td></tr>` : ""}
${programme}
<tr><td style="padding:24px 32px 28px;font:400 13px/1.5 ${FONT};color:#6A7894">${L.footerHtml}</td></tr>
</table></td></tr></table></body></html>`;
  return { text, html };
}

// Logs never contain full addresses, codes or SMTP passwords.
function mask(address = "") {
  const [name, domain] = address.split("@");
  return `${name.slice(0, 2)}***@${domain ?? ""}`;
}

function describe(error) {
  const code = error?.responseCode ? ` (SMTP ${error.responseCode})` : error?.code ? ` (${error.code})` : "";
  return `${String(error?.message ?? error).split("\n")[0]}${code}`;
}
