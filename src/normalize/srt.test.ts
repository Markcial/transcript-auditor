import { describe, expect, it } from "vitest";
import { normalizeSrt } from "./srt";

const SRT = `1
00:00:00,000 --> 00:00:02,000
<v Alice>Hi there.

2
00:00:02,000 --> 00:00:03,500
<v Alice>How are you?

3
00:00:03,500 --> 00:00:06,000
<v Bob>I am fine.`;

describe("normalizeSrt", () => {
  it("parses comma-millisecond times in seconds", () => {
    const doc = normalizeSrt(SRT, "d");
    expect(doc.kind).toBe("timed-text");
    const loc = doc.segments[0].locator as { kind: string; startSec: number; endSec: number };
    expect(loc).toEqual({ kind: "time", startSec: 0, endSec: 3.5 });
  });

  it("merges consecutive same-speaker cues and assigns stable ids", () => {
    const doc = normalizeSrt(SRT, "d");
    expect(doc.segments).toHaveLength(2);
    expect(doc.segments.map((s) => s.id)).toEqual(["S-001", "S-002"]);
    expect(doc.segments[0].text).toBe("Hi there. How are you?");
    expect(doc.segments[0].source).toBe("subtitle-file");
  });

  it("uses null speaker with no tag and joins multi-line cue text", () => {
    const doc = normalizeSrt("1\n00:00:00,000 --> 00:00:01,000\nHello\nworld", "d");
    expect(doc.segments[0].speaker).toBeNull();
    expect(doc.segments[0].text).toBe("Hello world");
  });
});
