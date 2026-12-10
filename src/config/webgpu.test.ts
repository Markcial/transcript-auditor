import { afterEach, describe, expect, it, vi } from "vitest";
import { webGpuUsable } from "./webgpu";

function stubGpu(gpu: unknown): void {
  vi.stubGlobal("navigator", gpu === undefined ? {} : { gpu });
}

describe("webGpuUsable", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is false when the browser has no WebGPU", async () => {
    stubGpu(undefined);
    expect(await webGpuUsable()).toBe(false);
  });

  it("is false when navigator.gpu exists but there is no adapter", async () => {
    stubGpu({ requestAdapter: async () => null });
    expect(await webGpuUsable()).toBe(false);
  });

  it("is false when requesting the adapter throws", async () => {
    stubGpu({
      requestAdapter: async () => {
        throw new Error("blocked");
      },
    });
    expect(await webGpuUsable()).toBe(false);
  });

  it("is true when an adapter is available", async () => {
    stubGpu({ requestAdapter: async () => ({}) });
    expect(await webGpuUsable()).toBe(true);
  });
});
