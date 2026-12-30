// Text search that ignores case and accents: every word of the query must appear in the text
// ("prog web" finds "Programmation Web I", "economie" finds "Économie numérique").
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function matches(query: string, text: string) {
  const haystack = fold(text);
  return fold(query).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
}
