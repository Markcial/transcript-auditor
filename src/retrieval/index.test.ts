import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import type { ContentDoc, Segment } from "../domain/types";
import { createRetriever } from "./index";

function seg(n: number, text: string): Segment {
  return {
    id: `S-00${n}`,
    locator: { kind: "offset", startChar: 0, endChar: text.length },
    speaker: null,
    text,
    source: "user-text",
  };
}
const doc: ContentDoc = {
  id: "d1",
  kind: "text",
  language: "en",
  normalizationVersion: "1",
  segments: [
    seg(1, "apples are red fruit"),
    seg(2, "the rocket launched in 1969"),
    seg(3, "bananas are yellow"),
  ],
};

// Fake embedder: 2-d vectors; "rocket"/"moon" -> [1,0], everything else -> [0,1].
const embed = async (texts: string[]) =>
  texts.map((t) => (/rocket|moon/.test(t) ? [1, 0] : [0, 1]));

describe("hybrid retriever", () => {
  it("fuses bm25 + dense and returns Retrieved[] with both ranks", async () => {
    const r = createRetriever(embed);
    const handle = await r.build(doc);
    const hits = await r.topK(handle, "moon rocket", 8);
    expect(hits[0]!.segmentId).toBe("S-002");
    expect(hits[0]!.bm25Rank).toBe(0);
    expect(hits[0]!.denseRank).toBe(0);
    expect(hits.length).toBe(3);
  });
  it("restores a persisted index with a fresh retriever instance", async () => {
    const handle = await createRetriever(embed).build(doc);
    const hits = await createRetriever(embed).topK(handle, "moon", 8);
    expect(hits[0]!.segmentId).toBe("S-002");
  });
  it("throws a clear error for an unknown handle", async () => {
    await expect(createRetriever(embed).topK("missing", "x", 8)).rejects.toThrow(/index/i);
  });
});
