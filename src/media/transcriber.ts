import type { ContentDoc } from "../domain/types";
import { detectLanguage } from "../lang/detect";
import { gateMedia } from "../input/media-gate";
import type { MediaKind } from "../input/media-gate";
import { whisperToDoc } from "../normalize/whisper";
import { transcribeViaWorker } from "../workers/whisper-client";
import { decodeAudio } from "./decode";

export interface Progress {
  stage: "decode" | "transcribe" | "index";
  fraction: number; // 0..1
}

// Full media path: decode audio -> duration gate -> Whisper (worker) -> timed doc.
// Browser-only; verified in Chrome, not the sandbox. Throws the gate reason if the file is
// too long or has no decodable audio, so the caller can show it.
export async function transcribeMedia(
  file: Blob,
  kind: MediaKind,
  docId: string,
  onProgress?: (p: Progress) => void,
): Promise<ContentDoc> {
  onProgress?.({ stage: "decode", fraction: 0 });
  const { pcm, durationSec } = await decodeAudio(file);
  const gate = gateMedia(durationSec);
  if (!gate.ok) throw new Error(gate.reason);
  onProgress?.({ stage: "decode", fraction: 1 });

  const chunks = await transcribeViaWorker(pcm, {
    onProgress: (fraction) => onProgress?.({ stage: "transcribe", fraction }),
  });

  const doc = whisperToDoc(chunks, docId, kind);
  doc.language = detectLanguage(doc.segments.map((s) => s.text).join(" "));
  return doc;
}
