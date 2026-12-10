import { embedViaWorker } from "../workers/client";
import { createRetriever, type Retriever } from "./index";

// Production retriever: embeddings computed in the model worker (browser only).
// Kept out of retrieval/index.ts so the pure retrieval core stays worker-free and portable.
export function createWorkerRetriever(): Retriever {
  return createRetriever(embedViaWorker);
}
