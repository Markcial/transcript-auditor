// Summarises several eval/run-real.ts --json dumps of the same configuration: each metric as
// mean and range over runs, plus run-to-run stability (share of questions whose verdict, evidence
// and answer sentence were identical in every run).
//   node --import ./eval/register.mjs eval/summarize-runs.ts <dump1.json> <dump2.json> ...
import { readFileSync } from "node:fs";
import type { Report } from "../src/eval/metrics";
import type { ItemTrace } from "./run";

interface Dump {
  settings?: unknown;
  rows: { name: string; report: Report }[];
  traces: Record<string, ItemTrace[]>;
}

type Metric = [label: string, get: (r: Report) => number | null, kind: "pct" | "count"];

const METRICS: Metric[] = [
  ["Overclaim rate, verifier OFF", (r) => r.overclaimOff.rate, "pct"],
  ["Overclaim rate, verifier ON", (r) => r.overclaimOn.rate, "pct"],
  ["Not-stated recall (strict)", (r) => r.notStatedRecall, "pct"],
  ["Abstention recall (unverified counted)", (r) => r.abstention.recall, "pct"],
  ["Unanswerable answered", (r) => r.outcomes.unanswerable.answered, "count"],
  ["Unanswerable unverified", (r) => r.outcomes.unanswerable.unverified, "count"],
  ["Answerable correct (answered, cites gold)", (r) => r.outcomes.answerable.correct, "count"],
  ["Answerable wrongly Not stated", (r) => r.outcomes.answerable.notStated, "count"],
  ["Answerable unverified", (r) => r.outcomes.answerable.unverified, "count"],
  ["Answerable wrong evidence", (r) => r.outcomes.answerable.wrongEvidence, "count"],
  ["Segment precision", (r) => r.segments.precision, "pct"],
  ["Segment recall", (r) => r.segments.recall, "pct"],
  ["Fabricated citations, ON", (r) => r.fabricatedOn, "count"],
];

export function signature(t: ItemTrace): string {
  const v = t.verdict;
  const ev = v.kind === "not_stated" ? v.reason : v.evidence.map((e) => e.segmentId).join(",");
  return JSON.stringify([v.kind, ev, v.kind === "answered" ? v.answer : null]);
}

function fmt(xs: number[], kind: "pct" | "count"): string {
  if (xs.length === 0) return "n/a";
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const f = (x: number): string => (kind === "pct" ? (x * 100).toFixed(1) + "%" : Number.isInteger(x) ? String(x) : x.toFixed(1));
  return lo === hi ? f(mean) : `${f(mean)} (${f(lo)}–${f(hi)})`;
}

function main(): void {
  const dumps = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, "utf8")) as Dump);
  const names = dumps[0]!.rows.map((r) => r.name);
  const out = [`Runs: ${dumps.length}`, "", `| Metric | ${names.join(" | ")} |`, `|---|${names.map(() => "---").join("|")}|`];
  out.push(
    `| Questions (unanswerable) | ${names
      .map((n) => {
        const r = dumps[0]!.rows.find((x) => x.name === n)!.report;
        return `${r.questions} (${r.unanswerable})`;
      })
      .join(" | ")} |`,
  );
  for (const [label, get, kind] of METRICS) {
    const cells = names.map((n) => {
      const xs = dumps
        .map((d) => d.rows.find((r) => r.name === n)?.report)
        .filter((r): r is Report => r !== undefined)
        .map(get)
        .filter((x): x is number => x !== null);
      return fmt(xs, kind);
    });
    out.push(`| ${label} | ${cells.join(" | ")} |`);
  }
  const stable = names.map((n) => {
    const per = dumps.map((d) => d.traces[n] ?? []);
    const qs = per[0]!.length;
    let same = 0;
    for (let i = 0; i < qs; i++) if (new Set(per.map((p) => {
      const t = p[i];
      return t ? signature(t) : "?";
    })).size === 1) same++;
    return `${same}/${qs}`;
  });
  out.push(`| Identical verdict, evidence and answer in every run | ${stable.join(" | ")} |`);
  process.stdout.write(out.join("\n") + "\n");
}

if (process.argv[1]?.endsWith("eval/summarize-runs.ts")) main();
