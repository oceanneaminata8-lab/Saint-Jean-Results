// Localisation: French messages, emails and notifications; every English message has a French text.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fixture, expectStatus } from "./helpers.mjs";
import { translate } from "../src/shared/i18n.mjs";
import { notify } from "../src/application/shared.mjs";
import { renderEmail } from "../src/infrastructure/mail/mailer.mjs";

const sources = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? sources(p) : p.endsWith(".mjs") ? [p] : [];
  });

// Message literals passed to requireThat / HttpError / forbidden / consumeRateLimit / institutionalEmail.
function messages(file) {
  const src = readFileSync(file, "utf8");
  const found = [];
  const call = /\b(requireThat|HttpError|forbidden|consumeRateLimit|institutionalEmail)\(/g;
  let m;
  while ((m = call.exec(src))) {
    let i = call.lastIndex;
    let depth = 1;
    const start = i;
    while (i < src.length && depth) {
      const c = src[i];
      if (c === '"' || c === "'" || c === "`") {
        i++;
        while (src[i] !== c) {
          if (src[i] === "\\") i++;
          if (c === "`" && src[i] === "$" && src[i + 1] === "{") {
            let d = 0;
            do {
              if (src[i] === "{") d++;
              if (src[i] === "}") d--;
              i++;
            } while (d);
            continue;
          }
          i++;
        }
      } else if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) depth--;
      i++;
    }
    for (const s of src.slice(start, i - 1).matchAll(/"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
      const text = s[1] ?? s[2];
      if (/[a-z]{2} /i.test(text) && !/^[A-Z_0-9]+$/.test(text)) found.push({ file, text });
    }
  }
  return found;
}

test("every English message thrown by the API has a French translation", () => {
  const missing = [];
  for (const file of sources("src"))
    for (const { text } of messages(file)) {
      const sample = text.replace(/\$\{[^}]*\}/g, "1"); // a template stands for any value
      if (translate(sample, "fr") === sample) missing.push(`${file}: ${text}`);
    }
  assert.deepEqual(missing, [], "add these messages to src/shared/i18n.mjs");
});

test("messages with values keep them in French", () => {
  assert.equal(translate("Select a valid programme.", "fr"), "Sélectionnez une valeur valide pour « programme ».");
  assert.equal(translate("Coefficient must be a whole number between 1 and 30.", "fr"), "« coefficient » doit être un nombre entier compris entre 1 et 30.");
  assert.equal(translate("Unknown cohort for 2425L001: LP-2024.", "fr"), "Promotion inconnue pour 2425L001 : LP-2024.");
  assert.equal(translate("Not found.", "en"), "Not found.");
});

test("a French request gets French errors; English stays the default", async (t) => {
  const f = await fixture(t);
  const bad = { email: "nobody@saintjeaningenieur.org", password: "Wrong123!" };
  const call = async (headers) => (await f.call("POST", "/auth/login", { body: bad, headers })).data;
  assert.equal((await call({ "Accept-Language": "fr" })).error.message, "L'adresse e-mail ou le mot de passe est incorrect, ou le compte est indisponible.");
  assert.equal((await call({ "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8" })).error.message, "L'adresse e-mail ou le mot de passe est incorrect, ou le compte est indisponible.");
  assert.equal((await call({ "Accept-Language": "en" })).error.message, "Email or password is incorrect, or the account is unavailable.");
  assert.equal((await call({})).error.message, "Email or password is incorrect, or the account is unavailable.");
  const missing = (await f.call("GET", "/nothing-here", { headers: { "Accept-Language": "fr" } })).data;
  assert.equal(missing.error.message, "Cette adresse n'existe pas.");
});

test("a FRANCOPHONE registration gets a French email; notifications follow the student's language", async (t) => {
  const f = await fixture(t);
  const who = { email: "sarah.fr@example.org", matricule: "ISJ24-LP-0144", name: "Sarah Etame", batchYear: "2024–2025", section: "FRANCOPHONE" };
  const programId = (await f.db.collection("students").findOne({ _id: "sarah" })).programId;
  await f.db.collection("programs").updateOne({ _id: programId }, { $set: { language: "FRANCOPHONE" } });
  const ch = expectStatus(assert, await f.call("POST", "/auth/register", { body: who }), 200);
  assert.equal(ch.message, "Verification code queued."); // the request itself was in English
  const mail = await f.db.collection("mailOutbox").findOne({ to: who.email });
  assert.equal(mail.lang, "fr");
  assert.equal(mail.subject, "Vérifiez votre compte Saint Jean");
  assert.match(mail.body, /^Votre code de vérification est \d{6}\./);
  const { text, html } = renderEmail({ ...mail, details: { ...mail.details, expiresAt: new Date("2026-12-05T13:07:00Z") } });
  assert.match(html, /<html lang="fr">/);
  assert.match(html, /Votre code de vérification :/);
  assert.match(html, /VOTRE PROGRAMME/);
  assert.match(text, /jusqu'à 14:07 \(heure de Yaoundé\)/);

  // Notifications: English until the student's account asks for French.
  const u = await f.users();
  const send = () => f.ctx.tx((session) => notify(f.ctx, session, "amina", { en: "Final results published", fr: "Résultats finaux publiés" }, "S1"));
  await send();
  expectStatus(assert, await u.student.patch("/me/language", { language: "fr" }), 200);
  await send();
  const titles = (await u.student.get("/me")).data.notifications.map((n) => n.title);
  assert.ok(titles.includes("Final results published"));
  assert.ok(titles.includes("Résultats finaux publiés"));
});

test("official titles and the programme document follow the language; edited titles and names do not change", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const { SEED_IDS } = await import("./helpers.mjs");
  const get = async (lang) => (await f.call("GET", `/programs/${SEED_IDS.program}/curriculum`, { token: u.admin.token, headers: { "Accept-Language": lang } })).data;
  const [en, fr] = [await get("en"), await get("fr")];
  const course = (c, code) => c.semesters.flatMap((s) => s.teachingUnits).flatMap((t) => [t, ...t.courses]).find((x) => x.code === code);
  assert.equal(course(en, "INP1011").title, "Introduction to Information Systems");
  assert.equal(course(fr, "INP1011").title, "Introduction aux systèmes d'information");
  assert.equal(course(fr, "LP111").title, "Systèmes d'information et Architecture");
  assert.equal(fr.program.major, "Génie Informatique");
  assert.equal(en.content.presentation[0].heading, "Admission Requirements");
  assert.equal(fr.content.presentation[0].heading, "Conditions d'accès");
  assert.ok(fr.content.descriptions.INP1011.objectives.length > 0);
  const { localizeOfficial } = await import("../src/infrastructure/database/curriculum/catalogue.mjs");
  const edited = localizeOfficial({ code: "INP1011", title: "Information Systems (revised)", name: "Introduction to Information Systems" }, "fr");
  assert.deepEqual(edited, { code: "INP1011", title: "Information Systems (revised)", name: "Introduction to Information Systems" });
});
