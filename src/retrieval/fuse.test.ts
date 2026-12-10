import { describe, expect, it } from "vitest";
import { reciprocalRankFusion } from "./fuse";

describe("reciprocalRankFusion", () => {
  it("rewards segments ranked high in both lists", () => {
    const bm25 = ["A", "B", "C"]; // ranks 0,1,2
    const dense = ["C", "A", "D"]; // ranks 0,1,2
    const fused = reciprocalRankFusion(bm25, dense);
    // A: 1/(60+0) + 1/(60+1); C: 1/(60+2) + 1/(60+0) -> A highest.
    expect(fused[0]!.segmentId).toBe("A");
  });

  it("includes segments present in only one list", () => {
    const fused = reciprocalRankFusion(["A"], ["B"]);
    expect(fused.map((f) => f.segmentId).sort()).toEqual(["A", "B"]);
  });

  it("reports bm25Rank and denseRank (-1 when absent)", () => {
    const fused = reciprocalRankFusion(["A"], ["B", "A"]);
    const a = fused.find((f) => f.segmentId === "A")!;
    expect(a.bm25Rank).toBe(0);
    expect(a.denseRank).toBe(1);
    const b = fused.find((f) => f.segmentId === "B")!;
    expect(b.bm25Rank).toBe(-1);
    expect(b.denseRank).toBe(0);
  });

  it("is sorted by descending fused score", () => {
    const fused = reciprocalRankFusion(["A", "B", "C"], ["A", "B", "C"]);
    for (let i = 1; i < fused.length; i++) {
      expect(fused[i - 1]!.score).toBeGreaterThanOrEqual(fused[i]!.score);
    }
  });
});
