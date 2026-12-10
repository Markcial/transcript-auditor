// Word error rate for the Whisper path (eval only). Pure and unit-tested (wer.test.ts).
//
// Normalization (applied identically to reference and hypothesis):
//  1. Unicode NFKC, lowercase, curly apostrophes -> "'".
//  2. Bracketed or parenthesized asides are dropped: "[laughter]", "(Risas)".
//  3. Numbers: thousands separators are removed ("1.391" / "1,391" -> "1391"), a remaining
//     decimal separator becomes a word ("coma" / "point"), "%" becomes "por ciento" / "percent",
//     and every digit run is spelled out in the item's language (0 .. 999 999 999). So "50" and
//     "cincuenta" compare equal. Ordinals, years read as pairs ("twenty twenty") and gendered
//     forms ("un"/"una" vs "uno") are NOT reconciled and count as errors.
//  4. "." is deleted (so "U.S." -> "us", "Mr." -> "mr"); every other non letter/digit/apostrophe
//     character becomes a space; apostrophes at word edges are dropped. Accents are kept.
//  5. Split on whitespace.
// WER = (substitutions + deletions + insertions) / reference words, from a minimum-edit-distance
// alignment with unit costs.

export type Lang = "en" | "es";

const EN_ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function enBelow1000(n: number): string[] {
  const out: string[] = [];
  if (n >= 100) {
    out.push(EN_ONES[Math.floor(n / 100)]!, "hundred");
    n %= 100;
    if (n === 0) return out;
  }
  if (n < 20) out.push(EN_ONES[n]!);
  else {
    out.push(EN_TENS[Math.floor(n / 10)]!);
    if (n % 10) out.push(EN_ONES[n % 10]!);
  }
  return out;
}

const ES_UNITS = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
const ES_TENS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const ES_HUNDREDS = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];

function esBelow1000(n: number): string[] {
  const out: string[] = [];
  if (n === 100) return ["cien"];
  if (n >= 100) {
    out.push(ES_HUNDREDS[Math.floor(n / 100)]!);
    n %= 100;
    if (n === 0) return out;
  }
  if (n < 30) out.push(ES_UNITS[n]!);
  else {
    out.push(ES_TENS[Math.floor(n / 10)]!);
    if (n % 10) out.push("y", ES_UNITS[n % 10]!);
  }
  return out;
}

export function numberToWords(n: number, lang: Lang): string[] {
  if (!Number.isInteger(n) || n < 0 || n > 999_999_999) return [String(n)];
  if (n === 0) return [lang === "en" ? "zero" : "cero"];
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  const out: string[] = [];
  if (lang === "en") {
    if (millions) out.push(...enBelow1000(millions), "million");
    if (thousands) out.push(...enBelow1000(thousands), "thousand");
    if (rest) out.push(...enBelow1000(rest));
    return out;
  }
  if (millions) out.push(...(millions === 1 ? ["un", "millón"] : [...esBelow1000(millions), "millones"]));
  if (thousands) out.push(...(thousands === 1 ? ["mil"] : [...esBelow1000(thousands), "mil"]));
  if (rest) out.push(...esBelow1000(rest));
  return out;
}

export function normalizeWords(text: string, lang: Lang): string[] {
  let s = text.normalize("NFKC").toLowerCase().replace(/[’‘ʼ]/g, "'");
  s = s.replace(/\[[^\]]*\]|\([^)]*\)/g, " ");
  // Thousands separators: 1.391 / 1,391 / 1.234.567
  s = s.replace(/\d{1,3}(?:[.,]\d{3})+(?!\d)/g, (m) => m.replace(/[.,]/g, ""));
  s = s.replace(/(\d)[.,](\d)/g, (_m, a: string, b: string) => a + (lang === "en" ? " point " : " coma ") + b);
  s = s.replace(/%/g, lang === "en" ? " percent " : " por ciento ");
  s = s.replace(/\d+/g, (m) => " " + numberToWords(Number(m), lang).join(" ") + " ");
  s = s.replace(/\./g, "");
  s = s.replace(/[^\p{L}\p{N}']+/gu, " ");
  return s
    .split(/\s+/)
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter((w) => w !== "");
}

export interface WerResult {
  refWords: number;
  hypWords: number;
  substitutions: number;
  deletions: number;
  insertions: number;
  wer: number; // (S + D + I) / refWords
}

// Minimum edit distance over words with a backtrace to split S / D / I.
export function wordErrorRate(ref: readonly string[], hyp: readonly string[]): WerResult {
  const n = ref.length;
  const m = hyp.length;
  const w = m + 1;
  const cost = new Uint32Array((n + 1) * w);
  const op = new Uint8Array((n + 1) * w); // 0 match, 1 sub, 2 del, 3 ins
  for (let j = 1; j <= m; j++) {
    cost[j] = j;
    op[j] = 3;
  }
  for (let i = 1; i <= n; i++) {
    cost[i * w] = i;
    op[i * w] = 2;
    for (let j = 1; j <= m; j++) {
      const same = ref[i - 1] === hyp[j - 1];
      const diag = cost[(i - 1) * w + j - 1]! + (same ? 0 : 1);
      const del = cost[(i - 1) * w + j]! + 1;
      const ins = cost[i * w + j - 1]! + 1;
      let best = diag;
      let o = same ? 0 : 1;
      if (del < best) {
        best = del;
        o = 2;
      }
      if (ins < best) {
        best = ins;
        o = 3;
      }
      cost[i * w + j] = best;
      op[i * w + j] = o;
    }
  }
  let s = 0;
  let d = 0;
  let ins = 0;
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const o = op[i * w + j];
    if (o === 0 || o === 1) {
      if (o === 1) s++;
      i--;
      j--;
    } else if (o === 2) {
      d++;
      i--;
    } else {
      ins++;
      j--;
    }
  }
  return {
    refWords: n,
    hypWords: m,
    substitutions: s,
    deletions: d,
    insertions: ins,
    wer: n === 0 ? (m === 0 ? 0 : 1) : (s + d + ins) / n,
  };
}
