import type { ContentDoc } from "../domain/types";
import { cuesToDoc, extractSpeaker, parseTimestamp, type RawCue } from "./cues";

const TIME_LINE_RE =
  /^\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{3})/;

export function normalizeSrt(content: string, docId: string): ContentDoc {
  const blocks = content.replace(/\r\n/g, "\n").split(/\n\s*\n/);
  const cues: RawCue[] = [];

  for (const block of blocks) {
    const lines = block.split("\n").filter((l) => l.trim() !== "");
    if (lines.length === 0) continue;

    // SRT blocks open with an integer index line; the timestamp follows it.
    const first = lines[0] ?? "";
    const timeIdx = TIME_LINE_RE.test(first) ? 0 : TIME_LINE_RE.test(lines[1] ?? "") ? 1 : -1;
    if (timeIdx === -1) continue;

    const m = lines[timeIdx]!.match(TIME_LINE_RE)!;
    const rawText = lines
      .slice(timeIdx + 1)
      .join(" ")
      .trim();
    if (!rawText) continue;
    const { speaker, text } = extractSpeaker(rawText);
    cues.push({ startSec: parseTimestamp(m[1]!), endSec: parseTimestamp(m[2]!), speaker, text });
  }

  return cuesToDoc(cues, docId);
}
