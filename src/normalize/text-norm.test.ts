import { describe, expect, it } from "vitest";
import { foldText, tokenize, extractNumbers, extractProperNouns } from "./text-norm";

describe("foldText", () => {
  it("lowercases, strips accents and punctuation, collapses whitespace", () => {
    expect(foldText("¡Hólà,  Múndo!")).toBe("hola mundo");
  });
});

describe("tokenize", () => {
  it("returns folded word tokens", () => {
    expect(tokenize("The Déjà vu, again!")).toEqual(["the", "deja", "vu", "again"]);
  });
  it("returns empty for no words", () => {
    expect(tokenize("   ,.!  ")).toEqual([]);
  });
});

describe("extractNumbers", () => {
  it("pulls digit groups, keeping decimals and years", () => {
    expect(extractNumbers("In 1969 they spent 3.5 million, up 20%.")).toEqual([
      "1969",
      "3.5",
      "20",
    ]);
  });
  it("returns empty when no digits", () => {
    expect(extractNumbers("no numbers here")).toEqual([]);
  });
});

describe("extractProperNouns", () => {
  it("finds capitalized tokens not at sentence start", () => {
    expect(extractProperNouns("We met Alice and Bob in Paris.")).toEqual(["alice", "bob", "paris"]);
  });
  it("ignores the sentence-initial capital", () => {
    expect(extractProperNouns("Dogs are nice.")).toEqual([]);
  });
});
