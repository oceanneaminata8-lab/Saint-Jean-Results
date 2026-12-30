// Password suggestion and strength (the server rule: 8–128 characters with a
// letter and a number). Pure functions: the random byte source is injected.

import { tr } from "../core/i18n/lang.ts";

const LOWER = "abcdefghijkmnpqrstuvwxyz"; // no l, o (easily confused)
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I, O
const DIGITS = "23456789"; // no 0, 1
const ALL = LOWER + UPPER + DIGITS;

// Unbiased index in [0, n) from random bytes (rejection sampling).
function pick(alphabet: string, randomBytes: (n: number) => Uint8Array) {
  const limit = 256 - (256 % alphabet.length);
  for (;;) {
    const [b] = randomBytes(1);
    if (b < limit) return alphabet[b % alphabet.length];
  }
}

// Four groups of four, e.g. "Kx7m-Pq4t-Zr9w-Hb2n" (≈ 90 bits): easy to read
// and type, accepted by every password manager, always valid for the server.
export function suggestPassword(randomBytes: (n: number) => Uint8Array) {
  const groups: string[] = [];
  for (let g = 0; g < 4; g++) {
    const chars = [pick(UPPER, randomBytes), pick(LOWER, randomBytes), pick(DIGITS, randomBytes), pick(ALL, randomBytes)];
    // Shuffle the group (Fisher–Yates) so the digit is not always third.
    for (let i = chars.length - 1; i > 0; i--) {
      const j = Number(pick("0123456789".slice(0, i + 1), randomBytes));
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    groups.push(chars.join(""));
  }
  return groups.join("-");
}

export const meetsPasswordRule = (value: string) =>
  value.length >= 8 && value.length <= 128 && /[a-z]/i.test(value) && /\d/.test(value);

export type Strength = { score: 0 | 1 | 2 | 3 | 4; label: string };
const labels = () => [tr("Too weak", "Trop faible"), tr("Weak", "Faible"), tr("Fair", "Moyen"), tr("Good", "Bon"), tr("Strong", "Fort")];

export function passwordStrength(value: string): Strength {
  if (!value) return { score: 0, label: "" };
  if (!meetsPasswordRule(value)) return { score: 0, label: labels()[0] };
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter((r) => r.test(value)).length;
  const repeated = /(.)\1\1/.test(value) || /^(?:password|azerty|qwerty|123456)/i.test(value);
  let score = 1 + (value.length >= 12 ? 1 : 0) + (value.length >= 16 ? 1 : 0) + (classes >= 3 ? 1 : 0);
  if (repeated) score -= 1;
  const s = Math.max(1, Math.min(4, score)) as Strength["score"];
  return { score: s, label: labels()[s] };
}
