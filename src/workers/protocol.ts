// postMessage protocol between the main thread and the model worker.

export type WorkerRequest =
  | { id: number; type: "embed"; texts: string[] }
  | { id: number; type: "generate"; system: string; user: string; maxNewTokens: number };

export type WorkerResponse =
  | { id: number; type: "embed"; vectors: number[][] }
  | { id: number; type: "generate"; text: string }
  | { id: 0; type: "progress"; label: string; fraction: number } // unsolicited download progress
  | { id: number; type: "error"; message: string };
