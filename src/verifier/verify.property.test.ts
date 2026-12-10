import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { verify } from "./verify";
import type { ContentDoc, Retrieved, Segment } from "../domain/types";

const id = (i: number) => `S-${String(i + 1).padStart(3, "0")}`;
const seg = (i: number, text: string): Segment => ({
  id: id(i),
  locator: { kind: "offset", startChar: 0, endChar: text.length },
  speaker: null,
  text,
  source: "user-text",
});

describe("verify properties — fabricated citations are impossible", () => {
  it("every shown fragment is a retrieved id whose text is the exact stored segment", () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 8 }),
        fc.option(fc.string(), { nil: null }),
        fc.array(fc.nat({ max: 15 }), { maxLength: 5 }),
        (texts, answer, idxs) => {
          const segments = texts.map((t, i) => seg(i, t));
          const doc: ContentDoc = {
            id: "d",
            kind: "text",
            language: "en",
            normalizationVersion: "1",
            segments,
          };
          const retrieved: Retrieved[] = segments
            .slice(0, Math.min(8, segments.length))
            .map((s, i) => ({ segmentId: s.id, score: 1 - i * 0.1, bm25Rank: i, denseRank: i }));
          // Cited ids: a mix of real indices and out-of-range ones.
          const ids = idxs.map((n) => id(n));
          const v = verify({ output: { ids, answer }, retrieved, doc, questionLanguage: "en" });
          const byId = new Map(segments.map((s) => [s.id, s.text]));
          const retrievedIds = new Set(retrieved.map((r) => r.segmentId));
          if (v.kind === "answered" || v.kind === "unverified") {
            for (const e of v.evidence) {
              expect(retrievedIds.has(e.segmentId)).toBe(true);
              expect(e.text).toBe(byId.get(e.segmentId));
            }
          }
        },
      ),
    );
  });
});
