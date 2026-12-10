import { describe, expect, it, vi } from "vitest";
import { ask } from "./ask";
import { ABSTENTION_THRESHOLD } from "../config/retrieval";
import type { ContentDoc, ModelAnswer, Retrieved, Segment } from "../domain/types";

function seg(id: string, text: string): Segment {
  return { id, locator: { kind: "offset", startChar: 0, endChar: text.length }, speaker: null, text, source: "user-text" };
}

const DOC: ContentDoc = {
  id: "d",
  kind: "text",
  language: "en",
  normalizationVersion: "1",
  segments: [seg("S-001", "The Apollo 11 launch happened in 1969."), seg("S-002", "Filler.")],
};

const retrievedHigh: Retrieved[] = [
  { segmentId: "S-001", score: 0.9, bm25Rank: 0, denseRank: 0 },
  { segmentId: "S-002", score: 0.1, bm25Rank: 1, denseRank: 1 },
];
const retrievedLow: Retrieved[] = [
  { segmentId: "S-001", score: ABSTENTION_THRESHOLD - 0.001, bm25Rank: 0, denseRank: 0 },
];

function llmReturning(...answers: (ModelAnswer | null)[]) {
  const calls = answers.map((parsed) => ({ raw: JSON.stringify(parsed), parsed }));
  const fn = vi.fn();
  calls.forEach((c) => fn.mockResolvedValueOnce(c));
  return { answer: fn };
}

describe("ask", () => {
  it("abstains below threshold without calling the LLM", async () => {
    const llm = llmReturning();
    const v = await ask("when was the launch", DOC, async () => retrievedLow, llm);
    expect(v).toEqual({ kind: "not_stated", reason: "below_threshold" });
    expect(llm.answer).not.toHaveBeenCalled();
  });

  it("returns the verifier verdict on a good answer", async () => {
    const llm = llmReturning({ ids: ["S-001"], answer: "The launch was in 1969." });
    const v = await ask("when was the launch", DOC, async () => retrievedHigh, llm);
    expect(v.kind).toBe("answered");
  });

  it("retries once on malformed, then uses the retry result", async () => {
    const llm = llmReturning(null, { ids: ["S-001"], answer: "The launch was in 1969." });
    const v = await ask("when", DOC, async () => retrievedHigh, llm);
    expect(v.kind).toBe("answered");
    expect(llm.answer).toHaveBeenCalledTimes(2);
  });

  it("malformed twice => not_stated malformed_twice", async () => {
    const llm = llmReturning(null, null);
    const v = await ask("when", DOC, async () => retrievedHigh, llm);
    expect(v).toEqual({ kind: "not_stated", reason: "malformed_twice" });
    expect(llm.answer).toHaveBeenCalledTimes(2);
  });

  it("passes only the retrieved segments as candidates to the LLM", async () => {
    const llm = llmReturning({ ids: [], answer: null });
    await ask("q", DOC, async () => retrievedHigh, llm);
    const req = llm.answer.mock.calls[0][0];
    expect(req.candidates.map((c: { id: string }) => c.id)).toEqual(["S-001", "S-002"]);
  });
});
