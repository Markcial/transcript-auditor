# Evaluation

The evaluation harness. Small by design: say so wherever numbers are quoted.

## Data (`eval/data/`)

| File | What |
|---|---|
| `en-job-interview.json` | SYNTHETIC English job interview (41 segments). Pre-normalized `ContentDoc`. |
| `en-questions.json` | 24 questions, 7 unanswerable (29%), hand-labelled gold segment IDs. |
| `es-meeting.json` | SYNTHETIC Spanish project meeting (22 segments). |
| `es-questions.json` | 12 questions, 4 unanswerable (33%). |

- Both transcripts are synthetic (all names and figures are invented), not third-party material.
- Gold IDs were labelled by hand against the transcripts, before any prompt tuning. An unanswerable question has an empty `goldIds`.
- No NASA transcript is part of the eval set: NASA's caption files are not used as a reference, and the NASA recording is only an example in the app (see `eval/MEDIA-EXAMPLES.md`). The English set is the synthetic interview alone.

## Metrics (`src/eval/metrics.ts`, pure, unit-tested)

- Segment precision / recall: cited IDs vs gold IDs, micro-averaged over answerable questions (abstaining cites nothing).
- Abstention precision / recall: positive class is "not stated", measured on unanswerable questions.
- Overclaim rate, verifier OFF vs ON (headline): asserted answers that are on an unanswerable question, cite no gold segment, or are hand-marked unsupported, divided by all asserted answers. OFF is the raw model output taken at face value; ON is the verdict. The automatic rule cannot judge whether the sentence is supported by the text; the optional `answerSupported` label exists for hand review of the answers.
- Fabricated citations: evidence shown whose ID is not in the transcript, or whose text is not the exact stored segment. Target 0 with the verifier ON.
- A verifier `unverified` verdict (fragments plus warning) is counted as a caught overclaim, not as an assertion.

## Running

```
npm run eval:mock      # harness check, NO model weights
node --import ./eval/register.mjs eval/run-real.ts   # weight-backed: granite + Qwen3 on CPU
```

`eval/run.ts` takes an injected `EvalProvider` (`retrieverFor(doc)` + an `AnswerProvider`). The `mock` provider is BM25-only retrieval plus an extractive stand-in for the LLM, so the runner, metrics and table are exercised without weights (tests: `eval/run.test.ts`); **its numbers say nothing about the real models** and are labelled MOCK. `eval/run-real.ts` builds the real provider (granite feature-extraction + Qwen3-0.6B text-generation, both `device:"cpu"`) and also prints the abstention-signal calibration.

## Measured results (granite + Qwen3-0.6B, Node CPU)

> **Pending re-measurement.** Later runs of the same harness did not reproduce the table below, so treat these figures as unconfirmed until the eval is re-run and this section is updated. Fabricated citations stayed at 0 in every run.

Real run, `eval/run-real.ts`. Small set — 36 questions — so treat as indicative, not precise.

| Metric | EN job interview | ES meeting |
|---|---|---|
| Questions (unanswerable) | 24 (7) | 12 (4) |
| Segment precision | 78.6% | 75.0% |
| Segment recall | 61.1% | 75.0% |
| Abstention precision | 54.5% | 66.7% |
| Abstention recall | 85.7% | 50.0% |
| **Overclaim rate, verifier OFF** | **39.1%** (9/23) | **45.5%** (5/11) |
| **Overclaim rate, verifier ON** | **15.4%** (2/13) | **33.3%** (3/9) |
| Fabricated citations, OFF | 0 | 0 |
| Fabricated citations, ON | 0 | 0 |

- **Headline:** the verifier roughly halves the overclaim rate (39.1% → 15.4% EN; 45.5% → 33.3% ES).
- **Fabricated citations = 0**, verifier ON and OFF — the evidence is always an exact stored segment, by construction (fabrication here would be a cited ID absent from the transcript; the Qwen prompt copies IDs, so none appeared).
- **Load/latency (Node CPU, indicative):** cold model load ≈ granite 22s + Qwen3 86s; warm (cached) ≈ 3s. Generation ≈ 2–5 s/question greedy, 256 max tokens. In the browser (WebGPU), the example indexed in ≈13 s and the first answer returned in ≈25 s including the Qwen download.

### Three real failures
1. **ES abstention miss.** Qwen answered 2 of the 4 unanswerable ES questions instead of saying "no consta" (ES abstention recall 50%). The 0.6B model over-answers in Spanish; the verifier caught some but not all (ES overclaim ON still 33.3%).
2. **Segment recall < precision (EN 61% vs 79%).** When the answer spans two segments the model usually cites only one, so it misses gold IDs it did not need for a short answer.
3. **Verifier ON overclaims remain (EN 2/13).** The sentence-level number/name check does not judge meaning, so an answer that cites a real segment but misreads it is not caught (a known limit of the verifier).

## Calibrating `ABSTENTION_THRESHOLD` — disabled (0)

Leave-one-out on the 36 questions (`eval/run-real.ts` calibration block):

| Signal | mean(answerable) | mean(unanswerable) | LOO accuracy | threshold |
|---|---|---|---|---|
| RRF top-1 score | 0.0325 | 0.0324 | 58.3% | 0.0332 |
| max dense cosine | 0.8709 | 0.8106 | 66.7% | 0.8490 |
| baseline (always answer) | — | — | 69.4% | — |

The fused **RRF top-1 score is rank-based**, so answerable and unanswerable questions score almost identically (0.0325 vs 0.0324) and it cannot drive abstention — LOO accuracy (58.3%) is below the always-answer baseline (69.4%). A non-zero threshold also wrongly abstains when only one of the two retrievers matches (single-list RRF = 1/60 ≈ 0.0167). **Max dense cosine** separates a little (0.871 vs 0.811) but still below baseline on this set. So `ABSTENTION_THRESHOLD` is set to **0** (early shortcut disabled); abstention is left to the model's empty-ids and the verifier, which gave the better abstention recall (85.7% EN). Switching the shortcut to a dense-cosine signal (~0.85) is a candidate but needs a larger eval to beat baseline.

## Whisper WER and media examples

See `eval/wer/README.md` (Whisper word error rate, EN and ES, measured on CPU) and
`eval/MEDIA-EXAMPLES.md` (public audio/video examples: link vs commit). They do not change the tables above.

## Still open

- The overclaim and abstention figures above are pending re-measurement.
- `TEXT_LENGTH_CAP_WORDS` (`src/config/limits.ts`) is provisional (12,000 words), pending a formal benchmark.
