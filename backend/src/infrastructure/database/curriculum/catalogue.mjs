// French wording of the official programme texts (programme fields, TU and course titles).
// Applied to API responses and documents in French. Only a value still equal to the official
// English text is replaced: titles an administrator edited and people's names never match.
import { PROGRAM, PROGRAM_FR, TEACHING_UNITS, TITLES_FR } from "./lp-adde-2019.mjs";

const OFFICIAL_TITLES = new Map(
  TEACHING_UNITS.flatMap((u) => [[u.code, u.title], ...u.courses.map((c) => [c.code, c.title])]).map(([code, en]) => [code, { en, fr: TITLES_FR[code] }]),
);
// Programme wording appears as plain strings too (document snapshots), so it is matched by value.
const PROGRAM_TEXT = new Map(Object.entries(PROGRAM_FR).map(([key, fr]) => [PROGRAM[key], fr]));

function frenchReplacer(_key, value) {
  if (typeof value === "string") return PROGRAM_TEXT.get(value) ?? value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const official = OFFICIAL_TITLES.get(value.code ?? value.courseCode);
  if (!official) return value;
  const out = { ...value };
  if (out.title === official.en) out.title = official.fr;
  if (out.courseTitle === official.en) out.courseTitle = official.fr;
  return out;
}

// A copy of `value` in the given language (English returns it unchanged).
export function localizeOfficial(value, lang) {
  if (lang !== "fr" || value === undefined) return value;
  return JSON.parse(JSON.stringify(value, frenchReplacer));
}
