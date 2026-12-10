// Main-thread bus for model-download progress. Both worker clients emit into it when a worker
// broadcasts a progress message; the App subscribes while processing to show "Downloading … %".
// First visit downloads the weights; after that transformers.js serves them from the browser
// cache and no progress fires.
export type DownloadHandler = (label: string, fraction: number) => void;

let handler: DownloadHandler | null = null;

export function onDownloadProgress(h: DownloadHandler | null): void {
  handler = h;
}

export function emitDownloadProgress(label: string, fraction: number): void {
  handler?.(label, fraction);
}
