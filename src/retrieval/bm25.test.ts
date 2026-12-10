import { describe, expect, it } from "vitest";
import { buildBm25, rankBm25 } from "./bm25";

const SEGS = [
  { id: "S-001", text: "The rocket launched from the pad at dawn." },
  { id: "S-002", text: "She studied marine biology for many years." },
  { id: "S-003", text: "The launch was delayed by bad weather." },
];

describe("bm25", () => {
  it("ranks the segment matching the query first", () => {
    const idx = buildBm25(SEGS);
    const ranked = rankBm25(idx, "rocket dawn pad");
    expect(ranked[0].segmentId).toBe("S-001");
    expect(ranked[0].score).toBeGreaterThan(0);
  });

  it("gives non-matching segments zero score", () => {
    const idx = buildBm25(SEGS);
    const ranked = rankBm25(idx, "biology");
    const marine = ranked.find((r) => r.segmentId === "S-002")!;
    const rocket = ranked.find((r) => r.segmentId === "S-001")!;
    expect(marine.score).toBeGreaterThan(0);
    expect(rocket.score).toBe(0);
  });

  it("returns a result entry for every segment", () => {
    const idx = buildBm25(SEGS);
    expect(rankBm25(idx, "launch")).toHaveLength(3);
  });

  it("ranks results in descending score order", () => {
    const idx = buildBm25(SEGS);
    const ranked = rankBm25(idx, "launch weather");
    for (let i = 1; i < ranked.length; i++) {
      expect(ranked[i - 1]!.score).toBeGreaterThanOrEqual(ranked[i]!.score);
    }
  });
});
