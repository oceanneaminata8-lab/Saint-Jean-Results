import { tr } from "../core/i18n/lang.ts";

export function parseStudentCsv(input: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  const source = input.replace(/^\uFEFF/, "");
  for (let i = 0; i <= source.length; i++) {
    const c = source[i] ?? "\n";
    if (c === '"') {
      if (quoted && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quoted) throw new Error(tr("The CSV contains an unclosed quoted field.", "Le fichier CSV contient un champ entre guillemets non fermé."));
  const headers = rows.shift()?.map((h) => h.trim().toLowerCase()) || [];
  if (new Set(headers).size !== headers.length)
    throw new Error(tr("The CSV contains duplicate column headers.", "Le fichier CSV contient des en-têtes de colonnes en double."));
  if (!headers.includes("matricule") || !(headers.includes("name") || ["firstname", "lastname"].every((h) => headers.includes(h))))
    throw new Error(tr("The CSV needs a matricule column and either name or firstName and lastName columns.", "Le fichier CSV doit contenir une colonne matricule ainsi que soit une colonne name, soit des colonnes firstName et lastName."));
  // Headers are case-insensitive; the API expects camelCase name keys.
  const KEYS: Record<string, string> = { firstname: "firstName", lastname: "lastName" };
  return rows.map((values) => {
    const data: Record<string, unknown> = Object.create(null);
    headers.forEach((h, i) => {
      data[KEYS[h] ?? h] = values[i]?.trim() || "";
    });
    if (data.level) {
      data.level = Number(data.level);
      if (
        !Number.isInteger(data.level) ||
        Number(data.level) < 1 ||
        Number(data.level) > 6
      )
        throw new Error(tr("Student levels must be integers between 1 and 6.", "Les niveaux des étudiants doivent être des entiers compris entre 1 et 6."));
    }
    if (data.courseids) {
      data.courseIds = String(data.courseids)
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean);
      delete data.courseids;
    }
    return data;
  });
}
