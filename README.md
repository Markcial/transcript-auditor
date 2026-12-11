<div align="center">

# 🔎 Transcript auditor

**Ask questions about your own transcripts, meetings, talks and interviews, and get exact evidence or "not stated", never a confident guess.**

[![CI](https://github.com/Markcial/transcript-auditor/actions/workflows/ci.yml/badge.svg)](https://github.com/Markcial/transcript-auditor/actions/workflows/ci.yml)
[![Pages](https://github.com/Markcial/transcript-auditor/actions/workflows/pages.yml/badge.svg)](https://github.com/Markcial/transcript-auditor/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/github/license/Markcial/transcript-auditor)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Runs in your browser](https://img.shields.io/badge/runs-in%20your%20browser-2ea44f)

**[▶ Live demo](https://markcial.github.io/transcript-auditor/)**

</div>

Everything runs in your browser. There is no server, so your content never leaves your device. A small language model picks which stored fragments answer your question, and a deterministic verifier checks what it says. If the content does not answer the question, the app says so.

## ✨ What it does

- 🎯 **Exact evidence by construction.** Every answer is one short sentence plus 0–3 fragments quoted verbatim from the content. In text the fragment is highlighted. In audio and video the player seeks to the clip and pauses at its end.
- 🙅 **"Not stated" when it isn't there.** If the content doesn't answer, the app says so ("no consta") instead of inventing.
- 🔒 **Local only.** Models download once from Hugging Face and run in your browser. Your transcript, audio and questions never leave the page.
- 🗣️ **English and Spanish.** Paste text, or upload WebVTT / SubRip (`.vtt` / `.srt`), audio or video. Media is transcribed in the browser with Whisper.
- 🗂️ **A card of what was found.** Questions, names, dates and figures from the content, each one a link back to its evidence.

## 🚀 Try it

Open the **[live demo](https://markcial.github.io/transcript-auditor/)** and pick an example:

| Example | Type | Source |
|---|---|---|
| Job interview transcript | text | synthetic, written for this project |
| Crew-9 crew news conference | video, 27 min | NASA, played from the original file |
| European Parliament press conference | audio, 21 min | European Parliament, played from the original file |

The first run downloads about 0.5 GB of models, then your browser caches them. The NASA and European Parliament recordings are streamed from their publishers and never stored in this repository. Only the transcripts, produced here with Whisper, are bundled (unreviewed, so they contain recognition errors).

## 🧠 How it works

```text
input → normalize to segments → hybrid local index (BM25 + embeddings)
      → retrieve top 8 → local LLM picks IDs + writes one sentence
      → verifier → answer + exact evidence, or "not stated"
```

The model never writes the evidence. It returns segment IDs, and the app shows the stored text for those IDs:

```json
{ "ids": ["S-013"], "answer": "The role starts on the first of April, with a salary range of 60,000 to 70,000 euros." }
```

```ts
// the displayed fragment is always fetched by ID from the stored segments
const evidence = ids.map((id) => segmentsById.get(id)!.text);
```

So **fabricated citations are impossible**. The verifier then checks that the cited IDs were retrieved, that there are at most 3, that the numbers, dates and names in the sentence appear in the cited segments, and that the answer language matches the question. A sentence that fails is shown only as its (valid) fragments with an "unverified" warning, or as "not stated".

### Models

Downloaded from Hugging Face on the first visit only. The onnxruntime-web WASM runtime comes from jsDelivr.

| Role | Model | Size |
|---|---|---|
| Embeddings | `granite-embedding-97m-multilingual-r2-ONNX` (uint8) | ~98 MB |
| Generation | `Qwen3-0.6B-ONNX-OPT` (q4 / q4f16) | ~355 MB |
| Transcription | `whisper-base_timestamped` | ~92 MB |

## 📦 Run it locally

Node.js 22 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
```

Checks, all of which also run on every pull request in [`ci.yml`](.github/workflows/ci.yml):

```bash
npm run build        # type-check + production bundle
npm run test         # Vitest unit, component and property (fast-check) tests
npm run e2e          # Playwright smoke tests
npm run lint         # ESLint
npm run boundaries   # dependency-cruiser import-boundary and cycle check
npm run knip         # unused files, exports and dependencies
npm run eval:mock    # evaluation harness with no model weights
```

The weight-backed evaluation runs on the CPU:

```bash
node --import ./eval/register.mjs eval/run-real.ts
```

### GitHub Pages build

The demo is a static site served under `/transcript-auditor/`. [`pages.yml`](.github/workflows/pages.yml) builds with `BASE_PATH`, runs the end-to-end tests against that path, and deploys on pushes to `main`. To reproduce it:

```bash
BASE_PATH=/transcript-auditor/ npm run build
E2E_BASE_PATH=/transcript-auditor/ npm run e2e
```

## 📏 Evaluation

Measured with the real models on Node CPU (granite uint8 + Qwen3-0.6B q4, greedy decoding), **3 runs per
configuration**; after this change, all 3 runs gave identical results. Small sets: 24 + 12 synthetic
questions (English/Spanish, used to tune the verifier threshold, so in-sample) and 23 questions on the
NASA example (**held out**; gold labels pending review). Full tables, before/after and method:
[`eval/README.md`](eval/README.md).

| Held-out NASA set (23 questions, 11 unanswerable) | Before | After |
|---|---|---|
| Unanswerable questions answered "Not stated" | 9% (0–18%) | 82% (9/11) |
| Overclaim rate, verifier on | 70% (64–80%) | 30% (3/10) |
| Answerable questions answered correctly | 4 of 12 (3–5) | 7 of 12 |
| Answerable questions wrongly "Not stated" | 0.3 | 2 |
| Same answer in every run | 0 of 23 | 23 of 23 |

- **Fabricated citations: 0**, before and after: evidence is always an exact stored segment.
- **Whisper:** Spanish audio is now transcribed instead of translated (word error rate 95.6% → 15.9%
  on a 17-minute press conference); English unchanged at 9.1% ([`eval/wer/README.md`](eval/wer/README.md)).
- **Limitations:** a 0.6B model still gives some confident wrong answers that reuse the transcript's
  words; the verifier checks words, numbers and names, not meaning. Some answerable questions now get
  "Not stated" (2 of 12 on NASA). Only Node CPU was measured; browser backends were not.

## ⚠️ Known limits

- 🎮 **The answer model needs WebGPU.** Embeddings and transcription fall back to WASM on the CPU, but the Qwen3 q4 build does not run on the WASM backend (checked in Chromium without a GPU adapter: `GatherBlockQuantized` is not implemented). Use a browser with WebGPU.
- 🇪🇸 **Audio and video are transcribed in the spoken language picked on the entry page** (English or Spanish), which Whisper is told, so Spanish is transcribed rather than translated. Pick it before uploading; a wrong choice degrades the transcript. The measurements are in [`eval/wer/README.md`](eval/wer/README.md).
- 🧾 The answer sentence is written by a 0.6B model. The verifier checks its numbers, dates and names but **not its meaning**, so a sentence can still misread a real citation.
- 🔢 Number words ("twenty") against digits ("20") are reported as a check failure, not silently matched.
- 🏷️ Proper-noun detection is heuristic and weak on ALL-CAPS subtitles.
- 🎙️ Transcription errors are the transcript's, not the speaker's: citations are exact to what Whisper heard. Speakers come from subtitle tags only; audio and video show "unknown speaker".
- ⏱️ Caps: 30 minutes of media and 12,000 words of text (`src/config/limits.ts`).
- 🧵 The page is not cross-origin isolated, so WASM runs single-threaded. See *Design decisions* below.

## 🗺️ Project layout

- `src/normalize`, `src/input`: parsing, segmentation, language detection, gating
- `src/retrieval`, `src/llm`, `src/verifier`, `src/qa`: index, generation, checks, orchestration
- `src/media`, `src/workers`: audio decode, the model and Whisper workers
- `src/ui`, `src/card`: interrogation UI, clip playback, the card
- `eval/`: evaluation harness and data

## 🧭 Design decisions

- **Static and client-side.** No backend: GitHub Pages serves the files, and inference runs in Web Workers (a separate worker for Whisper). Weights come from Hugging Face and the onnxruntime-web WASM runtime from jsDelivr, and no user content goes with those requests.
- **Models pick IDs, code shows text.** The 0.6B model only selects segment IDs and writes one sentence; evidence is always the stored segment, which makes fabricated citations impossible and keeps the verifier deterministic.
- **Retrieve first.** A hybrid index (BM25 + multilingual embeddings) narrows the transcript to 8 segments, so a small model never has to read the whole thing.
- **Examples are linked, not copied.** The NASA and European Parliament recordings are streamed from their publishers (the EP terms require the entire item, unedited). Only Whisper transcripts are bundled. Details and measurements are in [`eval/MEDIA-EXAMPLES.md`](eval/MEDIA-EXAMPLES.md).
- **GitHub Pages without cross-origin isolation.** The app does not need `SharedArrayBuffer`: onnxruntime-web falls back to single-threaded WASM, and WebGPU needs no isolation. Isolation would need a service worker and a reload, and `require-corp` blocks the NASA and EP media, which send no `Cross-Origin-Resource-Policy` header. Pages has no per-file limit and a 1 GB site limit, so the 25.6 MiB WASM binary is fine. The build lives under `/transcript-auditor/`, set by `BASE_PATH` for the Pages build only.
- **Free by design.** Open models, public-domain or synthetic eval data, free hosting.

## 🙏 Credits

- **NASA.** Crew-9 Crew News Conference, [images.nasa.gov](https://images.nasa.gov/details/jsc2024m000139_Crew-9_Crew_News_Conference). Credit: NASA. Used as a sample; no endorsement implied.
- **European Parliament.** Press conference I299095, [complete item](https://multimedia.europarl.europa.eu/en/video/AV_I299095). © European Union, 2026 – Source: European Parliament. Played unedited from the source.
- **Evaluation only** (not in the app): "President Obama & Bill Nye Talk Earth Day in the Everglades" from Wikimedia Commons (public domain), and the Spanish Council of Ministers press conference of 1 December 2026. Origen de los datos: sitio web de lamoncloa.gob.es. Ministerio de la Presidencia.
- **Models.** [IBM Granite embedding](https://huggingface.co/onnx-community/granite-embedding-97m-multilingual-r2-ONNX), [Qwen3-0.6B](https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX-OPT) and [Whisper](https://github.com/openai/whisper), run through [transformers.js](https://github.com/huggingface/transformers.js) and onnxruntime-web. Each keeps its own licence.

## 📄 License

[MIT](LICENSE) © 2026 Marc Garcia Sastre

---

<div align="center">

Made by **Marc Garcia** · [marcgarcia.dev](https://marcgarcia.dev) · [@marc_garcia on X](https://x.com/marc_garcia) · [GitHub](https://github.com/Markcial)

</div>
