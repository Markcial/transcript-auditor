import { describe, expect, it } from "vitest";
import { detectMediaKind, gateMedia } from "./media-gate";
import { MEDIA_DURATION_CAP_SEC } from "../config/limits";

describe("detectMediaKind", () => {
  it("detects video by extension and mime", () => {
    expect(detectMediaKind("talk.mp4", "")).toBe("video");
    expect(detectMediaKind("clip", "video/webm")).toBe("video");
  });
  it("detects audio by extension and mime", () => {
    expect(detectMediaKind("voice.mp3", "")).toBe("audio");
    expect(detectMediaKind("x", "audio/wav")).toBe("audio");
  });
  it("returns null for non-media", () => {
    expect(detectMediaKind("notes.txt", "text/plain")).toBeNull();
    expect(detectMediaKind("subs.vtt", "")).toBeNull();
  });
});

describe("gateMedia", () => {
  it("accepts media within the duration cap", () => {
    expect(gateMedia(600)).toEqual({ ok: true });
  });
  it("rejects media over the 30-minute cap, stating it", () => {
    const r = gateMedia(MEDIA_DURATION_CAP_SEC + 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("30");
  });
  it("rejects a file with no decodable audio (zero / NaN duration)", () => {
    expect(gateMedia(0).ok).toBe(false);
    expect(gateMedia(Number.NaN).ok).toBe(false);
  });
});
