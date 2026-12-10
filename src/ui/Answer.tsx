import type { Evidence, Locator, Verdict } from "../domain/types";

export interface AnswerProps {
  verdict: Verdict;
  onHighlight: (locators: Locator[]) => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function describeLocator(l: Locator): string {
  return l.kind === "offset"
    ? `chars ${l.startChar}–${l.endChar}`
    : `${fmtTime(l.startSec)}–${fmtTime(l.endSec)}`;
}

function EvidenceList({
  evidence,
  onHighlight,
}: {
  evidence: Evidence[];
  onHighlight: AnswerProps["onHighlight"];
}) {
  return (
    <ul className="evidence">
      {evidence.map((e) => (
        <li key={e.segmentId}>
          <button type="button" className="chip" onClick={() => onHighlight([e.locator])}>
            {e.speaker ?? "unknown speaker"} · {describeLocator(e.locator)}
          </button>
          <q>{e.text}</q>
        </li>
      ))}
    </ul>
  );
}

export function Answer({ verdict, onHighlight }: AnswerProps) {
  switch (verdict.kind) {
    case "answered":
      return (
        <div className="answer">
          <p>{verdict.answer}</p>
          <EvidenceList evidence={verdict.evidence} onHighlight={onHighlight} />
        </div>
      );
    case "unverified":
      return (
        <div className="answer unverified">
          <p role="note">
            Unverified answer: the generated sentence failed checks, so only the quoted fragments
            are shown.
          </p>
          <EvidenceList evidence={verdict.evidence} onHighlight={onHighlight} />
        </div>
      );
    case "not_stated":
      return (
        <div className="answer not-stated">
          <p>Not stated</p>
          <p lang="es">No consta</p>
        </div>
      );
  }
}
