// Single source of truth for the Whisper call, shared by the browser worker and the Node eval
// scripts (eval/whisper/transcribe.ts), so an eval measures the exact pipeline the app runs.
// Plain constants only: safe to import in Node, tests and workers.
export const WHISPER_MODEL = "onnx-community/whisper-base_timestamped";

export type SpokenLanguage = "en" | "es";

// transformers.js automatic-speech-recognition options, without the language.
// transformers.js does not auto-detect: with no `language` it decodes as English and TRANSLATES
// Spanish speech (eval/wer/README.md). So the app always passes the language the user picked.
export const WHISPER_OPTIONS = {
  return_timestamps: true,
  chunk_length_s: 30,
  stride_length_s: 5,
  task: "transcribe",
} as const;

// Full call options for one transcription. `language` is required on purpose.
export function whisperCallOptions(language: SpokenLanguage) {
  return { ...WHISPER_OPTIONS, language } as const;
}

// Default for the spoken-language picker: the first of the browser's languages that is English or
// Spanish (so ["ca-ES", "es"] gives Spanish), else English.
export function defaultSpokenLanguage(browserLanguages: readonly string[]): SpokenLanguage {
  for (const l of browserLanguages) {
    const p = l.toLowerCase();
    if (p.startsWith("es")) return "es";
    if (p.startsWith("en")) return "en";
  }
  return "en";
}
