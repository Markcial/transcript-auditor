import { useMemo, useState } from "react";
import type { Card as CardData } from "../card/types";
import type { ContentDoc, Locator } from "../domain/types";

export interface CardProps {
  card: CardData;
  doc: ContentDoc;
  onHighlight: (locators: Locator[]) => void;
}

type Kind = "question" | "name" | "date" | "figure";

interface Entry {
  key: string;
  kind: Kind;
  label: string;
  search: string;
  locators: Locator[];
}

const KIND_LABEL: Record<Kind, string> = {
  question: "Question",
  name: "Name",
  date: "Date",
  figure: "Figure",
};

export function Card({ card, doc, onHighlight }: CardProps) {
  const [query, setQuery] = useState("");

  const byId = useMemo(() => new Map(doc.segments.map((s) => [s.id, s.locator])), [doc]);

  const entries = useMemo<Entry[]>(() => {
    const locsOf = (ids: string[]): Locator[] =>
      ids.flatMap((id) => {
        const l = byId.get(id);
        return l ? [l] : [];
      });
    const mention = (kind: Kind, list: CardData["names"]): Entry[] =>
      list.map((m) => ({ key: `${kind}:${m.value}`, kind, label: m.value, search: m.value, locators: locsOf(m.segmentIds) }));
    return [
      ...card.questions.map((q) => ({
        key: `q:${q.segmentId}`,
        kind: "question" as const,
        label: q.text,
        search: q.text,
        locators: locsOf([q.segmentId]),
      })),
      ...mention("name", card.names),
      ...mention("date", card.dates),
      ...mention("figure", card.figures),
    ];
  }, [card, byId]);

  const q = query.trim().toLowerCase();
  const results = q === "" ? [] : entries.filter((e) => e.search.toLowerCase().includes(q)).slice(0, 40);

  const counts: [string, number][] = [
    ["questions", card.questions.length],
    ["names", card.names.length],
    ["dates", card.dates.length],
    ["figures", card.figures.length],
  ];
  const summary = counts.filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(" · ");

  const speakerLocs = (sp: string): Locator[] =>
    doc.segments.filter((s) => s.speaker === sp).map((s) => s.locator);

  return (
    <aside className="card">
      {card.speakers.length > 0 && (
        <div className="speakers">
          <span className="speakers-label">Speakers</span>
          <ul>
            {card.speakers.map((sp) => (
              <li key={sp}>
                <button type="button" onClick={() => onHighlight(speakerLocs(sp))}>
                  {sp}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <input
        type="search"
        className="card-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Jump to a question, name, date or figure…"
        aria-label="Find in the content"
      />

      {q === "" ? (
        summary && <p className="card-summary">{summary}</p>
      ) : results.length === 0 ? (
        <p className="card-summary">No matches.</p>
      ) : (
        <ul className="combo-results">
          {results.map((e) => (
            <li key={e.key}>
              <button type="button" onClick={() => onHighlight(e.locators)}>
                <span className={`badge badge-${e.kind}`}>{KIND_LABEL[e.kind]}</span>
                <span className="combo-label">{e.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
