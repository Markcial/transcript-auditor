import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { reciprocalRankFusion } from "./fuse";

describe("reciprocalRankFusion properties", () => {
  it("returns exactly the union of the two id lists, sorted by score descending", () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1 }), { maxLength: 20 }),
        fc.array(fc.string({ minLength: 1 }), { maxLength: 20 }),
        (a, b) => {
          const ua = [...new Set(a)];
          const ub = [...new Set(b)];
          const fused = reciprocalRankFusion(ua, ub);
          const union = new Set([...ua, ...ub]);
          // No id lost, none duplicated.
          expect(fused).toHaveLength(union.size);
          expect(new Set(fused.map((f) => f.segmentId))).toEqual(union);
          // Non-increasing score.
          for (let i = 1; i < fused.length; i++) {
            expect(fused[i - 1]!.score).toBeGreaterThanOrEqual(fused[i]!.score);
          }
        },
      ),
    );
  });
});
