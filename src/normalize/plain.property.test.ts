import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { normalizePlain } from "./plain";

describe("normalizePlain properties", () => {
  it("every segment's offsets slice back to its exact text, with contiguous stable ids", () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const doc = normalizePlain(input, "d");
        doc.segments.forEach((s, i) => {
          expect(s.id).toBe(`S-${String(i + 1).padStart(3, "0")}`);
          expect(s.locator.kind).toBe("offset");
          if (s.locator.kind === "offset") {
            expect(input.slice(s.locator.startChar, s.locator.endChar)).toBe(s.text);
          }
        });
      }),
    );
  });
});
