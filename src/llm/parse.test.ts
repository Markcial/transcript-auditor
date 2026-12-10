import { describe, expect, it } from "vitest";
import { parseModelAnswer } from "./parse";

describe("parseModelAnswer", () => {
  it("parses a plain JSON answer", () => {
    expect(parseModelAnswer('{"ids":["S-001"],"answer":"hello"}')).toEqual({
      ids: ["S-001"],
      answer: "hello",
    });
  });

  it("parses a not-stated answer", () => {
    expect(parseModelAnswer('{"ids":[],"answer":null}')).toEqual({ ids: [], answer: null });
  });

  it("tolerates a ```json fenced block with surrounding prose", () => {
    const raw = 'Sure:\n```json\n{"ids":["S-002"],"answer":"x"}\n```\nthanks';
    expect(parseModelAnswer(raw)).toEqual({ ids: ["S-002"], answer: "x" });
  });

  it("extracts the first JSON object from loose text", () => {
    expect(parseModelAnswer('noise {"ids":["S-003"],"answer":"y"} trailing')).toEqual({
      ids: ["S-003"],
      answer: "y",
    });
  });

  it("returns null on non-JSON garbage", () => {
    expect(parseModelAnswer("no json at all")).toBeNull();
  });

  it("returns null when shape is wrong (ids not array of strings)", () => {
    expect(parseModelAnswer('{"ids":"S-001","answer":"x"}')).toBeNull();
    expect(parseModelAnswer('{"ids":[1,2],"answer":"x"}')).toBeNull();
  });

  it("returns null when answer is neither string nor null", () => {
    expect(parseModelAnswer('{"ids":[],"answer":5}')).toBeNull();
  });

  it("keeps ids present with null answer (verifier catches the iff rule)", () => {
    expect(parseModelAnswer('{"ids":["S-001"],"answer":null}')).toEqual({
      ids: ["S-001"],
      answer: null,
    });
  });
});
