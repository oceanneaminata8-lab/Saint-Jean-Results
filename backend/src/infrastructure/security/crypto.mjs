// Cryptographic helpers: identifiers, opaque tokens, password hashing (NFR3).
import {
  scrypt as rawScrypt,
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { passwordRule } from "../../shared/validation.mjs";

const scrypt = promisify(rawScrypt);
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export const id = () => randomBytes(16).toString("hex");
export const token = () => randomBytes(32).toString("base64url");
export const digest = (value) =>
  createHash("sha256").update(String(value)).digest("hex");
export const otpDigest = (secret, challengeId, code) =>
  createHmac("sha256", secret).update(`${challengeId}:${code}`).digest("hex");

// Salted scrypt hash; plain-text passwords are never stored.
export async function passwordHash(value) {
  passwordRule(value);
  const salt = randomBytes(16);
  const hash = await scrypt(value, salt, 32, SCRYPT);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

// Constant-time comparison; also burns the same CPU when no account exists.
export async function passwordMatches(value, stored) {
  if (typeof value !== "string" || value.length > 128) return false;
  const parts = String(stored).split(":");
  const valid = parts[0] === "scrypt" && parts.length === 3;
  const salt = valid ? Buffer.from(parts[1], "hex") : Buffer.alloc(16);
  const expected = valid ? Buffer.from(parts[2], "hex") : Buffer.alloc(32);
  const actual = await scrypt(value, salt, 32, SCRYPT);
  return (
    valid && expected.length === actual.length && timingSafeEqual(actual, expected)
  );
}
