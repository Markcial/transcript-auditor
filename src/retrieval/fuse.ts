import type { Retrieved } from "../domain/types";

export const RRF_K = 60;

// Reciprocal Rank Fusion over a lexical (BM25) ranking and a dense ranking,
// each given as an ordered list of segment IDs (best first).
// score(d) = sum over lists of 1 / (k + rank_in_list(d)); absent => no term.
export function reciprocalRankFusion(
  bm25Ranked: string[],
  denseRanked: string[],
  k: number = RRF_K,
): Retrieved[] {
  const bm25Rank = new Map(bm25Ranked.map((id, i) => [id, i]));
  const denseRank = new Map(denseRanked.map((id, i) => [id, i]));
  const ids = new Set([...bm25Ranked, ...denseRanked]);

  const rows: Retrieved[] = [];
  for (const id of ids) {
    const br = bm25Rank.has(id) ? bm25Rank.get(id)! : -1;
    const dr = denseRank.has(id) ? denseRank.get(id)! : -1;
    let score = 0;
    if (br >= 0) score += 1 / (k + br);
    if (dr >= 0) score += 1 / (k + dr);
    rows.push({ segmentId: id, score, bm25Rank: br, denseRank: dr });
  }
  rows.sort((a, b) => b.score - a.score);
  return rows;
}
