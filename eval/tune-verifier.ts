// Offline verifier tuning: re-verifies the SAME model outputs from eval/run-real.ts --json dumps
// under a grid of strict-verifier policies, so thresholds can be compared without re-running the
// language model. Retrieval is recomputed (granite, 1 thread) when a dump has no retrieved list.
//   node --import ./eval/register.mjs eval/tune-verifier.ts [--tuning-only] <dump.json> [more dumps...]
// --tuning-only  skip the NASA group (use it for dumps made against an older NASA transcript)
//
// Report the policy chosen on the TUNING sets (EN, ES synthetic); the NASA set is held out.
import { readFileSync } from "node:fs";
import { pipeline } from "@huggingface/transformers";
import type { Retrieved, Verdict } from "../src/domain/types";
import { computeReport, shownFromModel, shownFromVerdict, type EvalItem } from "../src/eval/metrics";
import { detectLanguage } from "../src/lang/detect";
import { EMBEDDING_DTYPE, EMBEDDING_MODEL } from "../src/retrieval/embeddings";
import { createRetriever, type EmbedFn } from "../src/retrieval/index";
import { verify, type VerifierPolicy } from "../src/verifier/verify";
import { EVAL_FILES, loadEvalSets, type EvalSet, type EvalSetKey, type ItemTrace } from "./run";

interface Dump {
  traces: Record<string, ItemTrace[]>;
}

export function reverify(set: EvalSet, t: ItemTrace, retrieved: Retrieved[], policy: VerifierPolicy): Verdict {
  if (t.parsed === null) return { kind: "not_stated", reason: "malformed_twice" };
  const q = detectLanguage(t.question);
  const questionLanguage = q === "en" || q === "es" ? q : set.doc.language === "es" ? "es" : "en";
  return verify({ output: t.parsed, retrieved, doc: set.doc, questionLanguage, question: t.question, policy });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const tuningOnly = args.includes("--tuning-only");
  const dumps = args.filter((a) => !a.startsWith("--")).map((f) => JSON.parse(readFileSync(f, "utf8")) as Dump);
  const groups = tuningOnly ? [["EN job interview", "ES meeting"]] : [["EN job interview", "ES meeting"], ["NASA Crew-9 (Whisper)"]];
  const sets = loadEvalSets("eval/data", Object.keys(EVAL_FILES) as EvalSetKey[]);
  const extractor = await pipeline("feature-extraction", EMBEDDING_MODEL, {
    dtype: EMBEDDING_DTYPE,
    device: "cpu",
    session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 },
  });
  const embed: EmbedFn = async (texts) => {
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += 16) {
      const r = await extractor(texts.slice(i, i + 16), { pooling: "cls", normalize: true });
      out.push(...(r.tolist() as number[][]));
    }
    return out;
  };
  const retrievers = new Map<string, (q: string) => Promise<Retrieved[]>>();
  for (const s of sets) {
    const r = createRetriever(embed);
    const h = await r.build(s.doc);
    retrievers.set(s.name, (q) => r.topK(h, q, 8));
  }
  const grid: VerifierPolicy[] = [];
  for (const g of [null, 0.3, 0.4, 0.5, 0.6, 0.7])
    for (const c of [null, 0.75, 0.8, 0.82, 0.85]) grid.push({ groundingMin: g, relevanceMinCosine: c });

  const pct = (n: number, d: number): string => (d ? ((n / d) * 100).toFixed(1) + "%" : "n/a");
  const lines = [
    "| grounding | cosine | group | unans. not stated | unans. unverified | unans. answered | ans. correct | ans. not stated | ans. unverified | overclaim ON |",
    "|---|---|---|---|---|---|---|---|---|---|",
  ];
  for (const policy of grid) {
    for (const group of groups) {
      const agg = { un: 0, uNs: 0, uUv: 0, uAn: 0, an: 0, aOk: 0, aNs: 0, aUv: 0, answers: 0, over: 0 };
      for (const dump of dumps) {
        for (const set of sets.filter((s) => group.includes(s.name))) {
          const traces = dump.traces[set.name];
          if (!traces) continue;
          const items: EvalItem[] = [];
          for (const t of traces) {
            const retrieved = t.retrieved ?? (await retrievers.get(set.name)!(t.question));
            const v = reverify(set, t, retrieved, policy);
            items.push({ id: t.id, answerable: t.answerable, goldIds: t.goldIds, off: shownFromModel(t.parsed), on: shownFromVerdict(v) });
          }
          const r = computeReport(items, set.doc);
          const o = r.outcomes;
          agg.un += r.unanswerable;
          agg.uNs += o.unanswerable.notStated;
          agg.uUv += o.unanswerable.unverified;
          agg.uAn += o.unanswerable.answered;
          agg.an += r.questions - r.unanswerable;
          agg.aOk += o.answerable.correct;
          agg.aNs += o.answerable.notStated;
          agg.aUv += o.answerable.unverified;
          agg.answers += r.overclaimOn.answers;
          agg.over += r.overclaimOn.overclaims;
        }
      }
      if (agg.un + agg.an === 0) continue;
      lines.push(
        `| ${policy.groundingMin ?? "off"} | ${policy.relevanceMinCosine ?? "off"} | ${group.length > 1 ? "tuning (EN+ES)" : "held-out (NASA)"} | ${pct(agg.uNs, agg.un)} | ${pct(agg.uUv, agg.un)} | ${pct(agg.uAn, agg.un)} | ${pct(agg.aOk, agg.an)} | ${pct(agg.aNs, agg.an)} | ${pct(agg.aUv, agg.an)} | ${pct(agg.over, agg.answers)} (${agg.over}/${agg.answers}) |`,
      );
    }
  }
  process.stdout.write(lines.join("\n") + "\n");
}

if (process.argv[1]?.endsWith("eval/tune-verifier.ts")) {
  main().catch((e: unknown) => {
    process.stderr.write(`${e instanceof Error ? (e.stack ?? e.message) : String(e)}\n`);
    process.exitCode = 1;
  });
}
