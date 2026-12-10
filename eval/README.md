# Evaluation

The evaluation harness. Small by design: say so wherever numbers are quoted.

## Data (`eval/data/`)

| File | What |
|---|---|
| `en-job-interview.json` | SYNTHETIC English job interview (41 segments). Pre-normalized `ContentDoc`. |
| `en-questions.json` | 24 questions, 7 unanswerable (29%), hand-labelled gold segment IDs. |
| `es-meeting.json` | SYNTHETIC Spanish project meeting (22 segments). |
| `es-questions.json` | 12 questions, 4 unanswerable (33%). |
| `nasa-questions.json` | 23 questions (11 unanswerable) on the bundled NASA Crew-9 example (`public/examples/nasa-crew9.json`, a Whisper transcript, with its repetition loop collapsed). Gold labels pending review. **Held out**: no threshold was tuned on it. |

- Both transcripts are synthetic (all names and figures are invented), not third-party material.
- Gold IDs were labelled by hand against the transcripts, before any prompt tuning. An unanswerable question has an empty `goldIds`.
- The NASA set uses the bundled Whisper transcript of the Crew-9 example, not NASA's caption files (see `eval/MEDIA-EXAMPLES.md`).

## Metrics (`src/eval/metrics.ts`, pure, unit-tested)

- Segment precision / recall: cited IDs vs gold IDs, micro-averaged over answerable questions (abstaining cites nothing).
- Abstention precision / recall: positive class is "not stated", measured on unanswerable questions.
- Overclaim rate, verifier OFF vs ON (headline): asserted answers that are on an unanswerable question, cite no gold segment, or are hand-marked unsupported, divided by all asserted answers. OFF is the raw model output taken at face value; ON is the verdict. The automatic rule cannot judge whether the sentence is supported by the text; the optional `answerSupported` label exists for hand review of the answers.
- Fabricated citations: evidence shown whose ID is not in the transcript, or whose text is not the exact stored segment. Target 0 with the verifier ON.
- A verifier `unverified` verdict (fragments plus warning) is counted as a caught overclaim, not as an assertion.
- "Not stated" recall (strict) counts only an explicit "Not stated" on unanswerable questions; `unverified` is reported apart, because it still shows fragments.
- Outcome counts: for answerable questions, correct (answered and cites a gold segment) / wrong evidence / unverified / "Not stated" (over-abstention); for unanswerable ones, "Not stated" / unverified / answered.

## Running

```
npm run eval:mock      # harness check, NO model weights
node --import ./eval/register.mjs eval/run-real.ts --sets en,es,nasa --json run1.json   # weight-backed: granite + Qwen3 on CPU
node --import ./eval/register.mjs eval/summarize-runs.ts run1.json run2.json run3.json   # mean, range, stability
node --import ./eval/register.mjs eval/tune-verifier.ts run1.json   # re-verify the same outputs under a threshold grid
```

`eval/run.ts` takes an injected `EvalProvider` (`retrieverFor(doc)` + an `AnswerProvider`). The `mock` provider is BM25-only retrieval plus an extractive stand-in for the LLM, so the runner, metrics and table are exercised without weights (tests: `eval/run.test.ts`); **its numbers say nothing about the real models** and are labelled MOCK. `eval/run-real.ts` builds the real provider (granite feature-extraction + Qwen3-0.6B text-generation, both `device:"cpu"`) and also prints the abstention-signal calibration.

## Measured results (granite + Qwen3-0.6B, Node CPU)

Weight-backed runs of `eval/run-real.ts --sets en,es,nasa --json` on a shared 8 vCPU Linux box,
Node 24, onnxruntime-node, transformers.js 4.3.2. Generation: Qwen3-0.6B q4, greedy
(`do_sample: false`), 256 new tokens. Each table cell is the **mean over 3 runs, with the range**
when the runs differed. Summaries: `eval/summarize-runs.ts`. Measured 2026-12-10.

- **Before** = `main` (260cc62) before this change (granite int8 "q8", lenient verifier, NASA transcript with its loop),
  onnxruntime default threads.
- **After** = this branch: granite **uint8**, strict verifier (`GROUNDING_MIN` 0.4, cosine floor
  off), refusals written as prose count as "Not stated", NASA transcript with the loop collapsed.
  Default threads; a 4th run with `--threads 1` gave the same per-question results.
- The 0.4 threshold was **chosen on the EN and ES synthetic sets** (`eval/tune-verifier.ts`, one
  run), so the EN/ES "after" figures are in-sample. **NASA was held out**; it is the fairer estimate.
  All three sets are small (59 questions): treat differences of one or two questions as noise.

| Metric | EN job interview, before | after | ES meeting, before | after | NASA Crew-9 (held out), before | after |
|---|---|---|---|---|---|---|
| Questions (unanswerable) | 24 (7) | 24 (7) | 12 (4) | 12 (4) | 23 (11) | 23 (11) |
| Overclaim rate, verifier OFF | 48.6% (43.5–52.2) | 37.5% | 41.7% | 50.0% | 79.2% (73.9–86.4) | 60.9% |
| **Overclaim rate, verifier ON** | 43.7% (38.9–50.0) | **21.4%** (3/14) | 32.1% (30.0–36.4) | **14.3%** (1/7) | 70.3% (64.3–80.0) | **30.0%** (3/10) |
| **"Not stated" on unanswerable (strict)** | 9.5% (0–14.3) | **71.4%** (5/7) | 0% | **75.0%** (3/4) | 9.1% (0–18.2) | **81.8%** (9/11) |
| Abstention recall, unverified counted as abstention | 38.1% (28.6–42.9) | 71.4% | 33.3% (0–50) | 75.0% | 42.4% (27.3–63.6) | 90.9% |
| Unanswerable: answered anyway | 4.3 (4–5) | 2 | 2.7 (2–4) | 1 | 6.3 (4–8) | 1 |
| Unanswerable: unverified | 2 (1–3) | 0 | 1.3 (0–2) | 0 | 3.7 (2–5) | 1 |
| Answerable: correct (answered, cites a gold segment) | 10.3 (9–11) of 17 | 11 | 7 of 8 | 6 | 4 (3–5) of 12 | 7 |
| **Answerable: "Not stated"** (over-abstention) | 0 | **2** | 0 | **1** | 0.3 (0–1) | **2** |
| Answerable: unverified | 3 (2–4) | 3 | 0.3 (0–1) | 1 | 4.3 (4–5) | 1 |
| Answerable: wrong evidence | 3.7 (2–5) | 1 | 0.7 (0–1) | 0 | 3.3 (2–4) | 2 |
| Segment precision | 61.5% (50.0–73.3) | 68.8% | 65.9% (50.0–77.8) | 85.7% | 38.4% (22.2–55.6) | 41.2% |
| Segment recall | 57.4% (50.0–61.1) | 61.1% | 87.5% | 75.0% | 14.8% (11.1–18.5) | 25.9% |
| Fabricated citations, verifier ON | 0 | 0 | 0 | 0 | 0 | 0 |
| **Same verdict, evidence and sentence in all 3 runs** | 2/24 | **24/24** | 1/12 | **12/12** | 0/23 | **23/23** |

The documented figures that used to be here (EN 39.1% → 15.4%, ES 45.5% → 33.3%, abstention recall
EN 85.7%) were not reproducible: the int8 embedder gave different retrieval on every run (below).

### What changed the numbers

1. **Repeatability: the embedder, not threads.** `dtype: "q8"` loads granite's signed-int8 export.
   On onnxruntime CPU it returned different vectors for the same input on repeated calls, even
   with one thread, and was far from the fp32 model (mean cosine 0.87, worst 0.31, on the 41 EN
   segments). The uint8 export (same 98 MB) was bit-identical across calls and processes, mean
   cosine 0.96 (worst 0.94) to fp32. Qwen3 q4 greedy was already repeatable once its input was.
   The app also caches the verdict per question and document, so asking twice in one session
   always shows the same answer.
2. **Strict verifier.** An answer whose content words (minus words echoed from the question) are
   less than 40% present in the cited segments is "Not stated", not "unverified". A sentence that
   says the answer is not in the segments ("…is not mentioned in the provided segments") is a
   refusal and is "Not stated". Skipped when the question and transcript languages differ.
3. **Over-abstention, honestly.** Of the 5 answerable questions now "Not stated" (one run), 4 had
   wrong model answers (e.g. "Sam is currently working at Northwind Logistics"; the transcript
   says Brightside). One was a fair answer lost ("vascular system", NASA). Correct answers did not
   drop on EN or NASA; ES lost one (7 → 6).

### Remaining failures (after)

1. **Confident wrong answers still pass when they reuse the transcript's words**: "No, Northwind
   does not offer stock options", "Sam" as Dana's manager, "el 5 de marzo a las diez" for where the
   meeting is held, and on NASA an invented song title. Lexical grounding cannot judge meaning.
2. **Number words vs digits** still fail the data check ("one" vs "1"), so some right answers are
   "unverified".
3. **Segment recall on NASA is low (26%)**: the Whisper transcript splits sentences across short
   segments and the model cites one of them.
4. **Browser backends not measured.** All of this is Node/onnxruntime CPU. WASM in the browser is
   pinned to one thread; WebGPU repeatability is unverified.

## Calibrating `ABSTENTION_THRESHOLD` — disabled (0)

Leave-one-out on the 36 questions (`eval/run-real.ts` calibration block):

| Signal | mean(answerable) | mean(unanswerable) | LOO accuracy | threshold |
|---|---|---|---|---|
| RRF top-1 score | 0.0325 | 0.0324 | 58.3% | 0.0332 |
| max dense cosine | 0.8709 | 0.8106 | 66.7% | 0.8490 |
| baseline (always answer) | — | — | 69.4% | — |

The fused **RRF top-1 score is rank-based**, so answerable and unanswerable questions score almost identically (0.0325 vs 0.0324) and it cannot drive abstention — LOO accuracy (58.3%) is below the always-answer baseline (69.4%). A non-zero threshold also wrongly abstains when only one of the two retrievers matches (single-list RRF = 1/60 ≈ 0.0167). **Max dense cosine** separates a little (0.871 vs 0.811) but still below baseline on this set. So `ABSTENTION_THRESHOLD` is set to **0** (early shortcut disabled); abstention is left to the model's empty-ids and the verifier, which gave the better abstention recall (85.7% EN). Switching the shortcut to a dense-cosine signal (~0.85) is a candidate but needs a larger eval to beat baseline.

**Re-measured with the uint8 embedder (2026-12-10, 59 questions incl. NASA):** RRF top-1 still does
not separate (0.0322 vs 0.0316); max dense cosine now does better than always-answer (LOO 84.7%
vs 62.7%, threshold ≈ 0.816). Not adopted in this change: the strict verifier already gets most
of that recall, and a cosine floor on the *cited* segment cost too many answerable questions in
tuning (28% wrongly "Not stated" at 0.8). A candidate for a larger eval.

## Whisper WER and media examples

See `eval/wer/README.md` (Whisper word error rate, EN and ES, measured on CPU) and
`eval/MEDIA-EXAMPLES.md` (public audio/video examples: link vs commit). They do not change the tables above.

## Still open

- The NASA gold labels are pending review.
- `TEXT_LENGTH_CAP_WORDS` (`src/config/limits.ts`) is provisional (12,000 words), pending a formal benchmark.
