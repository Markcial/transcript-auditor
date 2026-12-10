import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadExample, parseContentDoc } from "./load";

const raw = (): unknown => JSON.parse(readFileSync("public/example/transcript.json", "utf8"));

describe("parseContentDoc", () => {
  it("accepts the bundled example and keeps all segments", () => {
    const doc = parseContentDoc(raw());
    expect(doc.language).toBe("en");
    expect(doc.segments.length).toBeGreaterThan(5);
    expect(doc.segments[0]!.id).toBe("S-001");
  });

  it("strips non-domain marker fields", () => {
    expect(Object.keys(parseContentDoc(raw())).sort()).toEqual(
      ["id", "kind", "language", "normalizationVersion", "segments"].sort(),
    );
  });

  it("offsets index the joined segment texts", () => {
    const doc = parseContentDoc(raw());
    const text = doc.segments.map((s) => s.text).join("\n");
    for (const s of doc.segments) {
      if (s.locator.kind !== "offset") throw new Error("expected offset");
      expect(text.slice(s.locator.startChar, s.locator.endChar)).toBe(s.text);
    }
  });

  it("rejects bad shapes", () => {
    expect(() => parseContentDoc(null)).toThrow();
    expect(() => parseContentDoc({ ...(raw() as object), segments: [] })).toThrow(/segments/);
    expect(() => parseContentDoc({ ...(raw() as object), language: "fr" })).toThrow(/language/);
    const d = raw() as { segments: Record<string, unknown>[] };
    const bad = { ...d, segments: [{ ...d.segments[0], locator: { kind: "x" } }] };
    expect(() => parseContentDoc(bad)).toThrow(/locator/);
    const dup = { ...d, segments: [d.segments[0], d.segments[0]] };
    expect(() => parseContentDoc(dup)).toThrow(/duplicate/);
  });
});

describe("loadExample", () => {
  it("fetches and parses", async () => {
    const f = async () => new Response(JSON.stringify(raw()), { status: 200 });
    expect((await loadExample(f)).id).toBe("example-interview");
  });
  it("throws on HTTP failure", async () => {
    const f = async () => new Response("no", { status: 404 });
    await expect(loadExample(f)).rejects.toThrow(/404/);
  });
});
