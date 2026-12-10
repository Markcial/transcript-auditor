import { describe, expect, it } from "vitest";
import { cosine, rankByCosine } from "./dense";

describe("dense ranking", () => {
  it("cosine of identical vectors is 1, orthogonal is 0, zero vector is 0", () => {
    expect(cosine([1, 2], [1, 2])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosine([0, 0], [1, 1])).toBe(0);
  });
  it("ranks segment ids by cosine to the query, best first", () => {
    const ids = ["A", "B", "C"];
    const vecs = [
      [0, 1],
      [1, 0],
      [0.9, 0.1],
    ];
    expect(rankByCosine(ids, vecs, [1, 0])).toEqual(["B", "C", "A"]);
  });
});
