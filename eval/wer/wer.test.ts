import { describe, expect, it } from "vitest";
import { normalizeWords, numberToWords, wordErrorRate } from "./wer";

describe("numberToWords", () => {
  it("spells Spanish numbers", () => {
    expect(numberToWords(50, "es").join(" ")).toBe("cincuenta");
    expect(numberToWords(1391, "es").join(" ")).toBe("mil trescientos noventa y uno");
    expect(numberToWords(2026, "es").join(" ")).toBe("dos mil veintiséis");
    expect(numberToWords(100, "es").join(" ")).toBe("cien");
    expect(numberToWords(1_500_000, "es").join(" ")).toBe("un millón quinientos mil");
  });
  it("spells English numbers", () => {
    expect(numberToWords(34, "en").join(" ")).toBe("thirty four");
    expect(numberToWords(1391, "en").join(" ")).toBe("one thousand three hundred ninety one");
    expect(numberToWords(0, "en").join(" ")).toBe("zero");
  });
});

describe("normalizeWords", () => {
  it("lowercases, strips punctuation and asides, keeps accents", () => {
    expect(normalizeWords("¿Qué tal? Buenas tardes (Risas).", "es")).toEqual(["qué", "tal", "buenas", "tardes"]);
  });
  it("makes digits and words compare equal, handling separators and percent", () => {
    expect(normalizeWords("asciende a 1.391 y un 5%", "es")).toEqual(
      normalizeWords("asciende a mil trescientos noventa y uno y un cinco por ciento", "es"),
    );
    expect(normalizeWords("1,391 people", "en")).toEqual(["one", "thousand", "three", "hundred", "ninety", "one", "people"]);
  });
  it("collapses acronyms and keeps inner apostrophes", () => {
    expect(normalizeWords("The U.S. — I'm 'here'", "en")).toEqual(["the", "us", "i'm", "here"]);
  });
});

describe("wordErrorRate", () => {
  it("is zero for identical input", () => {
    expect(wordErrorRate(["a", "b"], ["a", "b"]).wer).toBe(0);
  });
  it("splits substitutions, deletions and insertions", () => {
    const r = wordErrorRate(["the", "cat", "sat", "down"], ["the", "bat", "sat", "down", "now"]);
    expect(r).toMatchObject({ substitutions: 1, deletions: 0, insertions: 1, refWords: 4 });
    expect(r.wer).toBe(0.5);
    const d = wordErrorRate(["a", "b", "c"], ["a", "c"]);
    expect(d).toMatchObject({ substitutions: 0, deletions: 1, insertions: 0 });
  });
  it("handles empty sides", () => {
    expect(wordErrorRate([], []).wer).toBe(0);
    expect(wordErrorRate(["a"], []).wer).toBe(1);
  });
});
