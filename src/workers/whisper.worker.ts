// Separate Whisper worker: owns the ASR pipeline so the page stays responsive.
// NOT runtime-verified in the sandbox (needs a browser, WebGPU/WASM and a ~92MB weight download).
import { webGpuUsable } from "../config/webgpu";
import { pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";
import type { WhisperChunk } from "../normalize/whisper";
import type { WhisperRequest, WhisperResponse } from "./whisper-protocol";
import { WHISPER_MODEL, WHISPER_OPTIONS } from "../media/whisper-options";

export { WHISPER_MODEL };

let asr: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

function reportDownload(ev: { status?: string; progress?: number }): void {
  if (ev.status === "progress" && typeof ev.progress === "number") {
    post({ id: 0, type: "download", label: "Downloading speech model", fraction: ev.progress / 100 });
  }
}

function load(): Promise<AutomaticSpeechRecognitionPipeline> {
  asr ??= (async () => {
    const hasWebGpu = await webGpuUsable();
    const make = (device: "webgpu" | "wasm") =>
      pipeline("automatic-speech-recognition", WHISPER_MODEL, {
        device,
        progress_callback: reportDownload,
      });
    try {
      return (await make(hasWebGpu ? "webgpu" : "wasm")) as AutomaticSpeechRecognitionPipeline;
    } catch {
      return (await make("wasm")) as AutomaticSpeechRecognitionPipeline;
    }
  })();
  return asr;
}

async function transcribe(pcm: Float32Array, language?: "en" | "es"): Promise<WhisperChunk[]> {
  const model = await load();
  const out = (await model(pcm, {
    ...WHISPER_OPTIONS,
    ...(language ? { language } : {}),
  } as Record<string, unknown>)) as { chunks?: WhisperChunk[]; text?: string };
  if (Array.isArray(out.chunks)) return out.chunks;
  // Fallback when the backend returns only flat text.
  return out.text ? [{ text: out.text, timestamp: [0, null] }] : [];
}

function post(msg: WhisperResponse): void {
  (self as unknown as { postMessage(m: WhisperResponse): void }).postMessage(msg);
}

self.onmessage = async (ev: MessageEvent<WhisperRequest>) => {
  const req = ev.data;
  try {
    post({ id: req.id, type: "progress", fraction: 0 });
    const chunks = await transcribe(req.pcm, req.language);
    post({ id: req.id, type: "result", chunks });
  } catch (e) {
    post({ id: req.id, type: "error", message: e instanceof Error ? e.message : String(e) });
  }
};
