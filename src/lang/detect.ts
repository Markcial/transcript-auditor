export type Language = "en" | "es" | "unknown";

// High-frequency function words. Disjoint between the two languages so a hit
// is a strong signal. Kept small and cost-free (no model).
const EN = new Set([
  "the", "and", "is", "are", "was", "were", "that", "this", "with", "for",
  "you", "they", "have", "has", "not", "but", "his", "her", "here", "there",
  "what", "which", "who", "when", "would", "about", "one", "all",
]);
const ES = new Set([
  "el", "la", "los", "las", "de", "que", "y", "en", "un", "una",
  "por", "con", "para", "está", "están", "como", "pero", "sus", "este", "esta",
  "qué", "quién", "cuándo", "dónde", "muy", "más", "son", "fue",
]);

const FLOOR = 0.08; // minimum stopword ratio to commit to a language

export function detectLanguage(text: string): Language {
  const tokens = text.toLowerCase().match(/[a-záéíóúñü]+/g);
  if (!tokens || tokens.length === 0) return "unknown";
  let en = 0;
  let es = 0;
  for (const t of tokens) {
    if (EN.has(t)) en++;
    if (ES.has(t)) es++;
  }
  const enRatio = en / tokens.length;
  const esRatio = es / tokens.length;
  if (enRatio < FLOOR && esRatio < FLOOR) return "unknown";
  if (enRatio === esRatio) return "unknown";
  return enRatio > esRatio ? "en" : "es";
}
