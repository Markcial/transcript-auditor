// postMessage protocol between the main thread and the SEPARATE Whisper worker,
// kept independent of the generation/embeddings model worker.
import type { WhisperChunk } from "../normalize/whisper";

export type WhisperRequest = {
  id: number;
  type: "transcribe";
  pcm: Float32Array;
  language?: "en" | "es";
};

export type WhisperResponse =
  | { id: number; type: "progress"; fraction: number } // 0..1, transcription progress
  | { id: 0; type: "download"; label: string; fraction: number } // unsolicited weight download
  | { id: number; type: "result"; chunks: WhisperChunk[] }
  | { id: number; type: "error"; message: string };
