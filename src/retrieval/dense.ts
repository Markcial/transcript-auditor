// Pure dense-retrieval math (no model dependencies, unit-testable).

export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const x = a[i]!;
    const y = b[i]!;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// Segments with their cosine similarity to the query vector, best first.
export function scoreByCosine(
  ids: string[],
  vectors: ArrayLike<number>[],
  query: ArrayLike<number>,
): { id: string; score: number }[] {
  return ids
    .map((id, i) => ({ id, score: cosine(vectors[i]!, query) }))
    .sort((x, y) => y.score - x.score);
}

// Segment ids ordered by cosine similarity to the query vector, best first.
export function rankByCosine(
  ids: string[],
  vectors: ArrayLike<number>[],
  query: ArrayLike<number>,
): string[] {
  return scoreByCosine(ids, vectors, query).map((r) => r.id);
}
