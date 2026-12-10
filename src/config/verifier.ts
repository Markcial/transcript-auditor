// Strict verifier thresholds (see src/verifier/verify.ts and eval/README.md).
//
// Chosen on the two SYNTHETIC eval sets only (eval/tune-verifier.ts over one weight-backed run,
// grid 0.3-0.7 x cosine off/0.75-0.85); the NASA set is held out. 0.4 kept the most correct
// answers for the most "Not stated" on unanswerable questions; the cosine floor cost too many
// answerable questions (28% wrongly "Not stated" at 0.8).
// The sets are small (36 tuning questions), so treat these as rough, not calibrated.

// Minimum share of the answer's content words that must occur in the cited segments.
// Below it the answer is not grounded in the transcript and the verdict is "not stated".
export const GROUNDING_MIN = 0.4;

// Minimum dense cosine between the question and the best cited segment. null = off.
export const RELEVANCE_MIN_COSINE: number | null = null;
