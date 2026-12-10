import type { ContentDoc, Segment } from "../domain/types";

export const NORMALIZATION_VERSION = "1";

// Paragraph = run of non-blank lines up to a blank line.
const PARA_RE = /[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g;
// Sentence = text up to and including a terminator (. ! ? ¡ ¿ never trail), or
// the remaining trailing text with no terminator. Sticky, scanned per paragraph.
const SENTENCE_RE = /[^.!?]*[.!?]+|[^.!?]+/gy;

export function normalizePlain(input: string, docId: string): ContentDoc {
  const segments: Segment[] = [];
  let n = 0;

  let pm: RegExpExecArray | null;
  PARA_RE.lastIndex = 0;
  while ((pm = PARA_RE.exec(input))) {
    const para = pm[0];
    const paraStart = pm.index;

    SENTENCE_RE.lastIndex = 0;
    let sm: RegExpExecArray | null;
    while ((sm = SENTENCE_RE.exec(para))) {
      const raw = sm[0];
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const lead = raw.length - raw.trimStart().length;
      const startChar = paraStart + sm.index + lead;
      const endChar = startChar + trimmed.length;
      segments.push({
        id: `S-${String(++n).padStart(3, "0")}`,
        locator: { kind: "offset", startChar, endChar },
        speaker: null,
        text: input.slice(startChar, endChar),
        source: "user-text",
      });
    }
  }

  return {
    id: docId,
    kind: "text",
    language: "unknown",
    normalizationVersion: NORMALIZATION_VERSION,
    segments,
  };
}
