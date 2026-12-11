import { describe, expect, it } from "vitest";
import { DEFAULT_POLICY, verify, type VerifierPolicy } from "./verify";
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

// The original checks are tested in isolation, with the strict (grounding/relevance) checks off.
const OFF: VerifierPolicy = { groundingMin: null, relevanceMinCosine: null };

function run(output: ModelAnswer, questionLanguage: "en" | "es" = "en", policy: VerifierPolicy = OFF) {
  return verify({ output, retrieved: RETRIEVED, doc: DOC, questionLanguage, policy });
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

describe("strict verifier (default policy)", () => {
  const strict = (output: ModelAnswer, q: "en" | "es" = "en", p: VerifierPolicy = DEFAULT_POLICY) =>
    run(output, q, p);

  it("a grounded answer is still answered", () => {
    expect(strict({ ids: ["S-001"], answer: "The Apollo 11 launch was in 1969." }).kind).toBe("answered");
    // Short answers with no content words are left to the other checks.
    expect(strict({ ids: ["S-004"], answer: "3.5" }).kind).toBe("answered");
  });

  it("an answer whose words are not in the cited segment => not_stated unsupported", () => {
    const v = strict({ ids: ["S-003"], answer: "Paella is a rice dish with onions and garlic." });
    expect(v).toEqual({ kind: "not_stated", reason: "unsupported" });
  });

  it("words echoed from the question are not judged", () => {
    const out: ModelAnswer = { ids: ["S-004"], answer: "The budget for the marine biology research project at the coastal station was 3.5 million dollars." };
    const ask = (question: string) =>
      verify({ output: out, retrieved: RETRIEVED, doc: DOC, questionLanguage: "en", question, policy: DEFAULT_POLICY });
    expect(ask("What was the budget for the marine biology research project at the coastal station?").kind).toBe("answered");
    expect(ask("How much money was there?")).toEqual({ kind: "not_stated", reason: "unsupported" });
  });

  it("a refusal written as a sentence => not_stated model_declined", () => {
    for (const answer of [
      "The mission cost is not mentioned in the provided segments.",
      "The segments don't specify the launch date.",
      "El coste no se menciona en los segmentos.",
      "No hay información sobre eso.",
    ]) {
      expect(strict({ ids: ["S-001"], answer }, answer.startsWith("The") ? "en" : "es")).toEqual({
        kind: "not_stated",
        reason: "model_declined",
      });
    }
  });

  it("a grounded answer with an unsupported number stays unverified (fragments shown)", () => {
    const v = strict({ ids: ["S-001"], answer: "The Apollo launch happened in 1972 from Florida." });
    expect(v.kind).toBe("unverified");
  });

  it("grounding is skipped when the question is in another language than the transcript", () => {
    const v = strict({ ids: ["S-002"], answer: "Ella estudió biología marina durante muchos años." }, "es");
    expect(v.kind).toBe("answered");
  });

  it("relevance: below the cosine floor => not_stated unsupported; no cosine => check skipped", () => {
    const withCos = RETRIEVED.map((r, i) => ({ ...r, cosine: i === 0 ? 0.6 : 0.9 }));
    const p: VerifierPolicy = { groundingMin: null, relevanceMinCosine: 0.8 };
    const out: ModelAnswer = { ids: ["S-001"], answer: "The Apollo 11 launch was in 1969." };
    expect(verify({ output: out, retrieved: withCos, doc: DOC, questionLanguage: "en", policy: p })).toEqual({
      kind: "not_stated",
      reason: "unsupported",
    });
    expect(verify({ output: out, retrieved: RETRIEVED, doc: DOC, questionLanguage: "en", policy: p }).kind).toBe(
      "answered",
    );
  });
});
