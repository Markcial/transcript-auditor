import { describe, expect, it } from "vitest";
import { normalizeVtt } from "./vtt";

const VTT = `WEBVTT

00:00:00.000 --> 00:00:02.000
<v Alice>Hi there.

00:00:02.000 --> 00:00:03.500
<v Alice>How are you?

00:00:03.500 --> 00:00:06.000
<v Bob>I am fine.`;

describe("normalizeVtt", () => {
  it("parses times in seconds and sets duration", () => {
    const doc = normalizeVtt(VTT, "d");
    expect(doc.kind).toBe("timed-text");
    expect(doc.durationSec).toBe(6);
    const loc = doc.segments[0].locator as { kind: string; startSec: number; endSec: number };
    expect(loc.kind).toBe("time");
    expect(loc.startSec).toBe(0);
  });

  it("merges consecutive same-speaker cues into one turn", () => {
    const doc = normalizeVtt(VTT, "d");
    expect(doc.segments).toHaveLength(2);
    expect(doc.segments[0].speaker).toBe("Alice");
    expect(doc.segments[0].text).toBe("Hi there. How are you?");
    const loc = doc.segments[0].locator as { kind: string; startSec: number; endSec: number };
    expect(loc).toEqual({ kind: "time", startSec: 0, endSec: 3.5 });
    expect(doc.segments[1].speaker).toBe("Bob");
    expect(doc.segments[1].text).toBe("I am fine.");
  });

  it("assigns stable S-NNN ids after merging", () => {
    const doc = normalizeVtt(VTT, "d");
    expect(doc.segments.map((s) => s.id)).toEqual(["S-001", "S-002"]);
    expect(doc.segments[0].source).toBe("subtitle-file");
  });

  it("uses null speaker when no voice tag", () => {
    const doc = normalizeVtt("WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHello", "d");
    expect(doc.segments[0].speaker).toBeNull();
    expect(doc.segments[0].text).toBe("Hello");
  });

  it("reads a leading 'Name:' prefix as speaker", () => {
    const doc = normalizeVtt("WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nCarol: Hello", "d");
    expect(doc.segments[0].speaker).toBe("Carol");
    expect(doc.segments[0].text).toBe("Hello");
  });

  it("accepts MM:SS.mmm short timestamps", () => {
    const doc = normalizeVtt("WEBVTT\n\n01:02.500 --> 01:04.000\nHi", "d");
    const loc = doc.segments[0].locator as { startSec: number; endSec: number };
    expect(loc.startSec).toBe(62.5);
    expect(loc.endSec).toBe(64);
  });

  it("ignores NOTE blocks and cue identifier lines", () => {
    const vtt = "WEBVTT\n\nNOTE this is a comment\n\ncue1\n00:00:00.000 --> 00:00:01.000\nHello";
    const doc = normalizeVtt(vtt, "d");
    expect(doc.segments).toHaveLength(1);
    expect(doc.segments[0].text).toBe("Hello");
  });

  it("does not merge across different speakers even if contiguous", () => {
    const vtt =
      "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n<v A>One\n\n00:00:01.000 --> 00:00:02.000\n<v B>Two";
    const doc = normalizeVtt(vtt, "d");
    expect(doc.segments).toHaveLength(2);
  });
});
