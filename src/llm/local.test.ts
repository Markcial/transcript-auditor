import { describe, expect, it } from "vitest";
import { createLocalProvider } from "./local";

const candidates = [{ id: "S-001", speaker: null, text: "Launch in 1969." }];

describe("local provider", () => {
  it("is local and parses one generation into {raw, parsed}", async () => {
    const calls: string[] = [];
    const p = createLocalProvider(async (_s, user) => {
      calls.push(user);
      return '{"ids":["S-001"],"answer":"1969"}';
    });
    expect(p.locality).toBe("local");
    const r = await p.answer({ question: "When?", candidates });
    expect(r.parsed).toEqual({ ids: ["S-001"], answer: "1969" });
    expect(r.raw).toContain("S-001");
    expect(calls).toHaveLength(1); // exactly one generation per call
  });
  it("returns parsed null on malformed output without retrying", async () => {
    let n = 0;
    const p = createLocalProvider(async () => {
      n++;
      return "sorry I cannot";
    });
    const r = await p.answer({ question: "When?", candidates });
    expect(r.parsed).toBeNull();
    expect(n).toBe(1);
  });
  it("uses Spanish prompt for a Spanish question", async () => {
    let system = "";
    const p = createLocalProvider(async (s) => {
      system = s;
      return "{}";
    });
    await p.answer({ question: "¿Cuándo fue el lanzamiento de la misión?", candidates });
    expect(system).toMatch(/español/i);
  });
});
