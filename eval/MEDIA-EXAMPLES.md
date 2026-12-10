# Public media examples: link, don't commit

Two public recordings are offered on the entry page next to the synthetic text example
(`src/example/catalog.ts`). Each one ships a **preprocessed Whisper transcript** in
`public/examples/` (70–90 KB of JSON each) and **streams the media from its publisher** for
playback. No media file is in git or in the Pages build.

The synthetic transcript stays the default example; these two recordings are offered next to it.

## Items

| | NASA video | European Parliament audio |
|---|---|---|
| Item | Crew-9 Crew News Conference, 26 Jul 2024, `jsc2024m000139` | Press conference on parliamentary midterms (Weber, García Pérez, Hayer), 9 Dec 2026, `I299095` |
| Page | https://images.nasa.gov/details/jsc2024m000139_Crew-9_Crew_News_Conference | https://multimedia.europarl.europa.eu/en/video/AV_I299095 (audio file of the same item, reference I299095) |
| File played | `…~mobile.mp4` (from the item's `collection.json`) | `I299095[or-lo].mp3` (brackets URL-encoded) |
| Size | 69,260,282 B (66.1 MiB) | 19,983,981 B (19.1 MiB) |
| Duration | 27:32 (H.264 + AAC 22.05 kHz stereo) | 20:49 (MP3 128 kb/s, 48 kHz stereo) |
| Credit shown | "Credit: NASA" + link to the item, "No endorsement implied." No NASA logo. | "© European Union, 2026 – Source: European Parliament" + link to the complete item |
| Licence | NASA media guidelines: generally not copyrighted; no endorsement may be implied | EP legal notice: reuse allowed if the **entire item** is reproduced and the source acknowledged; partial reproduction must cite the URL of the complete item |
| Transcript shipped | `public/examples/nasa-crew9.json`, Whisper output | `public/examples/ep-i299095.json`, Whisper output |

NASA's own caption file (`.srt` in the same collection) is **not used** anywhere: not as the
example transcript, not as an eval reference. The transcript is the app's own Whisper output.

The EP file is played whole and unedited from the source. Clip playback (seek to a cited segment)
happens inside the complete item, and the credit links to it.

## Why link and not commit

Measured on 2026-12-10 (`curl`, Origin `https://example.pages.dev`):

| Check | NASA `images-assets.nasa.gov` | EP `s3.eu-de.cloud-object-storage.appdomain.cloud` |
|---|---|---|
| `GET` (Range) status | 206, `Accept-Ranges: bytes` | 206, `Accept-Ranges: bytes` |
| `Access-Control-Allow-Origin` on GET | `*` | `*` |
| `HEAD` with Origin | no CORS headers returned | no CORS headers returned |
| `OPTIONS` preflight | **403** | 200, `Allow-Origin: *` |
| Content-Type | `video/mp4` | `application/octet-stream` |

Limits:

- **Cloudflare Pages: 25 MiB per asset**, 20,000 files on Free (checked in the Cloudflare Pages
  limits docs, developers.cloudflare.com/pages/platform/limits, and wrangler's `MAX_ASSET_SIZE = 25 * 1024 * 1024`).
  The NASA file (66.1 MiB) cannot be a Pages asset at all. The EP file (19.1 MiB) would fit.
- **GitHub Pages (the host of this demo):** no per-file limit; published sites may be at most 1 GB (GitHub Pages limits docs, checked 2026-12-10). Both files would fit; linking is still preferred (see below).
- **GitHub (git):** warns above 50 MB and rejects files above 100 MB. The NASA file would trigger the
  warning; both would stay in history forever.

Decision, per item:

- **NASA: link.** It does not fit Pages, and committing 66 MiB to git would be unjustified. Other
  renditions are larger (`~small` 297 MiB, `~preview` 124 MiB). Re-encoding a smaller copy
  would be our own derived file to host and maintain; not needed.
- **EP: link.** It would fit Pages, but streaming the unmodified file from the EP keeps the
  "entire item, unchanged" condition trivially true, keeps 19 MiB out of git history, and
  costs nothing.

What makes linking work:

- `<video>` / `<audio>` playback of a cross-origin URL needs **no CORS** (no `crossorigin`
  attribute is set), only Range support, which both hosts have.
- Only the transcript JSON is fetched by script, and it is same-origin.
- If the app later re-transcribes an example in the browser, `fetch()` would need CORS: both
  hosts return `Access-Control-Allow-Origin: *` on GET. A plain GET is a simple request, so
  NASA's 403 on preflight does not matter as long as no custom headers are sent.

Risks, stated:

- The examples break if either publisher moves or removes the file (the EP URL is a storage
  bucket, not a documented permanent link). The text example keeps working.
- EP serves the MP3 as `application/octet-stream`. Checked 2026-12-10 in Playwright's Chromium
  159 from a page on another origin: both files load metadata (27:31.7 and 20:49.0) and seek to
  10:00; `fetch()` with a `Range` header returns 206 from both hosts. Not checked in Safari or
  Firefox.
- First play downloads from NASA / EP servers, not from the site's host: the visitor's IP reaches them.
  The locality notice is about *processing*; nothing the user uploads is sent anywhere.

## How the transcripts were made

`eval/whisper/transcribe.ts` (same model id and options as the browser worker, via
`src/media/whisper-options.ts`; same `whisperToDoc` + `detectLanguage` as the app), fp32 on
CPU, ffmpeg decode to 16 kHz mono:

```
node --import ./eval/register.mjs eval/whisper/transcribe.ts nasa-crew9-mobile.mp4 \
  --out nasa-run.json --doc public/examples/nasa-crew9.json --id nasa-crew9 --kind video
node --import ./eval/register.mjs eval/whisper/transcribe.ts ep-I299095.mp3 \
  --out ep-run.json --doc public/examples/ep-i299095.json --id ep-i299095 --kind audio
```

A `_source` block (credit, item URL, model) is added to each JSON afterwards; the parser drops it.
The transcripts are unreviewed Whisper output: they contain recognition errors, and speakers are
`null` (never guessed). The UI says so under the player.
