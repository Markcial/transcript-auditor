import type { ContentDoc } from "../domain/types";
import { parseContentDoc, type FetchLike } from "./load";

// Public media examples. Each ships a PREPROCESSED Whisper transcript (public/examples/*.json,
// produced offline by eval/whisper/transcribe.ts with the app's own model and options) and
// STREAMS the media from its publisher for playback; the media file is never in the repo or
// the Pages build (sizes and limits: eval/MEDIA-EXAMPLES.md).
export interface Credit {
  /** Exact credit line required by the source. */
  text: string;
  /** Page of the complete item at the source. */
  href: string;
  /** Extra line shown under the credit. */
  note?: string;
}

export interface MediaExample {
  id: string;
  kind: "audio" | "video";
  label: string;
  /** One line describing the recording for the examples gallery. */
  blurb: string;
  /** Preprocessed transcript (ContentDoc JSON) served by the site. Relative on purpose: it resolves
   *  against the page, so the app works at any base path (e.g. /transcript-auditor/ on GitHub Pages). */
  transcriptUrl: string;
  /** Remote media URL played by <video>/<audio> (no CORS needed for playback). */
  mediaUrl: string;
  credit: Credit;
}

export const MEDIA_EXAMPLES: readonly MediaExample[] = [
  {
    id: "nasa-crew9",
    kind: "video",
    label: "Crew-9 crew news conference",
    blurb: "A 27-minute NASA press conference. Ask a question and the player jumps to the exact clip.",
    transcriptUrl: "examples/nasa-crew9.json",
    mediaUrl:
      "https://images-assets.nasa.gov/video/jsc2024m000139_Crew-9_Crew_News_Conference/jsc2024m000139_Crew-9_Crew_News_Conference~mobile.mp4",
    credit: {
      text: "Credit: NASA",
      href: "https://images.nasa.gov/details/jsc2024m000139_Crew-9_Crew_News_Conference",
      note: "Public NASA media, used as a sample. No endorsement implied.",
    },
  },
  {
    id: "ep-i299095",
    kind: "audio",
    label: "European Parliament press conference",
    blurb: "A 21-minute audio recording. Answers replay the cited line in the player.",
    transcriptUrl: "examples/ep-i299095.json",
    mediaUrl:
      "https://s3.eu-de.cloud-object-storage.appdomain.cloud/cos-ep-mp-multimedia-prod/I299095/I299095%5Bor-lo%5D.mp3",
    credit: {
      text: "© European Union, 2026 – Source: European Parliament",
      href: "https://multimedia.europarl.europa.eu/en/video/AV_I299095",
      note: "Complete item I299095, played unedited from the source.",
    },
  },
];

export interface LoadedMediaExample {
  doc: ContentDoc;
  media: { src: string; kind: "audio" | "video"; credit: Credit };
}

export async function loadMediaExample(
  id: string,
  fetchFn: FetchLike = (u) => fetch(u),
): Promise<LoadedMediaExample> {
  const ex = MEDIA_EXAMPLES.find((e) => e.id === id);
  if (!ex) throw new Error(`Unknown example: ${id}`);
  const res = await fetchFn(ex.transcriptUrl);
  if (!res.ok) throw new Error(`Could not load the example (HTTP ${res.status}).`);
  const doc = parseContentDoc(await res.json());
  if (doc.kind !== ex.kind) throw new Error(`Example ${id}: expected a ${ex.kind} transcript`);
  return { doc, media: { src: ex.mediaUrl, kind: ex.kind, credit: ex.credit } };
}
