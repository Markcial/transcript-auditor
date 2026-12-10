import { MEDIA_DURATION_CAP_SEC } from "../config/limits";
import type { GateResult } from "./gate";

export type MediaKind = "audio" | "video";

const VIDEO_EXT = /\.(mp4|webm|mov|mkv|avi|m4v)$/i;
const AUDIO_EXT = /\.(mp3|wav|m4a|ogg|oga|flac|aac|opus)$/i;

export function detectMediaKind(filename: string, mimeType: string): MediaKind | null {
  if (mimeType.startsWith("video/") || VIDEO_EXT.test(filename)) return "video";
  if (mimeType.startsWith("audio/") || AUDIO_EXT.test(filename)) return "audio";
  return null;
}

const minutes = (sec: number) => Math.round(sec / 60);

// Gate decoded media before transcription. Needs the decoded duration.
export function gateMedia(durationSec: number): GateResult {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return {
      ok: false,
      reason: "Could not read an audio track. Try a different file, or paste a transcript (VTT/SRT).",
    };
  }
  if (durationSec > MEDIA_DURATION_CAP_SEC) {
    return {
      ok: false,
      reason: `This file is ${minutes(durationSec)} minutes, over the ${minutes(
        MEDIA_DURATION_CAP_SEC,
      )}-minute limit. Use a shorter clip.`,
    };
  }
  return { ok: true };
}
