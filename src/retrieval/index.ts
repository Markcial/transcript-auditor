import type { ContentDoc, Retrieved } from "../domain/types";
import { idbGet, idbSet } from "../storage/idb";
import { buildBm25, rankBm25, type Bm25Index } from "./bm25";
import { scoreByCosine } from "./dense";
import { reciprocalRankFusion } from "./fuse";

export type IndexHandle = string;

export interface Retriever {
  build(doc: ContentDoc): Promise<IndexHandle>;
  topK(index: IndexHandle, query: string, k: 8): Promise<Retrieved[]>;
}

export type EmbedFn = (texts: string[]) => Promise<number[][]>;

interface StoredIndex {
  ids: string[];
  vectors: number[][];
  bm25: Bm25Index;
}

export const EMBED_MODEL_ID = "granite-embedding-97m-multilingual-r2";

export function indexKey(doc: ContentDoc): IndexHandle {
  return `idx:${doc.id}:${doc.normalizationVersion}:${EMBED_MODEL_ID}`;
}

// Hybrid retriever: BM25 + dense (cosine) fused with RRF. The index is kept in
// memory and persisted to IndexedDB; if persistence fails we just continue
// without it.
export function createRetriever(embed: EmbedFn): Retriever {
  const memory = new Map<IndexHandle, StoredIndex>();

  return {
    async build(doc) {
      const handle = indexKey(doc);
      const vectors = await embed(doc.segments.map((s) => s.text));
      const stored: StoredIndex = {
        ids: doc.segments.map((s) => s.id),
        vectors,
        bm25: buildBm25(doc.segments.map((s) => ({ id: s.id, text: s.text }))),
      };
      memory.set(handle, stored);
      await idbSet(handle, stored);
      return handle;
    },

    async topK(handle, query, k) {
      let idx = memory.get(handle);
      if (!idx) {
        idx = await idbGet<StoredIndex>(handle);
        if (!idx) throw new Error(`index not found for handle ${handle}; rebuild it`);
        memory.set(handle, idx);
      }
      const bm25Ranked = rankBm25(idx.bm25, query)
        .filter((h) => h.score > 0)
        .map((h) => h.segmentId);
      const [qv] = await embed([query]);
      const dense = qv ? scoreByCosine(idx.ids, idx.vectors, qv) : [];
      const cos = new Map(dense.map((d) => [d.id, d.score]));
      return reciprocalRankFusion(
        bm25Ranked,
        dense.map((d) => d.id),
      )
        .slice(0, k)
        .map((r) => (cos.has(r.segmentId) ? { ...r, cosine: cos.get(r.segmentId)! } : r));
    },
  };
}
