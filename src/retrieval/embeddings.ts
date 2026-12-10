// Dense embeddings via transformers.js. Runs INSIDE the model worker only
// (imported by src/workers/model.worker.ts). NOT runtime-verified in CI/sandbox:
// needs a real browser and a ~100MB (int8) weight download.
import { webGpuUsable } from "../config/webgpu";
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

export const EMBEDDING_MODEL = "onnx-community/granite-embedding-97m-multilingual-r2-ONNX";
const BATCH = 16;

export type ProgressCb = (ev: { status?: string; progress?: number }) => void;

let extractor: Promise<FeatureExtractionPipeline> | null = null;

function load(onProgress?: ProgressCb): Promise<FeatureExtractionPipeline> {
  extractor ??= (async () => {
    const hasWebGpu = await webGpuUsable();
    const opts = { dtype: "q8" as const, ...(onProgress ? { progress_callback: onProgress } : {}) };
    const make = (device: "webgpu" | "wasm") =>
      pipeline("feature-extraction", EMBEDDING_MODEL, { ...opts, device });
    try {
      return (await make(hasWebGpu ? "webgpu" : "wasm")) as FeatureExtractionPipeline;
    } catch {
      return (await make("wasm")) as FeatureExtractionPipeline; // WASM fallback (slower)
    }
  })();
  return extractor;
}

// Embed texts into L2-normalised vectors (one number[] per text).
// onProgress fires during the model download; onBatch after each batch of embeddings,
// giving determinate indexing progress for long transcripts.
export async function embedTexts(
  texts: string[],
  onProgress?: ProgressCb,
  onBatch?: (done: number, total: number) => void,
): Promise<number[][]> {
  const model = await load(onProgress);
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH);
    const t = await model(batch, { pooling: "cls", normalize: true });
    out.push(...(t.tolist() as number[][]));
    onBatch?.(Math.min(i + BATCH, texts.length), texts.length);
  }
  return out;
}
