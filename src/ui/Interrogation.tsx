import { useMemo, useState, type FormEvent } from "react";
import { buildCard } from "../card/build";
import type { ContentDoc, Locator, Verdict } from "../domain/types";
import type { Media } from "../app-types";
import { ask, type AnswerProvider, type RetrieveFn } from "../qa/ask";
import { Answer } from "./Answer";
import { Card } from "./Card";
import { ContentPane } from "./ContentPane";
import { MediaPane } from "./MediaPane";

export interface InterrogationProps {
  doc: ContentDoc;
  retrieve: RetrieveFn;
  llm: AnswerProvider;
  /** Present for the audio/video path: renders a player instead of the text pane. */
  media?: Media;
}

export function Interrogation({ doc, retrieve, llm, media }: InterrogationProps) {
  const card = useMemo(() => buildCard(doc), [doc]);
  const [highlight, setHighlight] = useState<Locator[]>([]);
  const [question, setQuestion] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onAsk(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (q === "" || busy) return;
    setBusy(true);
    setError(null);
    try {
      setVerdict(await ask(q, doc, retrieve, llm));
    } catch (err) {
      setVerdict(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="interrogation">
      {media ? (
        <MediaPane
          doc={doc}
          src={media.src}
          highlight={highlight}
          {...(media.credit ? { credit: media.credit } : {})}
        />
      ) : (
        <ContentPane doc={doc} highlight={highlight} />
      )}
      <div className="side">
        <form onSubmit={(e) => void onAsk(e)}>
          <label>
            Question
            <input value={question} onChange={(e) => setQuestion(e.target.value)} />
          </label>
          <button type="submit" disabled={busy}>
            Ask
          </button>
        </form>
        {busy && <p role="status">Thinking locally…</p>}
        {error !== null && <p role="alert">{error}</p>}
        {verdict !== null && <Answer verdict={verdict} onHighlight={setHighlight} />}
        <Card card={card} doc={doc} onHighlight={setHighlight} />
      </div>
    </div>
  );
}
