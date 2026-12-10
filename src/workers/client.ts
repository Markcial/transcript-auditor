import { emitDownloadProgress } from "./progress-bus";
import type { WorkerRequest, WorkerResponse } from "./protocol";

// Main-thread side of the model worker. The Worker is created lazily so that
// importing this module is safe in tests / non-browser contexts.
let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (r: WorkerResponse) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL("./model.worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (ev: MessageEvent<WorkerResponse>) => {
    if (ev.data.type === "progress") {
      emitDownloadProgress(ev.data.label, ev.data.fraction);
      return;
    }
    const p = pending.get(ev.data.id);
    if (!p) return;
    pending.delete(ev.data.id);
    if (ev.data.type === "error") p.reject(new Error(ev.data.message));
    else p.resolve(ev.data);
  };
  w.onerror = (ev) => {
    for (const p of pending.values()) p.reject(new Error(ev.message || "model worker crashed"));
    pending.clear();
    worker = null;
  };
  worker = w;
  return w;
}

type Distribute<T> = T extends { id: number } ? Omit<T, "id"> : never;

function call(req: Distribute<WorkerRequest>): Promise<WorkerResponse> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ ...req, id } as WorkerRequest);
  });
}

export async function embedViaWorker(texts: string[]): Promise<number[][]> {
  const r = await call({ type: "embed", texts });
  if (r.type !== "embed") throw new Error("unexpected worker response");
  return r.vectors;
}

export async function generateViaWorker(system: string, user: string, maxNewTokens = 256): Promise<string> {
  const r = await call({ type: "generate", system, user, maxNewTokens });
  if (r.type !== "generate") throw new Error("unexpected worker response");
  return r.text;
}
