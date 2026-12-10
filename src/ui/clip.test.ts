import { describe, expect, it, vi } from "vitest";
import { playClip, type MediaLike } from "./clip";

function fakeMedia(): MediaLike & { fire: () => void } {
  let cb: (() => void) | null = null;
  return {
    currentTime: 0,
    play: vi.fn(),
    pause: vi.fn(),
    addEventListener: vi.fn((_t: "timeupdate", f: () => void) => {
      cb = f;
    }),
    removeEventListener: vi.fn(),
    fire: () => cb?.(),
  };
}

describe("playClip", () => {
  it("seeks to start, plays, and registers a timeupdate listener", () => {
    const m = fakeMedia();
    playClip(m, 2, 4);
    expect(m.currentTime).toBe(2);
    expect(m.play).toHaveBeenCalledOnce();
    expect(m.addEventListener).toHaveBeenCalledWith("timeupdate", expect.any(Function));
  });

  it("pauses when playback reaches the clip end, and cleans up the listener", () => {
    const m = fakeMedia();
    playClip(m, 2, 4);
    m.currentTime = 3;
    m.fire();
    expect(m.pause).not.toHaveBeenCalled();
    m.currentTime = 4;
    m.fire();
    expect(m.pause).toHaveBeenCalledOnce();
    expect(m.removeEventListener).toHaveBeenCalledWith("timeupdate", expect.any(Function));
  });
});
