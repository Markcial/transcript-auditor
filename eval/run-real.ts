// Weight-backed evaluation: real granite embeddings + Qwen3-0.6B, both on CPU in Node.
//   node --import ./eval/register.mjs eval/run-real.ts [--sets en,es,nasa] [--threads 1] [--json out.json]
//
// --sets     which question sets to run (default en,es; nasa = held-out set on the Whisper example)
// --threads  onnxruntime intra-op threads for BOTH models (default: onnxruntime's own choice,
//            i.e. all cores). Multi-threaded int8 kernels are not bit-reproducible across
//            processes; 1 thread is.
// --json     write per-question traces (raw model output, parsed answer, verdict) + the reports
//
// Downloads ~455 MB of weights on first run and is slow on CPU. Prints the metrics table,
// plus an abstention-signal calibration analysis (RRF top-1 score vs max dense cosine).
import { pipeline } from "@huggingface/transformers";
import { EMBEDDING_DTYPE, EMBEDDING_MODEL } from "../src/retrieval/embeddings";
import { createLocalProvider } from "../src/llm/local";

// model.worker.ts cannot be imported in Node (top-level `self.onmessage`), so mirror its id.
const LLM_MODEL = "onnx-community/Qwen3-0.6B-ONNX-OPT";
import { createRetriever, type EmbedFn } from "../src/retrieval/index";
import { writeFileSync } from "node:fs";
import {
  EVAL_FILES,
  formatReport,
  loadEvalSets,
  runSet,
  type EvalProvider,
  type EvalSet,
  type EvalSetKey,
  type ItemTrace,
} from "./run";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function parseSets(v: string | undefined): EvalSetKey[] {
  const keys = (v ?? "en,es").split(",").map((k) => k.trim());
  for (const k of keys) if (!(k in EVAL_FILES)) throw new Error(`unknown set "${k}"`);
  return keys as EvalSetKey[];
}

function cosine(a: number[], b: number[]): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += a[i]! * b[i]!;
  return d;
}

async function main(): Promise<void> {
  const t0 = Date.now();
  const sets = loadEvalSets("eval/data", parseSets(arg("--sets")));
  const threadsArg = arg("--threads");
  const threads = threadsArg ? Number(threadsArg) : undefined;
  const sessionOpts = threads ? { session_options: { intraOpNumThreads: threads, interOpNumThreads: 1 } } : {};
  const extractor = await pipeline("feature-extraction", EMBEDDING_MODEL, {
    dtype: EMBEDDING_DTYPE,
    device: "cpu",
    ...sessionOpts,
  });
  const embed: EmbedFn = async (texts) => {
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += 16) {
      const t = await extractor(texts.slice(i, i + 16), { pooling: "cls", normalize: true });
      out.push(...(t.tolist() as number[][]));
    }
    return out;
  };
  const generator = await pipeline("text-generation", LLM_MODEL, {
    dtype: "q4",
    device: "cpu",
    ...sessionOpts,
  });
  const generate = async (system: string, user: string): Promise<string> => {
    const out = (await generator(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      { max_new_tokens: 256, do_sample: false, return_full_text: false },
    )) as Array<{ generated_text?: unknown }>;
    const g = out[0]?.generated_text;
    if (typeof g === "string") return g;
    if (Array.isArray(g)) {
      const last = g[g.length - 1] as { content?: unknown } | undefined;
      if (typeof last?.content === "string") return last.content;
    }
    return "";
  };
  process.stderr.write(`models loaded in ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);

  const provider: EvalProvider = {
    name: "node-granite-qwen3",
    async retrieverFor(doc) {
      const r = createRetriever(embed);
      const handle = await r.build(doc);
      return (q) => r.topK(handle, q, 8);
    },
    llm: createLocalProvider(generate),
  };

  const rows: { name: string; report: Awaited<ReturnType<typeof runSet>>["report"] }[] = [];
  const traces: Record<string, ItemTrace[]> = {};
  const calib: { answerable: boolean; rrfTop1: number; maxCos: number }[] = [];

  for (const set of sets) {
    const t = Date.now();
    const { report, traces: tr } = await runSet(set, provider);
    rows.push({ name: set.name, report });
    traces[set.name] = tr;
    process.stderr.write(`ran "${set.name}" in ${((Date.now() - t) / 1000).toFixed(1)}s\n`);
    await collectCalibration(set, embed, provider, calib);
  }

  const settings = `threads=${threads ?? "default"}`;
  process.stdout.write(formatReport(rows, `${provider.name} (${settings})`));
  process.stdout.write("\n\n" + calibrationReport(calib));
  const jsonPath = arg("--json");
  if (jsonPath) {
    writeFileSync(
      jsonPath,
      JSON.stringify({ provider: provider.name, settings: { threads: threads ?? null }, rows, traces }, null, 1) + "\n",
    );
  }
}

// For each question collect the RRF top-1 score (what ask() thresholds on today) and the max
// dense cosine (the signal the abstention shortcut SHOULD use). Lets us judge separability.
async function collectCalibration(
  set: EvalSet,
  embed: EmbedFn,
  provider: EvalProvider,
  out: { answerable: boolean; rrfTop1: number; maxCos: number }[],
): Promise<void> {
  const retrieve = await provider.retrieverFor(set.doc);
  const segVecs = await embed(set.doc.segments.map((s) => s.text));
  for (const q of set.questions) {
    const retrieved = await retrieve(q.question);
    const rrfTop1 = retrieved[0]?.score ?? 0;
    const [qv] = await embed([q.question]);
    const maxCos = Math.max(...segVecs.map((v) => cosine(qv!, v)));
    out.push({ answerable: q.answerable, rrfTop1, maxCos });
  }
}

// Leave-one-out: for each held-out point, pick the threshold on the rest that best separates
// answerable (score high) from unanswerable (score low), classify the held-out point, report
// accuracy. Also report the threshold chosen on the full set.
function calibrate(points: { answerable: boolean; score: number }[]): {
  looAccuracy: number;
  fullThreshold: number;
} {
  const bestThreshold = (pts: typeof points): number => {
    const cands = [...new Set(pts.map((p) => p.score))].sort((a, b) => a - b);
    let best = cands[0] ?? 0;
    let bestJ = -Infinity;
    for (let i = 0; i < cands.length; i++) {
      const thr = i === 0 ? cands[0]! - 1e-6 : (cands[i - 1]! + cands[i]!) / 2;
      let tp = 0,
        fn = 0,
        tn = 0,
        fp = 0;
      for (const p of pts) {
        const predAnswerable = p.score >= thr;
        if (p.answerable) {
          if (predAnswerable) tp++;
          else fn++;
        } else if (predAnswerable) fp++;
        else tn++;
      }
      const tpr = tp + fn ? tp / (tp + fn) : 0;
      const tnr = tn + fp ? tn / (tn + fp) : 0;
      const j = tpr + tnr - 1;
      if (j > bestJ) {
        bestJ = j;
        best = thr;
      }
    }
    return best;
  };
  let correct = 0;
  for (let i = 0; i < points.length; i++) {
    const rest = points.filter((_, j) => j !== i);
    const thr = bestThreshold(rest);
    const p = points[i]!;
    const predAnswerable = p.score >= thr;
    if (predAnswerable === p.answerable) correct++;
  }
  return { looAccuracy: correct / points.length, fullThreshold: bestThreshold(points) };
}

function calibrationReport(calib: { answerable: boolean; rrfTop1: number; maxCos: number }[]): string {
  const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const ans = calib.filter((c) => c.answerable);
  const un = calib.filter((c) => !c.answerable);
  const rrf = calibrate(calib.map((c) => ({ answerable: c.answerable, score: c.rrfTop1 })));
  const cos = calibrate(calib.map((c) => ({ answerable: c.answerable, score: c.maxCos })));
  return [
    "### Abstention-signal calibration (leave-one-out)",
    "",
    `Questions: ${calib.length} (answerable ${ans.length}, unanswerable ${un.length})`,
    "",
    "| Signal | mean(answerable) | mean(unanswerable) | LOO accuracy | threshold |",
    "|---|---|---|---|---|",
    `| RRF top-1 score | ${mean(ans.map((c) => c.rrfTop1)).toFixed(4)} | ${mean(un.map((c) => c.rrfTop1)).toFixed(4)} | ${(rrf.looAccuracy * 100).toFixed(1)}% | ${rrf.fullThreshold.toFixed(4)} |`,
    `| max dense cosine | ${mean(ans.map((c) => c.maxCos)).toFixed(4)} | ${mean(un.map((c) => c.maxCos)).toFixed(4)} | ${(cos.looAccuracy * 100).toFixed(1)}% | ${cos.fullThreshold.toFixed(4)} |`,
    "",
    "Baseline (always answer): " +
      `${((ans.length / calib.length) * 100).toFixed(1)}% accuracy.`,
  ].join("\n");
}

main().catch((e: unknown) => {
  process.stderr.write(`${e instanceof Error ? e.stack ?? e.message : String(e)}\n`);
  process.exitCode = 1;
});
