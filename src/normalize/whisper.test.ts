import { describe, expect, it } from "vitest";
import { whisperToDoc, type WhisperChunk } from "./whisper";

const CHUNKS: WhisperChunk[] = [
  { text: " Hello there.", timestamp: [0, 2] },
  { text: " How are you?", timestamp: [2, 3.5] },
  { text: " I am fine.", timestamp: [3.5, 6] },
];

describe("whisperToDoc", () => {
  it("builds one timed segment per chunk, trimmed, with time locators", () => {
    const doc = whisperToDoc(CHUNKS, "d", "video");
    expect(doc.kind).toBe("video");
    expect(doc.segments).toHaveLength(3);
    expect(doc.segments.map((s) => s.id)).toEqual(["S-001", "S-002", "S-003"]);
    expect(doc.segments[0]!.text).toBe("Hello there.");
    expect(doc.segments[0]!.speaker).toBeNull();
    expect(doc.segments[0]!.source).toBe("whisper");
    expect(doc.segments[0]!.locator).toEqual({ kind: "time", startSec: 0, endSec: 2 });
  });

  it("sets durationSec from the last chunk end", () => {
    expect(whisperToDoc(CHUNKS, "d", "audio").durationSec).toBe(6);
    expect(whisperToDoc(CHUNKS, "d", "audio").kind).toBe("audio");
  });

  it("drops empty-text and null-timestamp chunks", () => {
    const chunks: WhisperChunk[] = [
      { text: "  ", timestamp: [0, 1] },
      { text: "Real.", timestamp: [1, 2] },
      { text: "Dangling.", timestamp: [2, null] },
    ];
    const doc = whisperToDoc(chunks, "d", "audio");
    expect(doc.segments.map((s) => s.text)).toEqual(["Real."]);
  });

  it("is stable for the same input", () => {
    expect(whisperToDoc(CHUNKS, "d", "video")).toEqual(whisperToDoc(CHUNKS, "d", "video"));
  });

  it("produces an empty doc with duration 0 for no usable chunks", () => {
    const doc = whisperToDoc([{ text: "", timestamp: [0, 1] }], "d", "audio");
    expect(doc.segments).toHaveLength(0);
    expect(doc.durationSec).toBe(0);
  });
});
