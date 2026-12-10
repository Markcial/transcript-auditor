import type { ContentDoc, Segment } from "../domain/types";
import { NORMALIZATION_VERSION } from "./plain";
import { collapseRepeats } from "./repetition";

// One Whisper timestamped chunk. `timestamp` is [startSec, endSec]; the end can be null
// for a dangling final chunk.
export interface WhisperChunk {
  text: string;
  timestamp: [number, number | null];
}

// Assemble Whisper output into a timed ContentDoc. No speakers; evidence is the chunk text verbatim
// after trimming, except that Whisper repetition loops are collapsed to one copy first
// (normalize/repetition.ts).
export function whisperToDoc(
  chunks: WhisperChunk[],
  docId: string,
  kind: "audio" | "video",
): ContentDoc {
  const segments: Segment[] = [];
  let n = 0;
  for (const chunk of collapseRepeats(chunks).chunks) {
    const text = chunk.text.trim();
    const [startSec, endSec] = chunk.timestamp;
    if (text === "" || endSec === null) continue;
    segments.push({
      id: `S-${String(++n).padStart(3, "0")}`,
      locator: { kind: "time", startSec, endSec },
      speaker: null,
      text,
      source: "whisper",
    });
  }
  const last = segments[segments.length - 1]?.locator;
  const durationSec = last && last.kind === "time" ? last.endSec : 0;
  return {
    id: docId,
    kind,
    language: "unknown",
    durationSec,
    normalizationVersion: NORMALIZATION_VERSION,
    segments,
  };
}
