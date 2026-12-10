import type { ContentDoc, Segment } from "../domain/types";

export interface Topic {
  segmentIds: string[];
  startSec?: number; // present for timed content
  label: string | null; // deterministic grouping leaves this null; the LLM fills it
}

export interface TopicOptions {
  gapSec: number; // start a new topic when the time gap exceeds this (timed content)
  maxGroup: number; // and never exceed this many segments per topic
}

function startOf(seg: Segment): number | undefined {
  return seg.locator.kind === "time" ? seg.locator.startSec : undefined;
}
function endOf(seg: Segment): number | undefined {
  return seg.locator.kind === "time" ? seg.locator.endSec : undefined;
}

// Deterministic topic grouping: consecutive segments, split on a time gap or at a
// size cap. Labels are written by the LLM later.
export function groupTopics(doc: ContentDoc, opts: TopicOptions): Topic[] {
  const topics: Topic[] = [];
  let current: Segment[] = [];

  const flush = () => {
    if (current.length === 0) return;
    const first = current[0]!;
    const start = startOf(first);
    topics.push({
      segmentIds: current.map((s) => s.id),
      ...(start !== undefined ? { startSec: start } : {}),
      label: null,
    });
    current = [];
  };

  for (const seg of doc.segments) {
    const prev = current[current.length - 1];
    const prevEnd = prev ? endOf(prev) : undefined;
    const thisStart = startOf(seg);
    const gapExceeded =
      prevEnd !== undefined && thisStart !== undefined && thisStart - prevEnd > opts.gapSec;
    if (current.length >= opts.maxGroup || gapExceeded) flush();
    current.push(seg);
  }
  flush();
  return topics;
}
