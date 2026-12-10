import { describe, expect, it } from "vitest";
import { normalize } from "./index";

describe("normalize dispatcher", () => {
  it("routes plain text and detects language", () => {
    const doc = normalize({ kind: "plain", content: "The dog is here. The cat is there." }, "d");
    expect(doc.kind).toBe("text");
    expect(doc.language).toBe("en");
    expect(doc.segments).toHaveLength(2);
  });

  it("routes vtt and sets language from segment text", () => {
    const doc = normalize(
      { kind: "vtt", content: "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nel perro y la casa" },
      "d",
    );
    expect(doc.kind).toBe("timed-text");
    expect(doc.language).toBe("es");
  });

  it("routes srt", () => {
    const doc = normalize(
      { kind: "srt", content: "1\n00:00:00,000 --> 00:00:02,000\nhello world" },
      "d",
    );
    expect(doc.kind).toBe("timed-text");
    expect(doc.segments).toHaveLength(1);
  });
});
