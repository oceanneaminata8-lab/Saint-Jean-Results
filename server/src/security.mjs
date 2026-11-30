import {
  scrypt as rawScrypt,
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
const scrypt = promisify(rawScrypt);
export const id = () => randomBytes(16).toString("hex");
export const token = () => randomBytes(32).toString("base64url");
export const digest = (value) =>
  createHash("sha256").update(String(value)).digest("hex");
export const otpDigest = (secret, id, code) =>
  createHmac("sha256", secret).update(`${id}:${code}`).digest("hex");
export class HttpError extends Error {
  constructor(status, message, code = "REQUEST_REJECTED") {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function requireThat(condition, status, message, code) {
  if (!condition) throw new HttpError(status, message, code);
}
export function text(value, label, max = 200) {
  requireThat(
    typeof value === "string" && value.trim().length > 0 && value.length <= max,
    422,
    `Enter a valid ${label}.`,
  );
  return value.trim();
}
export const email = (value) => {
  const normalized = text(value, "email", 254).toLowerCase();
  requireThat(
    /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(normalized),
    422,
    "Enter a valid email address.",
  );
  return normalized;
};
export function passwordRule(value) {
  requireThat(
    typeof value === "string" &&
      value.length >= 8 &&
      value.length <= 128 &&
      /[a-z]/i.test(value) &&
      /\d/.test(value),
    422,
    "Use 8–128 characters, including a letter and a number.",
  );
}
export async function passwordHash(value) {
  passwordRule(value);
  const salt = randomBytes(16);
  const hash = await scrypt(value, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}
export async function passwordMatches(value, stored) {
  if (typeof value !== "string" || value.length > 128) return false;
  const parts = String(stored).split(":");
  const salt =
    parts[0] === "scrypt" ? Buffer.from(parts[1], "hex") : Buffer.alloc(16);
  const expected =
    parts[0] === "scrypt" ? Buffer.from(parts[2], "hex") : Buffer.alloc(32);
  const actual = await scrypt(value, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return (
    expected.length === actual.length &&
    timingSafeEqual(actual, expected) &&
    parts[0] === "scrypt"
  );
}
export function score(value) {
  requireThat(
    typeof value === "number" &&
      Number.isFinite(value) &&
      value >= 0 &&
      value <= 20,
    422,
    "Scores must be numbers between 0 and 20.",
  );
  return value;
}
export function scope(body) {
  const year = text(body.year, "academic year", 20);
  const semester = Number(body.semester);
  requireThat(
    /^\d{4}[–-]\d{4}$/.test(year) &&
      Number(year.slice(5)) === Number(year.slice(0, 4)) + 1 &&
      [1, 2].includes(semester),
    422,
    "Select a valid academic year and semester.",
  );
  return { year: year.replace("-", "–"), semester };
}
export const publicUser = ({
  id,
  name,
  email,
  role,
  status,
  studentId,
  verified,
}) => ({ id, name, email, role, status, studentId, verified });
