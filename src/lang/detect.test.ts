import { describe, expect, it } from "vitest";
import { detectLanguage } from "./detect";

describe("detectLanguage", () => {
  it("detects english from stopwords", () => {
    expect(detectLanguage("the quick brown fox is here and that was the one")).toBe("en");
  });

  it("detects spanish from stopwords", () => {
    expect(detectLanguage("el perro y la casa de los que están en una mesa")).toBe("es");
  });

  it("returns unknown for neither language", () => {
    expect(detectLanguage("asdf qwer zxcv 123 foo bar")).toBe("unknown");
  });

  it("returns unknown for empty input", () => {
    expect(detectLanguage("")).toBe("unknown");
  });

  it("is case-insensitive", () => {
    expect(detectLanguage("THE QUICK BROWN FOX IS HERE AND THAT")).toBe("en");
  });
});
