// Re-applies the Whisper post-processing (repetition-loop collapse, src/normalize/repetition.ts)
// to a bundled example transcript without re-running Whisper: each stored segment is one
// Whisper chunk (whisperToDoc maps chunks to segments 1:1), so the segments are turned back into
// chunks and re-assembled. Segment IDs after a removed loop shift; metadata is kept.
//   node --import ./eval/register.mjs eval/whisper/collapse-example.ts public/examples/nasa-crew9.json
import { readFileSync, writeFileSync } from "node:fs";
import type { ContentDoc } from "../../src/domain/types";
import { collapseRepeats } from "../../src/normalize/repetition";
import { whisperToDoc, type WhisperChunk } from "../../src/normalize/whisper";

function main(): void {
  const file = process.argv[2];
  if (!file) throw new Error("usage: collapse-example.ts <example.json>");
  const text = readFileSync(file, "utf8");
  const indent = /\n( +)"/.exec(text)?.[1]?.length ?? 2;
  const raw = JSON.parse(text) as ContentDoc & Record<string, unknown>;
  const chunks: WhisperChunk[] = raw.segments.map((s) => {
    if (s.locator.kind !== "time") throw new Error(`${s.id}: not a timed segment`);
    return { text: s.text, timestamp: [s.locator.startSec, s.locator.endSec] };
  });
  const { loops, removedWords } = collapseRepeats(chunks);
  if (raw.kind !== "audio" && raw.kind !== "video") throw new Error("not a media example");
  const doc = whisperToDoc(chunks, raw.id, raw.kind);
  const out = { ...raw, segments: doc.segments };
  writeFileSync(file, JSON.stringify(out, null, indent) + "\n");
  process.stderr.write(
    `${file}: ${raw.segments.length} -> ${doc.segments.length} segments, ${removedWords} words removed, loops: ${JSON.stringify(loops)}\n`,
  );
}

main();
