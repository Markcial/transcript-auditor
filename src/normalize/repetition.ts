// Whisper repetition loops ("de la de la de la…", "I'm going to go back to the meeting." ×20).
// Whisper-base sometimes repeats a phrase over crosstalk, music or silence. This collapses a run
// of the same phrase, repeated back to back, to its first occurrence. It works across chunk
// boundaries, because a loop often spans several 30 s windows.
// Deterministic and model-free; applied to every Whisper transcript (whisperToDoc).
import { foldText } from "./text-norm";

// Structurally a WhisperChunk (normalize/whisper.ts), declared here to avoid an import cycle.
interface TimedChunk {
  text: string;
  timestamp: [number, number | null];
}

const MAX_PHRASE_WORDS = 12;

// Copies needed before a run counts as a loop. One- and two-word phrases need more copies,
// so ordinary emphasis ("no, no, no") is kept.
export function minCopies(phraseWords: number): number {
  return phraseWords <= 2 ? 4 : 3;
}

export interface CollapseResult<C extends TimedChunk> {
  chunks: C[];
  removedWords: number;
  loops: { atSec: number; phrase: string; copies: number }[];
}

export function collapseRepeats<C extends TimedChunk>(chunks: C[]): CollapseResult<C> {
  const words: { text: string; key: string; chunk: number }[] = [];
  chunks.forEach((c, ci) => {
    for (const w of c.text.split(/\s+/)) if (w !== "") words.push({ text: w, key: foldText(w), chunk: ci });
  });
  const keep = new Array<boolean>(words.length).fill(true);
  const loops: CollapseResult<C>["loops"] = [];
  const same = (a: number, b: number, n: number): boolean => {
    for (let j = 0; j < n; j++) if (words[a + j]!.key !== words[b + j]!.key) return false;
    return true;
  };
  let i = 0;
  while (i < words.length) {
    let best: { n: number; copies: number } | null = null;
    for (let n = 1; n <= MAX_PHRASE_WORDS && i + n <= words.length; n++) {
      if (words.slice(i, i + n).every((w) => w.key === "")) continue;
      let copies = 1;
      while (i + (copies + 1) * n <= words.length && same(i, i + copies * n, n)) copies++;
      if (copies >= minCopies(n) && (!best || n * copies > best.n * best.copies)) best = { n, copies };
    }
    if (!best) {
      i++;
      continue;
    }
    for (let j = i + best.n; j < i + best.n * best.copies; j++) keep[j] = false;
    loops.push({
      atSec: chunks[words[i]!.chunk]!.timestamp[0],
      phrase: words
        .slice(i, i + best.n)
        .map((w) => w.text)
        .join(" "),
      copies: best.copies,
    });
    i += best.n * best.copies;
  }
  const texts = chunks.map(() => [] as string[]);
  words.forEach((w, j) => {
    if (keep[j]) texts[w.chunk]!.push(w.text);
  });
  const out: C[] = [];
  chunks.forEach((c, ci) => {
    const t = texts[ci]!.join(" ");
    if (t !== "") out.push({ ...c, text: t });
  });
  return { chunks: out, removedWords: keep.filter((k) => !k).length, loops };
}
