import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import App, { type Providers } from "./App.tsx";
import type { ContentDoc } from "./domain/types";
import { MEDIA_EXAMPLES, loadMediaExample } from "./example/catalog";
import { loadExample } from "./example/load";
import { createLocalProvider } from "./llm/local";
import { transcribeMedia } from "./media/transcriber";
import { createWorkerRetriever } from "./retrieval/worker-retriever";

// Real local model layer: granite embeddings + Qwen3-0.6B, both in the model worker.
// Weights download from Hugging Face on first use; nothing else leaves the device.
async function prepare(doc: ContentDoc): Promise<Providers> {
  const retriever = createWorkerRetriever();
  const handle = await retriever.build(doc);
  return {
    retrieve: (query) => retriever.topK(handle, query, 8),
    llm: createLocalProvider(),
  };
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App
      prepare={prepare}
      loadExample={() => loadExample()}
      mediaExamples={MEDIA_EXAMPLES}
      loadMediaExample={(id) => loadMediaExample(id)}
      transcribe={transcribeMedia}
    />
  </StrictMode>,
);
