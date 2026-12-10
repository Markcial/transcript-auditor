import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MEDIA_EXAMPLES, loadMediaExample } from "./catalog";
import { parseContentDoc } from "./load";

const fromPublic = (u: string) => async () =>
  new Response(readFileSync("public/" + u, "utf8"), { status: 200 });

describe("media examples", () => {
  it("ships a valid preprocessed Whisper transcript for every example", () => {
    for (const ex of MEDIA_EXAMPLES) {
      const path = "public/" + ex.transcriptUrl;
      expect(existsSync(path), path).toBe(true);
      const doc = parseContentDoc(JSON.parse(readFileSync(path, "utf8")));
      expect(doc.kind).toBe(ex.kind);
      expect(doc.segments.length).toBeGreaterThan(20);
      expect(doc.segments.every((s) => s.source === "whisper" && s.speaker === null)).toBe(true);
    }
  });

  it("streams media from the source over https and never from the bundle", () => {
    for (const ex of MEDIA_EXAMPLES) {
      expect(ex.mediaUrl.startsWith("https://")).toBe(true);
      expect(ex.credit.href.startsWith("https://")).toBe(true);
    }
  });

  it("uses the exact credit lines required by the sources", () => {
    const credits = MEDIA_EXAMPLES.map((e) => e.credit.text);
    expect(credits).toContain("Credit: NASA");
    expect(credits).toContain("© European Union, 2026 – Source: European Parliament");
  });

  it("loads an example as doc + remote media + credit", async () => {
    const ex = MEDIA_EXAMPLES[0]!;
    const { doc, media } = await loadMediaExample(ex.id, fromPublic(ex.transcriptUrl));
    expect(doc.kind).toBe(ex.kind);
    expect(media).toEqual({ src: ex.mediaUrl, kind: ex.kind, credit: ex.credit });
  });

  it("rejects unknown ids and HTTP errors", async () => {
    await expect(loadMediaExample("nope")).rejects.toThrow(/Unknown example/);
    const ex = MEDIA_EXAMPLES[1]!;
    await expect(loadMediaExample(ex.id, async () => new Response("", { status: 404 }))).rejects.toThrow(/HTTP 404/);
  });
});
