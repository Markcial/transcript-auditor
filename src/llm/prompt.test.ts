import { describe, expect, it } from "vitest";
import { buildPrompt } from "./prompt";

const candidates = [
  { id: "S-001", speaker: "Ann", text: "We launched in 1969." },
  { id: "S-002", speaker: null, text: "Nothing else." },
];

describe("buildPrompt", () => {
  it("includes the question and every candidate id/speaker/text", () => {
    const p = buildPrompt("When was the launch?", candidates, "en");
    expect(p.user).toContain("When was the launch?");
    expect(p.user).toContain("S-001");
    expect(p.user).toContain("Ann");
    expect(p.user).toContain("We launched in 1969.");
    expect(p.user).toContain("S-002");
    expect(p.user).toContain("unknown");
  });
  it("demands JSON only with the ids/answer schema", () => {
    const p = buildPrompt("q", candidates, "en");
    expect(p.system).toMatch(/JSON/);
    expect(p.system).toContain('"ids"');
    expect(p.system).toContain('"answer"');
  });
  it("uses Spanish instructions for es", () => {
    const p = buildPrompt("¿Cuándo?", candidates, "es");
    expect(p.system).toMatch(/español/i);
  });
  it("appends the Qwen3 /no_think switch so the model skips reasoning and emits JSON", () => {
    const p = buildPrompt("q", candidates, "en");
    expect(p.user.trimEnd().endsWith("/no_think")).toBe(true);
  });
});
