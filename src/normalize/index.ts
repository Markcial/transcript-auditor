import type { ContentDoc } from "../domain/types";
import { detectLanguage } from "../lang/detect";
import { normalizePlain } from "./plain";
import { normalizeSrt } from "./srt";
import { normalizeVtt } from "./vtt";

export type NormalizerInput = { kind: "plain" | "vtt" | "srt"; content: string };

export function normalize(input: NormalizerInput, docId: string): ContentDoc {
  let doc: ContentDoc;
  switch (input.kind) {
    case "vtt":
      doc = normalizeVtt(input.content, docId);
      break;
    case "srt":
      doc = normalizeSrt(input.content, docId);
      break;
    default:
      doc = normalizePlain(input.content, docId);
  }
  doc.language = detectLanguage(doc.segments.map((s) => s.text).join(" "));
  return doc;
}
