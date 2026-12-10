import type { ContentDoc, Segment } from "../domain/types";
import { NORMALIZATION_VERSION } from "./plain";

export interface RawCue {
  startSec: number;
  endSec: number;
  speaker: string | null;
  text: string;
}

// "HH:MM:SS.mmm", "MM:SS.mmm", comma or dot millisecond separator -> seconds.
export function parseTimestamp(ts: string): number {
  const parts = ts.trim().replace(",", ".").split(":").map(Number);
  const s = parts.length >= 1 ? parts[parts.length - 1]! : 0;
  const m = parts.length >= 2 ? parts[parts.length - 2]! : 0;
  const h = parts.length >= 3 ? parts[parts.length - 3]! : 0;
  return h * 3600 + m * 60 + s;
}

function stripTags(text: string): string {
  return text.replace(/<[^>]+>/g, "").trim();
}

// Pull a speaker from a voice tag (<v Name>) or a leading "Name:" prefix.
export function extractSpeaker(text: string): { speaker: string | null; text: string } {
  const voice = text.match(/^<v\s+([^>]+)>\s*/);
  if (voice) return { speaker: voice[1]!.trim(), text: stripTags(text.slice(voice[0].length)) };
  const prefix = text.match(/^([A-Za-zÀ-ÿ][\w .'-]{0,40}?):\s+/);
  if (prefix) return { speaker: prefix[1]!.trim(), text: stripTags(text.slice(prefix[0].length)) };
  return { speaker: null, text: stripTags(text) };
}

// Merge consecutive cues that share the same non-null speaker into one turn.
// Null-speaker cues are never merged (no turn to attribute them to).
export function mergeCues(cues: RawCue[]): RawCue[] {
  const out: RawCue[] = [];
  for (const cue of cues) {
    const prev = out[out.length - 1];
    if (prev && prev.speaker !== null && prev.speaker === cue.speaker) {
      prev.text = `${prev.text} ${cue.text}`.trim();
      prev.endSec = cue.endSec;
    } else {
      out.push({ ...cue });
    }
  }
  return out;
}

export function cuesToDoc(cues: RawCue[], docId: string): ContentDoc {
  const merged = mergeCues(cues);
  const segments: Segment[] = merged.map((c, i) => ({
    id: `S-${String(i + 1).padStart(3, "0")}`,
    locator: { kind: "time", startSec: c.startSec, endSec: c.endSec },
    speaker: c.speaker,
    text: c.text,
    source: "subtitle-file",
  }));
  return {
    id: docId,
    kind: "timed-text",
    language: "unknown",
    durationSec: merged.length ? merged[merged.length - 1]!.endSec : 0,
    normalizationVersion: NORMALIZATION_VERSION,
    segments,
  };
}
