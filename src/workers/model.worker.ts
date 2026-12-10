// Model worker: owns the transformers.js pipelines (embeddings + Qwen3 generation).
// NOT runtime-verified in the sandbox (needs a browser, WebGPU/WASM and weight downloads).
import { webGpuUsable } from "../config/webgpu";
import { env, pipeline, type TextGenerationPipeline } from "@huggingface/transformers";
import { embedTexts } from "../retrieval/embeddings";
import type { WorkerRequest, WorkerResponse } from "./protocol";

export const LLM_MODEL = "onnx-community/Qwen3-0.6B-ONNX-OPT";

// Repeatability over speed: multi-threaded int8/q4 CPU kernels sum in a different order from run
// to run, which changed retrieval and answers in the Node eval; one thread made runs identical.
// The WASM backend is single-threaded anyway unless the page is cross-origin isolated; this
// keeps it so if isolation is added later. (WebGPU repeatability is not verified.)
if (env.backends.onnx.wasm) env.backends.onnx.wasm.numThreads = 1;

let generator: Promise<TextGenerationPipeline> | null = null;

function post(msg: WorkerResponse): void {
  (self as unknown as { postMessage(m: WorkerResponse): void }).postMessage(msg);
}

// Map a transformers.js progress event to an unsolicited download-progress broadcast.
function downloadReporter(label: string) {
  return (ev: { status?: string; progress?: number }) => {
    if (ev.status === "progress" && typeof ev.progress === "number") {
      post({ id: 0, type: "progress", label, fraction: ev.progress / 100 });
    }
  };
}

function loadGenerator(): Promise<TextGenerationPipeline> {
  generator ??= (async () => {
    const hasWebGpu = await webGpuUsable();
    const make = (device: "webgpu" | "wasm") =>
      pipeline("text-generation", LLM_MODEL, {
        dtype: device === "webgpu" ? "q4f16" : "q4",
        device,
        progress_callback: downloadReporter("Downloading language model"),
      });
    try {
      return (await make(hasWebGpu ? "webgpu" : "wasm")) as TextGenerationPipeline;
    } catch {
      return (await make("wasm")) as TextGenerationPipeline;
    }
  })();
  return generator;
}

async function generate(system: string, user: string, maxNewTokens: number): Promise<string> {
  const gen = await loadGenerator();
  const messages = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  // Qwen3 thinking mode OFF: chat template flag + greedy decoding.
  const out = await gen(messages, {
    max_new_tokens: maxNewTokens,
    do_sample: false,
    enable_thinking: false,
    return_full_text: false,
  } as Record<string, unknown>);
  const first = Array.isArray(out) ? out[0] : out;
  const text = (first as { generated_text?: unknown } | undefined)?.generated_text;
  if (typeof text === "string") return text;
  if (Array.isArray(text)) {
    const last = text[text.length - 1] as { content?: unknown } | undefined;
    if (typeof last?.content === "string") return last.content;
  }
  return "";
}

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  try {
    if (req.type === "embed") {
      const vectors = await embedTexts(
        req.texts,
        downloadReporter("Downloading embeddings model"),
        (done, total) => post({ id: 0, type: "progress", label: "Indexing locally", fraction: done / total }),
      );
      post({ id: req.id, type: "embed", vectors });
    } else {
      post({
        id: req.id,
        type: "generate",
        text: await generate(req.system, req.user, req.maxNewTokens),
      });
    }
  } catch (e) {
    post({ id: req.id, type: "error", message: e instanceof Error ? e.message : String(e) });
  }
};
