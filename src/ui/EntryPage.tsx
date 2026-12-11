import { useState, type ChangeEvent, type DragEvent } from "react";
import { gateInput, detectInputKind } from "../input/gate";
import { detectMediaKind, type MediaKind } from "../input/media-gate";
import { defaultSpokenLanguage, type SpokenLanguage } from "../media/whisper-options";
import type { NormalizerInput } from "../normalize";
import { LocalityNotice } from "./LocalityNotice";

export interface EntryPageProps {
  onSubmit: (input: NormalizerInput) => void;
  /** Handles an uploaded audio/video file. */
  onMedia?: (file: File, kind: MediaKind, language: SpokenLanguage) => void;
  /** Opens the examples gallery; shown only when examples are available. */
  onShowExamples?: () => void;
  /** Word cap passed to gateInput; null = not enforced. */
  cap: number | null;
}

export function EntryPage({ onSubmit, onMedia, onShowExamples, cap }: EntryPageProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [spoken, setSpoken] = useState<SpokenLanguage>(() =>
    defaultSpokenLanguage(typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language]),
  );

  function submit(filename: string, content: string) {
    const input: NormalizerInput = { kind: detectInputKind(filename, content), content };
    const gate = gateInput(input, cap);
    if (!gate.ok) {
      setError(gate.reason);
      return;
    }
    setError(null);
    onSubmit(input);
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    const media = detectMediaKind(file.name, file.type);
    if (media) {
      if (!onMedia) {
        setError("Audio and video are not available yet.");
        return;
      }
      setError(null);
      onMedia(file, media, spoken);
      return;
    }
    try {
      submit(file.name, await file.text());
    } catch {
      setError("Could not read that file.");
    }
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    void readFile(e.target.files?.[0]);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    void readFile(e.dataTransfer.files[0]);
  }

  return (
    <section className="entry">
      <h1>Ask your content</h1>
      <LocalityNotice />
      <div className="dropzone" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        <label>
          Paste a transcript
          <textarea
            value={text}
            rows={10}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste text, WebVTT or SRT here, or drop a file"
          />
        </label>
        <div className="file-row">
          <label className="file-btn">
            <input
              type="file"
              accept=".txt,.vtt,.srt,text/plain,text/vtt,audio/*,video/*"
              onChange={onPick}
              hidden
            />
            Choose a file
          </label>
          <span className="file-hint">.txt, .vtt, .srt, audio or video — or drop it above</span>
        </div>
        {onMedia && (
          <div className="file-row">
            <label className="lang-pick">
              Spoken language (audio and video)
              <select value={spoken} onChange={(e) => setSpoken(e.target.value === "es" ? "es" : "en")}>
                <option value="en">English</option>
                <option value="es">Español</option>
              </select>
            </label>
            <span className="file-hint">Tells the speech model what to expect, so Spanish is not translated.</span>
          </div>
        )}
      </div>
      {error !== null && <p role="alert">{error}</p>}
      <div className="entry-actions">
        <button type="button" onClick={() => submit("", text)}>
          Analyze
        </button>
        {onShowExamples && (
          <button type="button" className="link" onClick={onShowExamples}>
            See examples →
          </button>
        )}
      </div>
    </section>
  );
}
