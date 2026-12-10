import type { ContentDoc, Segment } from "../domain/types";
import { foldText } from "../normalize/text-norm";
import type { Card, CardMention } from "./types";

const INTERROGATIVES = new Set([
  // English
  "who", "what", "when", "where", "why", "how", "which", "whom", "whose",
  // Spanish (folded, accents stripped)
  "quien", "quienes", "que", "cuando", "donde", "por", "como", "cual", "cuales", "cuanto", "cuantos",
]);

function isQuestion(text: string): boolean {
  const t = text.trim();
  if (t.endsWith("?")) return true;
  const first = foldText(t).split(" ")[0] ?? "";
  return INTERROGATIVES.has(first);
}

// Capitalized tokens that are NOT sentence-initial, preserving surface form.
function properNounsRaw(text: string): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const out: string[] = [];
  for (const sentence of sentences) {
    const words = sentence.match(/[A-Za-zÀ-ÿ'’-]+/g);
    if (!words) continue;
    for (let i = 1; i < words.length; i++) {
      const w = words[i]!;
      if (/^[A-ZÀ-Þ]/.test(w) && !isNameNoise(w)) out.push(w);
    }
  }
  return out;
}

// Capitalized first-person words and 1-letter tokens are ASR noise, not names.
const NAME_STOP = new Set(["I", "I'm", "I'll", "I've", "I'd", "A", "An"]);
function isNameNoise(w: string): boolean {
  return w.length < 2 || NAME_STOP.has(w);
}

const YEAR_RE = /\b(?:19|20)\d{2}\b/g;
const FIGURE_RE =
  /\$\s?\d[\d.,]*|\d[\d.,]*\s?(?:%|percent|million|billion|millones|mil millones|thousand|dollars|euros)|\d[\d.,]*/gi;

// Accumulate value -> ordered unique segment ids.
function collect(
  doc: ContentDoc,
  extract: (seg: Segment) => string[],
): CardMention[] {
  const map = new Map<string, Set<string>>();
  const order: string[] = [];
  for (const seg of doc.segments) {
    for (const value of extract(seg)) {
      if (!map.has(value)) {
        map.set(value, new Set());
        order.push(value);
      }
      map.get(value)!.add(seg.id);
    }
  }
  return order.map((value) => ({ value, segmentIds: [...map.get(value)!] }));
}

export function buildCard(doc: ContentDoc): Card {
  const speakers: string[] = [];
  for (const seg of doc.segments) {
    if (seg.speaker !== null && !speakers.includes(seg.speaker)) speakers.push(seg.speaker);
  }

  const questions = doc.segments
    .filter((s) => isQuestion(s.text))
    .map((s) => ({ segmentId: s.id, text: s.text }));

  const names = collect(doc, (s) => properNounsRaw(s.text));
  const dates = collect(doc, (s) => s.text.match(YEAR_RE) ?? []);
  const figures = collect(doc, (s) => {
    const years = new Set(s.text.match(YEAR_RE) ?? []);
    return (s.text.match(FIGURE_RE) ?? []).map((m) => m.trim()).filter((m) => !years.has(m));
  });

  return { speakers, questions, names, dates, figures };
}
