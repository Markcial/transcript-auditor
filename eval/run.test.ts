import { describe, expect, it } from "vitest";
import { formatReport, loadEvalSets, mockProvider, runSet, type EvalSet } from "./run";

describe("eval data", () => {
  const sets = loadEvalSets("eval/data");

  it("has EN (24) and ES (12) question sets, about 30% unanswerable", () => {
    const en = sets.find((s) => s.doc.language === "en");
    const es = sets.find((s) => s.doc.language === "es");
    expect(en?.questions).toHaveLength(24);
    expect(es?.questions).toHaveLength(12);
    for (const s of sets) {
      const un = s.questions.filter((q) => !q.answerable).length / s.questions.length;
      expect(un).toBeGreaterThanOrEqual(0.25);
      expect(un).toBeLessThanOrEqual(0.35);
    }
  });

  it("every gold ID exists in its transcript; answerable iff gold non-empty", () => {
    for (const s of sets) {
      const ids = new Set(s.doc.segments.map((x) => x.id));
      for (const q of s.questions) {
        expect(q.answerable).toBe(q.goldIds.length > 0);
        for (const g of q.goldIds) expect(ids.has(g)).toBe(true);
      }
    }
  });
});

describe("NASA held-out set", () => {
  const [nasa] = loadEvalSets("eval/data", ["nasa"]);

  it("loads the bundled Whisper transcript and has valid gold IDs", () => {
    expect(nasa?.doc.segments.length).toBeGreaterThan(300);
    expect(nasa?.questions).toHaveLength(23);
    const ids = new Set(nasa!.doc.segments.map((x) => x.id));
    for (const q of nasa!.questions) {
      expect(q.answerable).toBe(q.goldIds.length > 0);
      for (const g of q.goldIds) expect(ids.has(g)).toBe(true);
    }
  });

  it("the mock run reports strict and lenient abstention separately", async () => {
    const { report, traces } = await runSet(nasa!, mockProvider());
    expect(traces).toHaveLength(23);
    const u = report.outcomes.unanswerable;
    expect(u.notStated + u.unverified + u.answered).toBe(11);
    const md = formatReport([{ name: nasa!.name, report }], "mock");
    expect(md).toContain("Not-stated recall (strict");
  });
});

describe("runSet with the mock provider (no model weights)", () => {
  const sets: EvalSet[] = loadEvalSets("eval/data");
  const en = sets.find((s) => s.doc.language === "en")!;

  it("produces one item per question with a coherent report", async () => {
    const { items, report } = await runSet(en, mockProvider());
    expect(items).toHaveLength(24);
    expect(report.questions).toBe(24);
    expect(report.unanswerable).toBe(en.questions.filter((q) => !q.answerable).length);
    // The extractive mock cites real stored segments only.
    expect(report.fabricatedOn).toBe(0);
    expect(report.fabricatedOff).toBe(0);
    // Mock must actually find evidence for at least some answerable questions.
    expect(report.segments.recall ?? 0).toBeGreaterThan(0.3);
  });

  it("a fabricating mock LLM is caught by the verifier: OFF fabricates, ON does not", async () => {
    const { report } = await runSet(en, mockProvider({ fabricate: true }));
    expect(report.fabricatedOff).toBeGreaterThan(0);
    expect(report.fabricatedOn).toBe(0);
    expect(report.overclaimOn.rate ?? 0).toBeLessThanOrEqual(report.overclaimOff.rate ?? 1);
  });

  it("formats a table labelled as mock", async () => {
    const r = await runSet(en, mockProvider());
    const md = formatReport([{ name: "EN job interview", report: r.report }], "mock");
    expect(md).toContain("MOCK");
    expect(md).toContain("| Segment precision |");
    expect(md).toContain("EN job interview");
  });
});
