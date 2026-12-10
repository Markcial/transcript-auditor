// True only when WebGPU can really be used. `"gpu" in navigator` is not enough: Chrome exposes
// navigator.gpu on machines with no usable adapter (headless, blocklisted GPU, some Linux setups),
// and once onnxruntime-web fails to create a WebGPU session, a WASM session created afterwards in
// the same context fails with the same error. Ask for an adapter first and pick WASM when there
// is none, so the WASM fallback actually runs.
export async function webGpuUsable(): Promise<boolean> {
  if (typeof navigator === "undefined" || !("gpu" in navigator)) return false;
  try {
    const gpu = navigator.gpu as { requestAdapter?: () => Promise<unknown> } | undefined;
    return (await gpu?.requestAdapter?.()) != null;
  } catch {
    return false;
  }
}
