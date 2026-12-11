// Dense embeddings via transformers.js. Runs INSIDE the model worker only
// (imported by src/workers/model.worker.ts). NOT runtime-verified in CI/sandbox:
// needs a real browser and a ~100MB (int8) weight download.
import { webGpuUsable } from "../config/webgpu";
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

export const EMBEDDING_MODEL = "onnx-community/granite-embedding-97m-multilingual-r2-ONNX";
const BATCH = 16;

// Weight file. NOT "q8": that resolves to the signed-int8 export (model_quantized.onnx), which on
// onnxruntime CPU gave different vectors on repeated calls with the same input, even with one
// thread, and was far from the fp32 model (mean cosine 0.87, worst 0.31 on the EN eval
// transcript). The uint8 export is the same size (98 MB), gave bit-identical vectors across calls
// and processes, and stays close to fp32 (mean cosine 0.96, worst 0.94). Measured in Node; the
// browser backends are not measured. See eval/README.md.
export const EMBEDDING_DTYPE = "uint8" as const;

export type ProgressCb = (ev: { status?: string; progress?: number }) => void;

let extractor: Promise<FeatureExtractionPipeline> | null = null;

function load(onProgress?: ProgressCb): Promise<FeatureExtractionPipeline> {
  extractor ??= (async () => {
    const hasWebGpu = await webGpuUsable();
    const opts = { dtype: EMBEDDING_DTYPE, ...(onProgress ? { progress_callback: onProgress } : {}) };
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
