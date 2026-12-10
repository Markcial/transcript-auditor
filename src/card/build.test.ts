import { describe, expect, it } from "vitest";
import { buildCard } from "./build";
import type { ContentDoc, Segment } from "../domain/types";

function seg(id: string, text: string, speaker: string | null = null): Segment {
  return { id, locator: { kind: "offset", startChar: 0, endChar: text.length }, speaker, text, source: "user-text" };
}

const DOC: ContentDoc = {
  id: "d",
  kind: "text",
  language: "en",
  normalizationVersion: "1",
  segments: [
    seg("S-001", "We met Bob in Paris in 1999.", "Alice"),
    seg("S-002", "What time is the meeting?", "Alice"),
    seg("S-003", "The budget is 3.5 million dollars, up 20%.", "Bob"),
    seg("S-004", "I saw Paris again.", "Alice"),
  ],
};

describe("buildCard", () => {
  it("lists distinct speakers in order, never guessing", () => {
    expect(buildCard(DOC).speakers).toEqual(["Alice", "Bob"]);
  });

  it("finds questions ending in '?'", () => {
    const q = buildCard(DOC).questions;
    expect(q).toEqual([{ segmentId: "S-002", text: "What time is the meeting?" }]);
  });

  it("detects a question that starts with an interrogative but has no '?'", () => {
    const doc = { ...DOC, segments: [seg("S-001", "Cuándo empezamos la reunión")] };
    expect(buildCard(doc).questions).toEqual([
      { segmentId: "S-001", text: "Cuándo empezamos la reunión" },
    ]);
  });

  it("extracts proper-noun names grouped by segment", () => {
    const names = buildCard(DOC).names;
    const paris = names.find((n) => n.value === "Paris")!;
    expect(paris.segmentIds).toEqual(["S-001", "S-004"]);
    const bob = names.find((n) => n.value === "Bob")!;
    expect(bob.segmentIds).toEqual(["S-001"]);
  });

  it("extracts dates (years)", () => {
    const dates = buildCard(DOC).dates;
    expect(dates.find((d) => d.value === "1999")?.segmentIds).toEqual(["S-001"]);
  });

  it("extracts figures with units", () => {
    const figures = buildCard(DOC).figures.map((f) => f.value);
    expect(figures).toContain("3.5 million");
    expect(figures).toContain("20%");
  });
});
