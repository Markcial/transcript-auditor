import { describe, expect, it } from "vitest";
import { WHISPER_OPTIONS, defaultSpokenLanguage, whisperCallOptions } from "./whisper-options";

describe("whisper call options", () => {
  it("always carries the language, so Spanish is transcribed instead of translated", () => {
    expect(whisperCallOptions("es")).toEqual({ ...WHISPER_OPTIONS, language: "es" });
    expect(whisperCallOptions("en").task).toBe("transcribe");
  });

  it("defaults the picker to the first English or Spanish browser language", () => {
    expect(defaultSpokenLanguage(["es-ES", "en"])).toBe("es");
    expect(defaultSpokenLanguage(["ca-ES", "es"])).toBe("es");
    expect(defaultSpokenLanguage(["en-US", "es"])).toBe("en");
    expect(defaultSpokenLanguage(["ca-ES"])).toBe("en");
    expect(defaultSpokenLanguage(["en-GB"])).toBe("en");
    expect(defaultSpokenLanguage([])).toBe("en");
  });
});
