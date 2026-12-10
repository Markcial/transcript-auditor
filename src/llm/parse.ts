import type { ModelAnswer } from "../domain/types";

// Tolerant parse of the model's raw string into a ModelAnswer, or null if it
// cannot be read / is the wrong shape. The caller retries once on null, then
// falls back to not-stated.
export function parseModelAnswer(raw: string): ModelAnswer | null {
  const json = extractJsonObject(raw);
  if (json === null) return null;

  let obj: unknown;
  try {
    obj = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof obj !== "object" || obj === null) return null;

  const { ids, answer } = obj as Record<string, unknown>;
  if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string")) return null;
  if (answer !== null && typeof answer !== "string") return null;

  return { ids: ids as string[], answer: (answer as string | null) ?? null };
}

// Pull the first balanced {...} object from arbitrary text (handles ```json fences,
// leading prose, trailing text). Ignores braces inside strings.
function extractJsonObject(raw: string): string | null {
  const start = raw.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < raw.length; i++) {
    const c = raw[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return raw.slice(start, i + 1);
    }
  }
  return null;
}
