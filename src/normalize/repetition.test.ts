import { describe, expect, it } from "vitest";
import { collapseRepeats } from "./repetition";
import { whisperToDoc, type WhisperChunk } from "./whisper";

const ch = (text: string, a: number, b: number): WhisperChunk => ({ text, timestamp: [a, b] });

describe("collapseRepeats", () => {
  it("collapses a two-word loop inside one chunk ('de la' x N)", () => {
    const r = collapseRepeats([ch("Ya no hay Junta Electoral " + "de la ".repeat(454) + "y seguimos.", 544, 547.5)]);
    expect(r.chunks[0]!.text).toBe("Ya no hay Junta Electoral de la y seguimos.");
    expect(r.removedWords).toBe(906);
    expect(r.loops).toEqual([{ atSec: 544, phrase: "de la", copies: 454 }]);
  });

  it("collapses a sentence loop that spans chunks and drops the emptied chunks", () => {
    const chunks = [ch("First of all, I just want to go back to the", 1481, 1482), ch("meeting.", 1482, 1486)];
    for (let t = 1486; t < 1504; t += 2) chunks.push(ch("I'm going to go back to the", t, t + 1), ch("meeting.", t + 1, t + 2));
    chunks.push(ch("any message you'd like to share", 1504, 1505));
    const r = collapseRepeats(chunks);
    const text = r.chunks.map((c) => c.text).join(" ");
    expect(text.match(/I'm going to go back to the meeting\./g)).toHaveLength(1);
    expect(text).toContain("any message you'd like to share");
    expect(r.chunks.length).toBeLessThan(chunks.length);
  });

  it("keeps ordinary speech, short emphasis and a phrase said twice", () => {
    const chunks = [ch("No, no, no. We said it twice: launch window, launch window.", 0, 5), ch("Very very good.", 5, 7)];
    expect(collapseRepeats(chunks)).toEqual({ chunks, removedWords: 0, loops: [] });
  });

  it("whisperToDoc applies it, so loop text never becomes evidence", () => {
    const doc = whisperToDoc([ch("hola " + "de la ".repeat(50), 0, 3), ch("de la de la de la de la", 3, 4)], "d", "audio");
    expect(doc.segments.map((s) => s.text)).toEqual(["hola de la"]);
  });
});
