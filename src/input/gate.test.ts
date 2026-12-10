import { describe, expect, it } from "vitest";
import { detectInputKind, gateInput } from "./gate";

describe("detectInputKind", () => {
  it("detects vtt by header", () => {
    expect(detectInputKind("captions.txt", "WEBVTT\n\n...")).toBe("vtt");
  });
  it("detects srt by index + comma timestamp", () => {
    expect(detectInputKind("x", "1\n00:00:00,000 --> 00:00:01,000\nhi")).toBe("srt");
  });
  it("detects srt/vtt by extension", () => {
    expect(detectInputKind("movie.srt", "weird")).toBe("srt");
    expect(detectInputKind("movie.vtt", "weird")).toBe("vtt");
  });
  it("falls back to plain", () => {
    expect(detectInputKind("notes.txt", "just some prose here")).toBe("plain");
  });
});

describe("gateInput", () => {
  it("accepts normal text when no cap is set", () => {
    const r = gateInput({ kind: "plain", content: "a b c d e" }, null);
    expect(r.ok).toBe(true);
  });

  it("rejects text over the word cap, stating the cap", () => {
    const r = gateInput({ kind: "plain", content: "one two three four five" }, 3);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toContain("3");
    }
  });

  it("rejects empty/whitespace input", () => {
    const r = gateInput({ kind: "plain", content: "   \n  " }, null);
    expect(r.ok).toBe(false);
  });

  it("counts words from cue text for subtitles, not timestamps", () => {
    const vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\none two three four";
    const r = gateInput({ kind: "vtt", content: vtt }, 3);
    expect(r.ok).toBe(false);
  });
});
