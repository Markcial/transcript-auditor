import { tokenize } from "../normalize/text-norm";

export interface Bm25Doc {
  id: string;
  text: string;
}

export interface Bm25Index {
  ids: string[];
  termFreqs: Map<string, number>[]; // per-doc term -> count
  docLen: number[];
  avgLen: number;
  df: Map<string, number>; // term -> number of docs containing it
  n: number;
}

const K1 = 1.5;
const B = 0.75;

export function buildBm25(docs: Bm25Doc[]): Bm25Index {
  const termFreqs: Map<string, number>[] = [];
  const docLen: number[] = [];
  const df = new Map<string, number>();
  for (const doc of docs) {
    const tokens = tokenize(doc.text);
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const term of tf.keys()) df.set(term, (df.get(term) ?? 0) + 1);
    termFreqs.push(tf);
    docLen.push(tokens.length);
  }
  const avgLen = docLen.length ? docLen.reduce((a, b) => a + b, 0) / docLen.length : 0;
  return { ids: docs.map((d) => d.id), termFreqs, docLen, avgLen, df, n: docs.length };
}

export interface Bm25Hit {
  segmentId: string;
  score: number;
}

export function rankBm25(index: Bm25Index, query: string): Bm25Hit[] {
  const qTerms = tokenize(query);
  const hits: Bm25Hit[] = index.ids.map((id, i) => {
    let score = 0;
    const tf = index.termFreqs[i]!;
    const len = index.docLen[i]!;
    for (const term of qTerms) {
      const f = tf.get(term);
      if (!f) continue;
      const n_q = index.df.get(term) ?? 0;
      const idf = Math.log(1 + (index.n - n_q + 0.5) / (n_q + 0.5));
      const denom = f + K1 * (1 - B + (B * len) / (index.avgLen || 1));
      score += idf * ((f * (K1 + 1)) / denom);
    }
    return { segmentId: id, score };
  });
  hits.sort((a, b) => b.score - a.score);
  return hits;
}
