// Runs the app's Whisper path in Node on CPU, for evaluation and for preprocessing the bundled
// media examples. Same model id and call options as the browser worker (src/media/whisper-options.ts)
// and the same assembler (whisperToDoc + detectLanguage) as src/media/transcriber.ts.
//
//   node --import ./eval/register.mjs eval/whisper/transcribe.ts <media file> --out <run.json>
//        [--dtype fp32|q8] [--language en|es] [--no-repeat-ngram N]
//        [--doc <contentdoc.json> --id <doc id> --kind audio|video]
//
// The app now always passes the language the user picked. Without --language this reproduces
// the old behaviour (no language: transformers.js logs "No language specified - defaulting to
// English (en)" and translates Spanish). The repetition-loop collapse is applied in whisperToDoc,
// so only --doc output has it; the raw chunks in --out are Whisper's own output.
//
// Differences from the browser, stated so nobody over-reads the numbers:
// - Decoding: ffmpeg (-ac 1 -ar 16000, f32le) instead of Web Audio decodeAudioData +
//   OfflineAudioContext. Both downmix to mono and resample to 16 kHz; the resamplers differ.
// - Backend: onnxruntime-node on CPU. transformers.js defaults: dtype fp32 on WebGPU (and cpu),
//   q8 on WASM. Pass --dtype q8 to mirror the WASM fallback.
// - ffmpeg is a build/eval-time tool here, never shipped.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";
import { WHISPER_MODEL, WHISPER_OPTIONS, whisperCallOptions } from "../../src/media/whisper-options";
import { whisperToDoc, type WhisperChunk } from "../../src/normalize/whisper";
import { detectLanguage } from "../../src/lang/detect";

const SAMPLE_RATE = 16000;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

export function decodeWithFfmpeg(file: string): Float32Array {
  const res = spawnSync(
    "ffmpeg",
    ["-nostdin", "-v", "error", "-i", file, "-vn", "-ac", "1", "-ar", String(SAMPLE_RATE), "-f", "f32le", "-"],
    { maxBuffer: 1024 * 1024 * 1024 },
  );
  if (res.status !== 0) throw new Error(`ffmpeg failed: ${res.stderr.toString()}`);
  const buf = res.stdout;
  // Copy into an aligned buffer (Node Buffers can be views into a shared pool).
  const out = new Float32Array(buf.length / 4);
  new Uint8Array(out.buffer).set(buf.subarray(0, out.length * 4));
  return out;
}

async function main(): Promise<void> {
  const input = process.argv[2];
  const outPath = arg("--out");
  if (!input || input.startsWith("--") || !outPath) throw new Error("usage: transcribe.ts <media> --out <run.json>");
  const dtype = arg("--dtype") === "q8" ? "q8" : "fp32";
  const lang = arg("--language");
  const language = lang === "en" || lang === "es" ? lang : undefined;

  const t0 = Date.now();
  const pcm = decodeWithFfmpeg(input);
  const durationSec = pcm.length / SAMPLE_RATE;
  const t1 = Date.now();
  const asr = (await pipeline("automatic-speech-recognition", WHISPER_MODEL, {
    device: "cpu",
    dtype,
  })) as AutomaticSpeechRecognitionPipeline;
  const t2 = Date.now();
  // Without --language this reproduces the OLD app behaviour (no language => decoded as English).
  const base = language ? whisperCallOptions(language) : WHISPER_OPTIONS;
  // Experiment knob: --no-repeat-ngram N overrides the decoder's no_repeat_ngram_size.
  const nr = arg("--no-repeat-ngram");
  const call = nr !== undefined ? { ...base, no_repeat_ngram_size: Number(nr) } : base;
  const out = (await asr(pcm, call as Record<string, unknown>)) as {
    chunks?: WhisperChunk[];
    text?: string;
  };
  const t3 = Date.now();
  const chunks: WhisperChunk[] = Array.isArray(out.chunks)
    ? out.chunks
    : out.text
      ? [{ text: out.text, timestamp: [0, null] }]
      : [];

  const transcribeSec = (t3 - t2) / 1000;
  const run = {
    model: WHISPER_MODEL,
    dtype,
    language: language ?? "not set (old app behaviour)",
    callOptions: call,
    device: "cpu (onnxruntime-node)",
    options: WHISPER_OPTIONS,
    audioDurationSec: Math.round(durationSec * 10) / 10,
    timing: {
      decodeSec: (t1 - t0) / 1000,
      modelLoadSec: (t2 - t1) / 1000,
      transcribeSec,
      realTimeFactor: Math.round((transcribeSec / durationSec) * 1000) / 1000,
    },
    chunks,
  };
  writeFileSync(outPath, JSON.stringify(run, null, 2) + "\n");
  process.stderr.write(
    `${input}: ${durationSec.toFixed(1)}s audio, ${dtype}, lang ${language ?? "default"}, load ${run.timing.modelLoadSec}s, transcribe ${transcribeSec}s (RTF ${run.timing.realTimeFactor})\n`,
  );

  const docPath = arg("--doc");
  if (docPath) {
    const kind = arg("--kind") === "video" ? "video" : "audio";
    const doc = whisperToDoc(chunks, arg("--id") ?? "media-doc", kind);
    doc.language = detectLanguage(doc.segments.map((s) => s.text).join(" "));
    writeFileSync(docPath, JSON.stringify(doc, null, 2) + "\n");
  }
}

if (process.argv[1]?.endsWith("eval/whisper/transcribe.ts")) {
  main().catch((e: unknown) => {
    process.stderr.write(`${e instanceof Error ? (e.stack ?? e.message) : String(e)}\n`);
    process.exitCode = 1;
  });
}
