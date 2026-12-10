// Single source of truth for the Whisper call, shared by the browser worker and the Node eval
// scripts (eval/whisper/transcribe.ts), so an eval measures the exact pipeline the app runs.
// Plain constants only: safe to import in Node, tests and workers.
export const WHISPER_MODEL = "onnx-community/whisper-base_timestamped";

// transformers.js automatic-speech-recognition options. No `language`: the app
// lets Whisper detect it, so the eval does too.
export const WHISPER_OPTIONS = {
  return_timestamps: true,
  chunk_length_s: 30,
  stride_length_s: 5,
  task: "transcribe",
} as const;
