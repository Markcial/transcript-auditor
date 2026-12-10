import { describe, expect, it } from "vitest";
import { normalizePlain } from "./plain";

describe("normalizePlain", () => {
  it("splits sentences and keeps exact offsets", () => {
    const text = "Hello world. This is a test.";
    const doc = normalizePlain(text, "doc1");
    expect(doc.segments.map((s) => s.id)).toEqual(["S-001", "S-002"]);
    expect(doc.segments[0].text).toBe("Hello world.");
    expect(doc.segments[1].text).toBe("This is a test.");
    const s0 = doc.segments[0].locator as { startChar: number; endChar: number };
    expect(text.slice(s0.startChar, s0.endChar)).toBe("Hello world.");
    const s1 = doc.segments[1].locator as { startChar: number; endChar: number };
    expect(text.slice(s1.startChar, s1.endChar)).toBe("This is a test.");
  });

  it("sets offset locator, user-text source, null speaker, text kind", () => {
    const doc = normalizePlain("One sentence here.", "d");
    expect(doc.kind).toBe("text");
    expect(doc.segments[0].locator.kind).toBe("offset");
    expect(doc.segments[0].source).toBe("user-text");
    expect(doc.segments[0].speaker).toBeNull();
    expect(doc.normalizationVersion).toBe("1");
  });

  it("treats blank-line blocks as paragraph boundaries", () => {
    const text = "Para one line.\n\nPara two line.";
    const doc = normalizePlain(text, "d");
    expect(doc.segments).toHaveLength(2);
    expect(doc.segments[0].text).toBe("Para one line.");
    expect(doc.segments[1].text).toBe("Para two line.");
  });

  it("handles ? and ! terminators", () => {
    const doc = normalizePlain("Is it? Yes! Done.", "d");
    expect(doc.segments.map((s) => s.text)).toEqual(["Is it?", "Yes!", "Done."]);
  });

  it("keeps a trailing sentence with no terminator", () => {
    const doc = normalizePlain("First. Second no period", "d");
    expect(doc.segments.map((s) => s.text)).toEqual(["First.", "Second no period"]);
  });

  it("is stable: same input => same IDs and offsets", () => {
    const text = "A sentence. B sentence. C sentence.";
    expect(normalizePlain(text, "d")).toEqual(normalizePlain(text, "d"));
  });

  it("produces no empty segments for extra whitespace/newlines", () => {
    const doc = normalizePlain("  \n\n  Hello there.  \n\n  ", "d");
    expect(doc.segments).toHaveLength(1);
    expect(doc.segments[0].text).toBe("Hello there.");
  });
});
