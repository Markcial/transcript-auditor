import { useEffect, useRef } from "react";
import type { ContentDoc, Locator } from "../domain/types";
import { playClip, type MediaLike } from "./clip";
import type { Credit } from "../example/catalog";

export interface MediaPaneProps {
  doc: ContentDoc; // kind "audio" | "video"
  src: string; // object URL for the uploaded media
  highlight: Locator[]; // cited clip(s) to play
  credit?: Credit; // source credit for bundled examples
}

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function MediaPane({ doc, src, highlight, credit }: MediaPaneProps) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);

  useEffect(() => {
    const first = highlight.find((h) => h.kind === "time");
    const media = ref.current;
    if (!first || first.kind !== "time" || !media || typeof media.play !== "function") return;
    playClip(media as unknown as MediaLike, first.startSec, first.endSec);
  }, [highlight]);

  const common = { ref, src, controls: true, preload: "metadata", "data-testid": "media" } as const;
  const whisper = doc.segments.some((s) => s.source === "whisper");

  return (
    <div className="media-pane">
      <div className="media-head">
        {doc.kind === "video" ? <video {...common} /> : <audio {...common} />}
        {credit && (
          <p className="credit" data-testid="credit">
            <a href={credit.href} target="_blank" rel="noopener noreferrer">
              {credit.text}
            </a>
            {credit.note && <> · {credit.note}</>}
          </p>
        )}
        {whisper && (
          <p className="asr-note">
            Transcript made by speech recognition (Whisper). It may mis-hear words; quotes are
            exact to the transcript, not to the audio.
          </p>
        )}
      </div>
      <ol className="transcript">
        {doc.segments.map((s) => {
          const on = highlight.some(
            (h) =>
              h.kind === "time" &&
              s.locator.kind === "time" &&
              h.startSec < s.locator.endSec &&
              s.locator.startSec < h.endSec,
          );
          const at = s.locator.kind === "time" ? fmt(s.locator.startSec) : "";
          return (
            <li key={s.id} data-segment-id={s.id} data-highlighted={on ? "true" : "false"}>
              <span className="t">{at}</span> <span className={on ? "highlight" : undefined}>{s.text}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
