// Shared text normalization for retrieval tokenizing and the verifier's data checks
//.

// Lowercase, strip accents, replace punctuation with spaces, collapse whitespace.
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // combining marks (accents)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  const folded = foldText(text);
  return folded === "" ? [] : folded.split(" ");
}

// Digit groups, keeping decimals (3.5) and years (1969). Percent/currency symbols
// are dropped by folding, leaving the bare number.
export function extractNumbers(text: string): string[] {
  const m = text.match(/\d+(?:\.\d+)?/g);
  return m ? m : [];
}

// Capitalized tokens that are NOT sentence-initial, folded to lowercase.
// Heuristic; imperfect on ALL-CAPS subtitles.
export function extractProperNouns(text: string): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const sentence of sentences) {
    const words = sentence.match(/[A-Za-zÀ-ÿ'’-]+/g);
    if (!words) continue;
    for (let i = 1; i < words.length; i++) {
      const w = words[i]!;
      if (/^[A-ZÀ-Þ]/.test(w)) {
        const folded = foldText(w);
        if (folded && !seen.has(folded)) {
          seen.add(folded);
          out.push(folded);
        }
      }
    }
  }
  return out;
}
