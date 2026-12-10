// Abstention shortcut threshold: if the best retrieved score is below
// this, answer "not stated" without calling the LLM.
//
// Calibrated on the synthetic eval set (leave-one-out, eval/run-real.ts): the fused RRF
// top-1 score is RANK-based, so it does not separate answerable from unanswerable
// questions (means 0.0325 vs 0.0324; LOO 58.3% < 69.4% always-answer baseline). A non-zero
// threshold also wrongly abstains when only one of the two retrievers matches (RRF 0.0167).
// So the early shortcut is DISABLED (0): abstention is left to the model (empty ids) and the
// verifier, which gave the better abstention recall (85.7% EN). A dense-cosine abstention
// signal is a candidate but needs a larger eval to justify (eval/README.md).
export const ABSTENTION_THRESHOLD = 0;
