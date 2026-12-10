import type { SpokenLanguage } from "../media/whisper-options";
import type { WhisperChunk } from "../normalize/whisper";
import { emitDownloadProgress } from "./progress-bus";
import type { WhisperRequest, WhisperResponse } from "./whisper-protocol";

// Main-thread side of the Whisper worker. Lazy Worker so importing is safe in tests / Node.
let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<
  number,
  { resolve: (chunks: WhisperChunk[]) => void; reject: (e: Error) => void; onProgress?: (f: number) => void }
>();

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL("./whisper.worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (ev: MessageEvent<WhisperResponse>) => {
    if (ev.data.type === "download") {
      emitDownloadProgress(ev.data.label, ev.data.fraction);
      return;
    }
    const p = pending.get(ev.data.id);
    if (!p) return;
    if (ev.data.type === "progress") {
      p.onProgress?.(ev.data.fraction);
      return;
    }
    pending.delete(ev.data.id);
    if (ev.data.type === "error") p.reject(new Error(ev.data.message));
    else p.resolve(ev.data.chunks);
  };
  w.onerror = (ev) => {
    for (const p of pending.values()) p.reject(new Error(ev.message || "whisper worker crashed"));
    pending.clear();
    worker = null;
  };
  worker = w;
  return w;
}

export function transcribeViaWorker(
  pcm: Float32Array,
  opts: { language: SpokenLanguage; onProgress?: (fraction: number) => void },
): Promise<WhisperChunk[]> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, ...(opts.onProgress ? { onProgress: opts.onProgress } : {}) });
    const req: WhisperRequest = {
      id,
      type: "transcribe",
      pcm,
      language: opts.language,
    };
    getWorker().postMessage(req);
  });
}
