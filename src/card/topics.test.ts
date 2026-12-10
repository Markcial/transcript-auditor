import { describe, expect, it } from "vitest";
import { groupTopics } from "./topics";
import type { ContentDoc, Segment } from "../domain/types";

function timed(id: string, startSec: number, endSec: number): Segment {
  return { id, locator: { kind: "time", startSec, endSec }, speaker: null, text: "x", source: "whisper" };
}
function offset(id: string, i: number): Segment {
  return { id, locator: { kind: "offset", startChar: i * 10, endChar: i * 10 + 5 }, speaker: null, text: "x", source: "user-text" };
}
function doc(segments: Segment[], kind: ContentDoc["kind"]): ContentDoc {
  return { id: "d", kind, language: "unknown", normalizationVersion: "1", segments };
}

describe("groupTopics", () => {
  it("splits timed segments on a large time gap", () => {
    const d = doc(
      [timed("S-001", 0, 2), timed("S-002", 2, 4), timed("S-003", 90, 92)],
      "video",
    );
    const topics = groupTopics(d, { gapSec: 30, maxGroup: 100 });
    expect(topics).toHaveLength(2);
    expect(topics[0]!.segmentIds).toEqual(["S-001", "S-002"]);
    expect(topics[0]!.startSec).toBe(0);
    expect(topics[1]!.segmentIds).toEqual(["S-003"]);
    expect(topics[1]!.startSec).toBe(90);
  });

  it("caps group size", () => {
    const segs = Array.from({ length: 5 }, (_, i) => timed(`S-00${i + 1}`, i, i + 1));
    const topics = groupTopics(doc(segs, "audio"), { gapSec: 999, maxGroup: 2 });
    expect(topics.map((t) => t.segmentIds.length)).toEqual([2, 2, 1]);
  });

  it("groups offset (text) segments by size, with no startSec", () => {
    const segs = Array.from({ length: 3 }, (_, i) => offset(`S-00${i + 1}`, i));
    const topics = groupTopics(doc(segs, "text"), { gapSec: 30, maxGroup: 2 });
    expect(topics.map((t) => t.segmentIds)).toEqual([["S-001", "S-002"], ["S-003"]]);
    expect(topics[0]!.startSec).toBeUndefined();
    expect(topics[0]!.label).toBeNull();
  });

  it("returns no topics for an empty doc", () => {
    expect(groupTopics(doc([], "text"), { gapSec: 30, maxGroup: 8 })).toEqual([]);
  });
});
