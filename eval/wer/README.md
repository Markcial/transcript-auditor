# Whisper word error rate (WER)

Measures the app's speech-recognition path against published human references. The tables up to "What the numbers say" describe `main` before the language fix; see "After the fix". Eval only:
neither recording is a web example. **Nothing here changes the README eval tables.**

- Model and call: `onnx-community/whisper-base_timestamped`, transformers.js 4.3.2,
  `chunk_length_s: 30`, `stride_length_s: 5`, `return_timestamps: true`, `task: "transcribe"`,
  shared with the browser worker through `src/media/whisper-options.ts`.
- Runtime: Node, onnxruntime-node, `device: "cpu"`. **fp32** is the dtype transformers.js uses
  on WebGPU; **q8** is its default on the WASM fallback. Audio decoded by ffmpeg to 16 kHz mono
  (the browser uses Web Audio; the resampler differs).
- Box: shared 8 vCPU Linux box, other processes running, so times are indicative only.
- Normalization: see the header of `wer.ts` (lowercase, punctuation and asides stripped,
  numbers spelled out on both sides, accents kept). Speaker labels are stripped from the references.
- References are fetched at run time from the URLs in `sources.ts` and are not committed.
  No reference was produced by Whisper or any other ASR system.

## Results (measured 2026-12-10, `results.json`)

Whole recordings, no segment selection.

| Item | Audio | Language passed to Whisper | dtype | Ref words | S / D / I | **WER** | Transcribe time | RTF |
|---|---|---|---|---|---|---|---|---|
| EN · Obama & Bill Nye (Commons) | 6:16 | none (app today → English) | fp32 | 1101 | 34 / 53 / 13 | **9.1%** | 27.9 s | 0.074 |
| EN · Obama & Bill Nye (Commons) | 6:16 | none (app today → English) | q8 | 1101 | 44 / 73 / 22 | **12.6%** | 52.0 s | 0.138 |
| ES · La Moncloa, 1 Dec 2026 | 17:29 | none (app today → English) | fp32 | 2690 | 2258 / 14 / 300 | **95.6%** | 99.0 s | 0.094 |
| ES · La Moncloa, 1 Dec 2026 | 17:29 | none (app today → English) | q8 | 2690 | 2372 / 7 / 446 | **105.0%** | 181.1 s | 0.173 |
| ES · La Moncloa, 1 Dec 2026 | 17:29 | `es` | fp32 | 2690 | 184 / 57 / 610 | **31.6%** | 151.0 s | 0.144 |
| ES · La Moncloa, 1 Dec 2026 | 17:29 | `es` | q8 | 2690 | 347 / 284 / 428 | **39.4%** | 178.3 s | 0.170 |

Model load (cached weights) was 0.8–2.4 s per run. First download of the weights is not included.

Secondary Spanish reference (the official subtitle file, provenance not stated): 95.6 / 105.0 /
32.0 / 39.7 % for the same four runs, so the edited transcript and the subtitles agree within 0.4 points.

### What the numbers say

1. **Spanish audio is broken in the app today.** `transcriber.ts` passes no language, and
   transformers.js then logs "No language specified - defaulting to English (en)": Whisper
   **translates** the Spanish into English. Hence ~96 % WER. The worker already accepts a
   `language` field; the app never sets it. Passing `es` gives 31.6 % (fp32).
2. **One repetition loop dominates the Spanish fp32 figure.** A 3.5 s chunk at 9:04 (544–547.5 s,
   crosstalk around "Ya no hay Junta Electoral") came out as 454 words of "de la de la…". With
   that one chunk removed (diagnostic only, `werExcludingLoops_diagnosticOnly` in
   `results.json`): **14.8 %** fp32 `es`, 35.5 % q8 `es`. The headline keeps the loop,
   because the app would show it.
3. **q8 (WASM default) is worse than fp32**: +3.5 points EN, +7.8 points ES (with `es`), and
   slower on this CPU.
4. **The Spanish reference is edited** ("Transcripción editada por la Secretaría de Estado de
   Comunicación"): false starts, interjections and the closing "Lo dejamos aquí" are missing, so
   the Spanish WER is an **upper bound**. The English reference is the Commons subtitle file with
   speaker labels, close to verbatim.

## After the fix (measured 2026-12-10, this branch)

The app now always passes the language the user picks (EN/ES picker on the entry page; default:
the first English or Spanish browser language), and Whisper repetition loops are collapsed before
they become segments (`src/normalize/repetition.ts`, applied in `whisperToDoc`). fp32, Node CPU,
same references and normalization as above. Whisper fp32 on CPU gave identical output on repeat
(the `es` run matched the earlier one word for word).

| Item | Before (app on `main`) | After: language passed, raw Whisper | **After: what the app stores (loops collapsed)** |
|---|---|---|---|
| EN · Obama & Bill Nye | 9.1% | 9.1% | **9.1%** (no loop) |
| ES · La Moncloa (primary ref) | 95.6% (translated to English) | 31.6% | **15.9%** |
| ES · La Moncloa (subtitle ref) | 95.6% | 32.0% | **16.3%** |
| ES · La Moncloa, q8 (WASM default) | 105.0% | 39.4% | 34.5% |

- The collapse removed the 454-word "de la" loop at 9:04; nothing else in the EN file changed.
- **NASA Crew-9 loop (24:42–25:05):** raw Whisper still produces it (20 copies of "I'm going to go
  back to the meeting" plus "the building and" ×8 at 18:38). After the collapse the transcript has
  one copy of each; the bundled example went from 383 to 363 segments. The words actually spoken
  in that stretch (a reporter's question) were never transcribed and are not recovered.
- The bundled European Parliament example also had a loop ("I'm sorry," ×109 at 17:42), now collapsed.
- Raw numbers: `results-after.json` (written by `eval/wer/run.ts` over the after runs).
- Tried and **rejected**: decoder `no_repeat_ngram_size: 3`. It avoided the ES loop (17.1%) but
  made English worse (9.1% → 12.7%) and Spanish worse than the collapse (17.1% vs 15.9%).

## Items, sources and licences

| Item | Media | Reference | Licence / attribution |
|---|---|---|---|
| `en-obama-nye-everglades` | Commons file, whole 6:16 webm | Commons TimedText `.en.srt` (one revision, imported 2017-01-24) | Video: public domain (PD-USGov-POTUS). Subtitles: Commons text page; fetched, not committed. |
| `es-moncloa-cmin-2026-12-01` | HLS stream, audio only, whole 17:29 | Official transcript page (edited); subtitle file as secondary | "Origen de los datos: sitio web de lamoncloa.gob.es. Ministerio de la Presidencia. Fecha: 1 de diciembre de 2026." Fetched, not committed (it names journalists). |

## Reproduce (cost 0 €)

```
mkdir -p eval/wer/.cache/runs && cd eval/wer/.cache
curl -L -o obama.webm "https://upload.wikimedia.org/wikipedia/commons/1/14/President_Obama_%26_Bill_Nye_Talk_Earth_Day_in_the_Everglades.webm"
ffmpeg -user_agent "Mozilla/5.0" -i "https://smultimedia.lamoncloa.gob.es/presidencia/smil/videos/smil:20261201-CMIN.smil/playlist.m3u8" \
  -map 0:a:0 -vn -ac 1 -ar 16000 cmin.wav
cd ../../..
T="node --import ./eval/register.mjs eval/whisper/transcribe.ts"
$T eval/wer/.cache/obama.webm --out eval/wer/.cache/runs/obama-fp32.json
$T eval/wer/.cache/cmin.wav   --out eval/wer/.cache/runs/cmin-fp32-es.json --language es
# …add --dtype q8 and/or drop --language for the other rows
node --import ./eval/register.mjs eval/wer/run.ts   # writes eval/wer/results.json
```

The run used the 480p HLS variant's audio track; the master playlist lists 1080p and 480p.

## Spanish questions

A set of about 12 Spanish questions on this recording (about 30% unanswerable) is not part of the repository yet.
