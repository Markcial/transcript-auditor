// Evaluation runner. The provider is injected, so the same
// runner drives the weight-free mock (`npm run eval:mock`) and the real Node CPU models
// (eval/run-real.ts).
//   node --import ./eval/register.mjs eval/run.ts --provider mock
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ContentDoc, ModelAnswer, Retrieved, Verdict } from "../src/domain/types";
import { parseContentDoc } from "../src/example/load";
import { ask, type AnswerProvider, type RetrieveFn } from "../src/qa/ask";
import { buildBm25, rankBm25 } from "../src/retrieval/bm25";
import {
  computeReport,
  shownFromModel,
  shownFromVerdict,
  type EvalItem,
  type Overclaim,
  type PrecisionRecall,
  type Report,
} from "../src/eval/metrics";

export interface EvalQuestion {
  id: string;
  question: string;
  answerable: boolean;
  goldIds: string[];
}

export interface EvalSet {
  name: string;
  doc: ContentDoc;
  questions: EvalQuestion[];
}

export interface EvalProvider {
  name: string;
  retrieverFor(doc: ContentDoc): Promise<RetrieveFn>;
  llm: AnswerProvider;
}

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function parseQuestions(
  v: unknown,
  file: string,
): { transcript: string; questions: EvalQuestion[] } {
  if (!isRec(v) || typeof v["transcript"] !== "string" || !Array.isArray(v["questions"])) {
    throw new Error(`${file}: expected { transcript, questions[] }`);
  }
  const questions = v["questions"].map((q: unknown, i): EvalQuestion => {
    if (
      !isRec(q) ||
      typeof q["id"] !== "string" ||
      typeof q["question"] !== "string" ||
      typeof q["answerable"] !== "boolean" ||
      !Array.isArray(q["goldIds"]) ||
      !q["goldIds"].every((g): g is string => typeof g === "string")
    ) {
      throw new Error(`${file}: invalid question #${i}`);
    }
    return {
      id: q["id"],
      question: q["question"],
      answerable: q["answerable"],
      goldIds: q["goldIds"],
    };
  });
  return { transcript: v["transcript"], questions };
}

// "en-job-interview.json" -> "EN job interview"
function displayName(transcriptFile: string): string {
  const base = transcriptFile.split("/").pop() ?? transcriptFile;
  const [lang = "", ...rest] = base.replace(/\.json$/, "").split("-");
  return [lang.toUpperCase(), ...rest].join(" ");
}

// The question files, in report order. The two synthetic sets are the TUNING sets (verifier
// thresholds were chosen on them); the NASA set runs on the bundled Whisper transcript and is
// HELD OUT (nothing was tuned on it).
export const EVAL_FILES = {
  en: "en-questions.json",
  es: "es-questions.json",
  nasa: "nasa-questions.json",
} as const;
export type EvalSetKey = keyof typeof EVAL_FILES;

// Loads question sets from `dir` with the transcripts they name (paths relative to `dir`).
// Defaults to the two synthetic sets.
export function loadEvalSets(dir: string, keys: EvalSetKey[] = ["en", "es"]): EvalSet[] {
  const readJson = (f: string): unknown => JSON.parse(readFileSync(join(dir, f), "utf8"));
  return keys.map((key) => {
    const qf = EVAL_FILES[key];
    const { transcript, questions } = parseQuestions(readJson(qf), qf);
    const name = key === "nasa" ? "NASA Crew-9 (Whisper)" : displayName(transcript);
    return { name, doc: parseContentDoc(readJson(transcript)), questions };
  });
}

// Per-question record of one run, for dumps and run-to-run stability.
export interface ItemTrace {
  id: string;
  question: string;
  answerable: boolean;
  goldIds: string[];
  raw: string | null;
  parsed: ModelAnswer | null;
  retrieved: Retrieved[];
  verdict: Verdict;
}

export async function runSet(
  set: EvalSet,
  provider: EvalProvider,
): Promise<{ items: EvalItem[]; report: Report; traces: ItemTrace[] }> {
  const retrieve = await provider.retrieverFor(set.doc);
  const items: EvalItem[] = [];
  const traces: ItemTrace[] = [];
  for (const q of set.questions) {
    // Capture the raw model output (verifier OFF) of the last LLM call made by ask().
    let lastParsed: ModelAnswer | null = null;
    let lastRaw: string | null = null;
    const llm: AnswerProvider = {
      async answer(req) {
        const out = await provider.llm.answer(req);
        lastParsed = out.parsed;
        lastRaw = out.raw;
        return out;
      },
    };
    let lastRetrieved: Retrieved[] = [];
    const tracedRetrieve: RetrieveFn = async (question) => (lastRetrieved = await retrieve(question));
    const verdict = await ask(q.question, set.doc, tracedRetrieve, llm);
    traces.push({
      id: q.id,
      question: q.question,
      answerable: q.answerable,
      goldIds: q.goldIds,
      raw: lastRaw,
      parsed: lastParsed,
      retrieved: lastRetrieved,
      verdict,
    });
    items.push({
      id: q.id,
      answerable: q.answerable,
      goldIds: q.goldIds,
      off: shownFromModel(lastParsed),
      on: shownFromVerdict(verdict),
    });
  }
  return { items, report: computeReport(items, set.doc), traces };
}

// Weight-free stand-in: BM25-only retrieval + an extractive "LLM" that answers with the top
// candidate verbatim (and abstains when nothing matched). `fabricate` makes it also cite an ID
// that is not in the transcript, to prove the verifier strips it.
export function mockProvider(opts: { fabricate?: boolean } = {}): EvalProvider {
  return {
    name: "mock",
    async retrieverFor(doc) {
      const index = buildBm25(doc.segments.map((s) => ({ id: s.id, text: s.text })));
      return async (q): Promise<Retrieved[]> =>
        rankBm25(index, q)
          .filter((h) => h.score > 0)
          .slice(0, 8)
          .map((h, i) => ({
            segmentId: h.segmentId,
            score: h.score,
            bm25Rank: i + 1,
            denseRank: -1,
          }));
    },
    llm: {
      async answer({ candidates }) {
        const top = candidates[0];
        const parsed: ModelAnswer = top
          ? { ids: opts.fabricate ? [top.id, "S-999"] : [top.id], answer: top.text }
          : { ids: [], answer: null };
        return { raw: JSON.stringify(parsed), parsed };
      },
    },
  };
}

const pct = (n: number | null): string => (n === null ? "n/a" : `${(n * 100).toFixed(1)}%`);
const pr = (v: PrecisionRecall): [string, string] => [pct(v.precision), pct(v.recall)];
const oc = (o: Overclaim): string => `${pct(o.rate)} (${o.overclaims}/${o.answers})`;

export function formatReport(
  rows: { name: string; report: Report }[],
  providerName: string,
): string {
  const label =
    providerName === "mock"
      ? "MOCK provider (no model weights; numbers say nothing about the real models)"
      : providerName;
  const cells = (f: (r: Report) => string): string => rows.map((r) => f(r.report)).join(" | ");
  const line = (metric: string, f: (r: Report) => string): string => `| ${metric} | ${cells(f)} |`;
  return [
    `### Eval results: ${label}`,
    "",
    `| Metric | ${rows.map((r) => r.name).join(" | ")} |`,
    `|---|${rows.map(() => "---").join("|")}|`,
    line("Questions (unanswerable)", (r) => `${r.questions} (${r.unanswerable})`),
    line("Segment precision", (r) => pr(r.segments)[0]),
    line("Segment recall", (r) => pr(r.segments)[1]),
    line("Abstention precision", (r) => pr(r.abstention)[0]),
    line("Abstention recall (unverified counted as abstention)", (r) => pr(r.abstention)[1]),
    line("Not-stated recall (strict: only \"Not stated\")", (r) => pct(r.notStatedRecall)),
    line("Unanswerable: not stated / unverified / answered", (r) => {
      const u = r.outcomes.unanswerable;
      return `${u.notStated} / ${u.unverified} / ${u.answered}`;
    }),
    line("Answerable: correct / wrong evidence / unverified / not stated", (r) => {
      const a = r.outcomes.answerable;
      return `${a.correct} / ${a.wrongEvidence} / ${a.unverified} / ${a.notStated}`;
    }),
    line("Overclaim rate, verifier OFF", (r) => oc(r.overclaimOff)),
    line("Overclaim rate, verifier ON", (r) => oc(r.overclaimOn)),
    line("Fabricated citations, OFF", (r) => String(r.fabricatedOff)),
    line("Fabricated citations, ON", (r) => String(r.fabricatedOn)),
  ].join("\n");
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const i = args.indexOf("--provider");
  const which = i >= 0 ? args[i + 1] : undefined;
  if (which !== "mock") {
    process.stderr.write("usage: eval/run.ts --provider mock   (real models: eval/run-real.ts)\n");
    process.exitCode = 2;
    return;
  }
  const provider = mockProvider();
  const rows: { name: string; report: Report }[] = [];
  for (const set of loadEvalSets("eval/data"))
    rows.push({ name: set.name, report: (await runSet(set, provider)).report });
  process.stdout.write(formatReport(rows, provider.name) + "\n");
}

// Only run as a script (not when imported by run-real.ts or the tests).
if (process.argv[1]?.endsWith("eval/run.ts")) {
  main().catch((e: unknown) => {
    process.stderr.write(`${e instanceof Error ? (e.stack ?? e.message) : String(e)}\n`);
    process.exitCode = 1;
  });
}
