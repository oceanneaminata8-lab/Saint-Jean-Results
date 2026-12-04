// Input validation helpers (NFR3, NFR6). Every value that reaches a MongoDB
// query passes through one of these, so operator objects such as {"$ne": ""}
// can never be used as a filter value (NoSQL injection).
import { requireThat } from "./errors.mjs";

export function text(value, label, max = 200) {
  requireThat(
    typeof value === "string" && value.trim().length > 0 && value.length <= max,
    422,
    `Enter a valid ${label}.`,
    "VALIDATION_FAILED",
  );
  return value.trim();
}

export function optionalText(value, label, max = 200) {
  return value === undefined || value === null || value === ""
    ? undefined
    : text(value, label, max);
}

export function email(value) {
  const normalized = text(value, "email", 254).toLowerCase();
  requireThat(
    /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(normalized),
    422,
    "Enter a valid email address.",
    "VALIDATION_FAILED",
  );
  return normalized;
}

export const INSTITUTION_DOMAIN = "@saintjeaningenieur.org";

// Staff: any address of the institution's domain.
export function institutionalEmail(value, message) {
  const address = email(value);
  requireThat(
    address.endsWith(INSTITUTION_DOMAIN),
    422,
    message || `Use an institutional email address (…${INSTITUTION_DOMAIN}).`,
    "VALIDATION_FAILED",
  );
  return address;
}

// Students: exactly firstname.lastname@saintjeaningenieur.org (lower case letters;
// a compound first or last name is joined with hyphens, e.g. jean-paul.mbarga-ekotto).
const STUDENT_EMAIL = /^[a-z]+(?:-[a-z]+)*\.[a-z]+(?:-[a-z]+)*@saintjeaningenieur\.org$/;
export function studentEmail(value) {
  const address = email(value);
  requireThat(
    STUDENT_EMAIL.test(address),
    422,
    "Student emails must be firstname.lastname@saintjeaningenieur.org.",
    "INVALID_STUDENT_EMAIL",
  );
  return address;
}

// "Jean Paul", "Mbarga Ekotto" → "jean-paul.mbarga-ekotto@saintjeaningenieur.org"
export function studentEmailFor(firstName, lastName) {
  const part = (s) =>
    String(s)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z]+/g, "-")
      .replace(/^-+|-+$/g, "");
  return `${part(firstName)}.${part(lastName)}${INSTITUTION_DOMAIN}`;
}

export function passwordRule(value) {
  requireThat(
    typeof value === "string" &&
      value.length >= 8 &&
      value.length <= 128 &&
      /[a-z]/i.test(value) &&
      /\d/.test(value),
    422,
    "Use 8–128 characters, including a letter and a number.",
    "VALIDATION_FAILED",
  );
  return value;
}

// Identifiers are 32-character hex strings or short human codes (course codes).
export function identifier(value, label = "identifier") {
  requireThat(
    typeof value === "string" && /^[A-Za-z0-9:_-]{1,80}$/.test(value),
    422,
    `Select a valid ${label}.`,
    "VALIDATION_FAILED",
  );
  return value;
}

export function identifiers(value, label, max = 500) {
  requireThat(
    Array.isArray(value) && value.length > 0 && value.length <= max,
    422,
    `Select 1–${max} ${label}.`,
    "VALIDATION_FAILED",
  );
  return [...new Set(value.map((v) => identifier(v, label)))];
}

// FR7: 0 <= score <= course.maxScore
export function score(value, max = 20) {
  requireThat(
    typeof value === "number" &&
      Number.isFinite(value) &&
      value >= 0 &&
      value <= max,
    422,
    `Scores must be numbers between 0 and ${max}.`,
    "INVALID_SCORE",
  );
  return Math.round(value * 100) / 100;
}

export function integer(value, label, min, max) {
  const n = typeof value === "string" ? Number(value) : value;
  requireThat(
    Number.isInteger(n) && n >= min && n <= max,
    422,
    `${label} must be a whole number between ${min} and ${max}.`,
    "VALIDATION_FAILED",
  );
  return n;
}

export function oneOf(value, allowed, label) {
  requireThat(
    allowed.includes(value),
    422,
    `Select a valid ${label}.`,
    "VALIDATION_FAILED",
  );
  return value;
}

export function boolean(value, label) {
  requireThat(
    typeof value === "boolean",
    422,
    `Select a valid ${label}.`,
    "VALIDATION_FAILED",
  );
  return value;
}

// Reject keys that MongoDB would interpret as operators or paths, anywhere in a
// request body (defence in depth for NFR3).
export function hasUnsafeKeys(value, depth = 0) {
  if (depth > 20) return true;
  if (Array.isArray(value)) return value.some((v) => hasUnsafeKeys(v, depth + 1));
  if (value && typeof value === "object")
    return Object.entries(value).some(
      ([k, v]) =>
        k.includes("$") ||
        k.includes(".") ||
        k === "__proto__" ||
        k === "constructor" ||
        hasUnsafeKeys(v, depth + 1),
    );
  return false;
}
