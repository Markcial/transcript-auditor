// Whisper WER: compares hypothesis runs (eval/whisper/transcribe.ts output) with the published
// references listed in sources.ts, fetched at run time.
//
//   node --import ./eval/register.mjs eval/wer/run.ts [--runs eval/wer/.cache/runs] [--out eval/wer/results.json]
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { WhisperChunk } from "../../src/normalize/whisper";
import { collapseRepeats } from "../../src/normalize/repetition";
import { between, htmlToText, stripCueSpeaker, stripMoncloaLabels, subtitleCues } from "./references";
import { WER_ITEMS, type WerReference } from "./sources";
import { normalizeWords, wordErrorRate, type WerResult } from "./wer";

interface Run {
  model: string;
  dtype: string;
  language: string;
  audioDurationSec: number;
  timing: { transcribeSec: number; modelLoadSec: number; realTimeFactor: number };
  chunks: WhisperChunk[];
}

const UA = { "User-Agent": "Mozilla/5.0 (transcript-auditor eval; https://github.com/Markcial/transcript-auditor)" };

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
}

async function referenceText(ref: WerReference): Promise<string> {
  const res = await fetch(ref.url, { headers: UA });
  if (!res.ok) throw new Error(`${ref.url}: HTTP ${res.status}`);
  const body = await res.text();
  if (ref.kind === "srt") return subtitleCues(body).map(stripCueSpeaker).join(" ");
  return stripMoncloaLabels(between(htmlToText(body), ref.start ?? "", ref.end ?? ""));
}

const pct = (x: number) => (x * 100).toFixed(1) + "%";

// Diagnostic only: a chunk with more than LOOP_WPS words per second of audio is a Whisper
// repetition loop ("de la de la de la…") if it also has more than 50 words. Speech rarely
// passes ~4 words/s; chunk timestamps are coarse, so short chunks are never flagged.
const LOOP_WPS = 8;
function isLoop(c: WhisperChunk): boolean {
  const [a, b] = c.timestamp;
  const words = c.text.trim().split(/\s+/).length;
  return b !== null && words > 50 && words / Math.max(b - a, 0.5) > LOOP_WPS;
}

async function main(): Promise<void> {
  const runsDir = arg("--runs", "eval/wer/.cache/runs");
  const outPath = arg("--out", "eval/wer/results.json");
  const files = readdirSync(runsDir).filter((f) => f.endsWith(".json") && !f.endsWith(".doc.json"));
  const items = [];
  const lines = ["| Item | Run | Reference | Ref words | S / D / I | WER (raw Whisper) | WER (app, loops collapsed) | Audio | Transcribe (CPU) | RTF |", "|---|---|---|---|---|---|---|---|---|---|"];
  for (const item of WER_ITEMS) {
    const refs: [string, WerReference][] = [["primary", item.reference]];
    if (item.secondary) refs.push(["secondary", item.secondary]);
    const refWords = new Map<string, string[]>();
    for (const [k, r] of refs) refWords.set(k, normalizeWords(await referenceText(r), item.lang));
    const runs = [];
    for (const f of files.filter((f) => f.startsWith(item.runPrefix + "-")).sort()) {
      const run = JSON.parse(readFileSync(join(runsDir, f), "utf8")) as Run;
      const hyp = normalizeWords(run.chunks.map((c) => c.text).join(" "), item.lang);
      const loops = run.chunks.filter(isLoop);
      const hypNoLoops = normalizeWords(run.chunks.filter((c) => !isLoop(c)).map((c) => c.text).join(" "), item.lang);
      // What the app stores and shows: Whisper output after the repetition-loop collapse.
      const collapsed = collapseRepeats(run.chunks);
      const hypApp = normalizeWords(collapsed.chunks.map((c) => c.text).join(" "), item.lang);
      const results: Record<string, WerResult> = {};
      const appView: Record<string, WerResult> = {};
      const noLoops: Record<string, WerResult> = {};
      for (const [k] of refs) {
        const r = wordErrorRate(refWords.get(k)!, hyp);
        results[k] = r;
        appView[k] = wordErrorRate(refWords.get(k)!, hypApp);
        if (loops.length > 0) noLoops[k] = wordErrorRate(refWords.get(k)!, hypNoLoops);
        lines.push(
          `| ${item.id} | ${f.replace(/\.json$/, "")} | ${k} | ${r.refWords} | ${r.substitutions} / ${r.deletions} / ${r.insertions} | **${pct(r.wer)}** | ${pct(appView[k]!.wer)} | ${run.audioDurationSec}s | ${run.timing.transcribeSec}s | ${run.timing.realTimeFactor} |`,
        );
      }
      runs.push({
        run: f,
        model: run.model,
        dtype: run.dtype,
        language: run.language,
        audioDurationSec: run.audioDurationSec,
        modelLoadSec: run.timing.modelLoadSec,
        transcribeSec: run.timing.transcribeSec,
        realTimeFactor: run.timing.realTimeFactor,
        wer: results,
        werAppView: appView,
        collapsedLoops: collapsed.loops,
        repetitionLoops: loops.map((c) => ({ timestamp: c.timestamp, words: c.text.trim().split(/\s+/).length })),
        ...(loops.length > 0 ? { werExcludingLoops_diagnosticOnly: noLoops } : {}),
      });
    }
    items.push({ ...item, runs });
  }
  const out = {
    note: "Whisper WER, measured. Normalization: eval/wer/wer.ts header. Edited (non-verbatim) references make WER an upper bound.",
    measuredAt: new Date().toISOString(),
    items,
  };
  writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
  process.stdout.write(lines.join("\n") + "\n");
}

main().catch((e: unknown) => {
  process.stderr.write(`${e instanceof Error ? (e.stack ?? e.message) : String(e)}\n`);
  process.exitCode = 1;
});
