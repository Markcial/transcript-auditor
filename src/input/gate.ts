import { normalize, type NormalizerInput } from "../normalize";

export type InputKind = "plain" | "vtt" | "srt";
export type GateResult = { ok: true } | { ok: false; reason: string };

const ACCEPTED = "Accepted inputs: plain text, WebVTT (.vtt) or SubRip (.srt).";

const SRT_SIGNATURE = /^\s*\d+\s*\n\s*\d{1,2}:\d{2}:\d{2},\d{3}\s*-->/m;

function stripBom(s: string): string {
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s;
}

export function detectInputKind(filename: string, content: string): InputKind {
  const name = filename.toLowerCase();
  if (name.endsWith(".vtt")) return "vtt";
  if (name.endsWith(".srt")) return "srt";
  const body = stripBom(content);
  if (/^WEBVTT/.test(body)) return "vtt";
  if (SRT_SIGNATURE.test(body)) return "srt";
  return "plain";
}

function wordCount(text: string): number {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

// Gate before processing. cap === null => length not enforced.
export function gateInput(input: NormalizerInput, cap: number | null): GateResult {
  if (input.content.trim() === "") {
    return { ok: false, reason: `Input is empty. ${ACCEPTED}` };
  }

  // Count words of the actual content: cue text for subtitles, prose for plain.
  const words =
    input.kind === "plain"
      ? wordCount(input.content)
      : wordCount(
          normalize(input, "gate")
            .segments.map((s) => s.text)
            .join(" "),
        );

  if (words === 0) {
    return { ok: false, reason: `Could not read any text. ${ACCEPTED}` };
  }
  if (cap !== null && words > cap) {
    return {
      ok: false,
      reason: `Input is ${words} words, over the ${cap}-word limit. Shorten it and try again.`,
    };
  }
  return { ok: true };
}
