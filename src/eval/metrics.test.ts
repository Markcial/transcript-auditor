import { describe, expect, it } from "vitest";
import {
  abstentionScores,
  computeReport,
  fabricatedCitations,
  notStatedRecall,
  outcomeCounts,
  overclaimRate,
  segmentScores,
  shownFromModel,
  shownFromVerdict,
  type EvalItem,
  type Shown,
} from "./metrics";
import type { ContentDoc, Verdict } from "../domain/types";

const abstain: Shown = { asserted: false, cited: [] };
const ans = (...ids: string[]): Shown => ({ asserted: true, cited: ids.map((segmentId) => ({ segmentId })) });
const item = (id: string, goldIds: string[], on: Shown, off: Shown = on): EvalItem => ({
  id,
  answerable: goldIds.length > 0,
  goldIds,
  on,
  off,
});

describe("segmentScores", () => {
  it("micro precision/recall over answerable questions", () => {
    const items = [
      item("a", ["S-1"], ans("S-1")), // 1 hit / 1 cited / 1 gold
      item("b", ["S-2", "S-3"], ans("S-2", "S-9")), // 1 hit / 2 cited / 2 gold
      item("c", ["S-4"], abstain), // 0 cited / 1 gold
      item("d", [], ans("S-5")), // unanswerable: ignored here
    ];
    const s = segmentScores(items, "on");
    expect(s.precision).toBeCloseTo(2 / 3);
    expect(s.recall).toBeCloseTo(2 / 4);
  });
  it("returns null when undefined", () => {
    expect(segmentScores([item("c", ["S-4"], abstain)], "on").precision).toBeNull();
    expect(segmentScores([], "on").recall).toBeNull();
  });
});

describe("abstentionScores", () => {
  it("precision and recall of 'not stated' on unanswerable", () => {
    const items = [
      item("u1", [], abstain),
      item("u2", [], ans("S-1")), // missed
      item("a1", ["S-1"], abstain), // wrongly abstained
      item("a2", ["S-1"], ans("S-1")),
    ];
    const s = abstentionScores(items, "on");
    expect(s.precision).toBeCloseTo(1 / 2);
    expect(s.recall).toBeCloseTo(1 / 2);
  });
  it("null precision with no abstentions", () => {
    expect(abstentionScores([item("u", [], ans("S-1"))], "on").precision).toBeNull();
  });
});

describe("overclaimRate", () => {
  it("counts asserted answers on unanswerable, wrong evidence, or hand-marked unsupported", () => {
    const items = [
      item("ok", ["S-1"], ans("S-1")),
      item("wrongEv", ["S-1"], ans("S-2")),
      item("noCite", ["S-1"], ans()),
      item("unans", [], ans("S-3")),
      { ...item("unsupported", ["S-1"], ans("S-1")), on: { ...ans("S-1"), answerSupported: false } },
      item("abst", [], abstain), // not an answer: excluded from denominator
    ];
    const r = overclaimRate(items, "on");
    expect(r.answers).toBe(5);
    expect(r.overclaims).toBe(4);
    expect(r.rate).toBeCloseTo(4 / 5);
  });
  it("OFF vs ON differ via the report", () => {
    const items = [item("x", ["S-1"], abstain, ans("S-7"))];
    const doc: ContentDoc = { id: "d", kind: "text", language: "en", normalizationVersion: "1", segments: [] };
    const rep = computeReport(items, doc);
    expect(rep.overclaimOff.rate).toBe(1);
    expect(rep.overclaimOn.rate).toBeNull();
    expect(rep.fabricatedOff).toBe(1); // S-7 does not exist
    expect(rep.fabricatedOn).toBe(0);
  });
});

describe("fabricatedCitations", () => {
  const doc: ContentDoc = {
    id: "d",
    kind: "text",
    language: "en",
    normalizationVersion: "1",
    segments: [{ id: "S-1", locator: { kind: "offset", startChar: 0, endChar: 5 }, speaker: null, text: "Hello", source: "user-text" }],
  };
  it("flags unknown ids and text that is not the exact stored segment", () => {
    const shown: Shown[] = [
      { asserted: true, cited: [{ segmentId: "S-1", text: "Hello" }, { segmentId: "S-9" }, { segmentId: "S-1", text: "Hello!" }] },
    ];
    expect(fabricatedCitations(shown, doc)).toBe(2);
  });
});

describe("adapters", () => {
  it("shownFromModel treats null / null answer as abstain", () => {
    expect(shownFromModel(null).asserted).toBe(false);
    expect(shownFromModel({ ids: [], answer: null }).asserted).toBe(false);
    expect(shownFromModel({ ids: ["S-1"], answer: "x" })).toEqual({ ...ans("S-1"), kind: "answered" });
  });
  it("shownFromVerdict: answered asserts with evidence text; others do not", () => {
    const answered: Verdict = {
      kind: "answered",
      answer: "x",
      evidence: [{ segmentId: "S-1", locator: { kind: "offset", startChar: 0, endChar: 1 }, text: "T", speaker: null }],
    };
    expect(shownFromVerdict(answered)).toEqual({
      asserted: true,
      cited: [{ segmentId: "S-1", text: "T" }],
      kind: "answered",
    });
    expect(shownFromVerdict({ kind: "not_stated", reason: "model" }).asserted).toBe(false);
    const unv = shownFromVerdict({ kind: "unverified", evidence: [], failedChecks: ["max_3_ids"] });
    expect(unv.asserted).toBe(false);
    expect(unv.kind).toBe("unverified");
  });
});

describe("strict abstention and outcomes", () => {
  const notStated: Shown = { asserted: false, cited: [], kind: "not_stated" };
  const unverified: Shown = { asserted: false, cited: [], kind: "unverified" };
  const item = (answerable: boolean, on: Shown, goldIds: string[] = answerable ? ["S-1"] : []): EvalItem => ({
    id: "q",
    answerable,
    goldIds,
    off: on,
    on,
  });

  it("notStatedRecall does not count unverified as an abstention", () => {
    const items = [item(false, notStated), item(false, unverified), item(false, ans("S-2")), item(true, notStated)];
    expect(notStatedRecall(items)).toBeCloseTo(1 / 3);
    // The lenient metric still counts both.
    expect(abstentionScores(items, "on").recall).toBeCloseTo(2 / 3);
    expect(notStatedRecall([item(true, notStated)])).toBeNull();
  });

  it("outcomeCounts splits answerable and unanswerable questions by verdict", () => {
    const items = [
      item(true, { ...ans("S-1"), kind: "answered" }),
      item(true, { ...ans("S-7"), kind: "answered" }),
      item(true, unverified),
      item(true, notStated),
      item(false, notStated),
      item(false, unverified),
      item(false, { ...ans("S-3"), kind: "answered" }),
    ];
    expect(outcomeCounts(items)).toEqual({
      answerable: { correct: 1, wrongEvidence: 1, unverified: 1, notStated: 1 },
      unanswerable: { notStated: 1, unverified: 1, answered: 1 },
    });
  });
});
