import { describe, expect, it } from "vitest";
import { verify } from "./verify";
import type { ContentDoc, ModelAnswer, Retrieved, Segment } from "../domain/types";

function seg(id: string, text: string): Segment {
  return { id, locator: { kind: "offset", startChar: 0, endChar: text.length }, speaker: null, text, source: "user-text" };
}

const SEGMENTS: Segment[] = [
  seg("S-001", "The Apollo 11 launch happened in 1969 from Florida."),
  seg("S-002", "She studied marine biology for many years."),
  seg("S-003", "The weather that morning was clear and calm."),
  seg("S-004", "Budget was about 3.5 million dollars."),
  seg("S-005", "Filler five."),
  seg("S-006", "Filler six."),
  seg("S-007", "Filler seven."),
  seg("S-008", "Filler eight."),
  seg("S-009", "Out of top-8 segment about Berlin."),
];

const DOC: ContentDoc = {
  id: "d",
  kind: "text",
  language: "en",
  normalizationVersion: "1",
  segments: SEGMENTS,
};

// top-8 retrieved = S-001..S-008 (S-009 is NOT retrieved)
const RETRIEVED: Retrieved[] = SEGMENTS.slice(0, 8).map((s, i) => ({
  segmentId: s.id,
  score: 1 - i * 0.1,
  bm25Rank: i,
  denseRank: i,
}));

function run(output: ModelAnswer, questionLanguage: "en" | "es" = "en") {
  return verify({ output, retrieved: RETRIEVED, doc: DOC, questionLanguage });
}

describe("verifier", () => {
  it("answered: valid id, supported numbers/names, matching language", () => {
    const v = run({ ids: ["S-001"], answer: "The Apollo launch was in 1969." });
    expect(v.kind).toBe("answered");
    if (v.kind === "answered") {
      expect(v.evidence).toHaveLength(1);
      expect(v.evidence[0]!.segmentId).toBe("S-001");
      expect(v.evidence[0]!.text).toBe(SEGMENTS[0]!.text);
    }
  });

  it("empty ids + null answer => not_stated (model abstention)", () => {
    const v = run({ ids: [], answer: null });
    expect(v).toEqual({ kind: "not_stated", reason: "model" });
  });

  it("drops an id outside top-8 but keeps valid ones => unverified", () => {
    const v = run({ ids: ["S-001", "S-009"], answer: "Apollo launched in 1969." });
    expect(v.kind).toBe("unverified");
    if (v.kind === "unverified") {
      expect(v.evidence.map((e) => e.segmentId)).toEqual(["S-001"]);
      expect(v.failedChecks).toContain("ids_in_top8");
    }
  });

  it("more than 3 ids fails max_3_ids", () => {
    const v = run({ ids: ["S-001", "S-002", "S-003", "S-004"], answer: "Many things were said." });
    expect(v.kind).toBe("unverified");
    if (v.kind === "unverified") expect(v.failedChecks).toContain("max_3_ids");
  });

  it("answer present but ids empty => not_stated empty_ids", () => {
    const v = run({ ids: [], answer: "Something was said." });
    expect(v).toEqual({ kind: "not_stated", reason: "empty_ids" });
  });

  it("number in answer not supported by cited segment => unverified (caught overclaim)", () => {
    const v = run({ ids: ["S-001"], answer: "The launch was in 1972." });
    expect(v.kind).toBe("unverified");
    if (v.kind === "unverified") {
      expect(v.failedChecks).toContain("numbers_dates_names_supported");
      expect(v.evidence.map((e) => e.segmentId)).toEqual(["S-001"]);
    }
  });

  it("proper noun in answer not supported => unverified", () => {
    const v = run({ ids: ["S-001"], answer: "The launch happened in Berlin." });
    expect(v.kind).toBe("unverified");
    if (v.kind === "unverified") expect(v.failedChecks).toContain("numbers_dates_names_supported");
  });

  it("answer language mismatches question language => unverified", () => {
    const v = run({ ids: ["S-001"], answer: "El lanzamiento fue en 1969." }, "en");
    expect(v.kind).toBe("unverified");
    if (v.kind === "unverified") expect(v.failedChecks).toContain("answer_language_matches");
  });

  it("no valid fragment remains => not_stated no_valid_evidence", () => {
    const v = run({ ids: ["S-009"], answer: "Something about Berlin." });
    expect(v).toEqual({ kind: "not_stated", reason: "no_valid_evidence" });
  });
});
