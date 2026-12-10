import { useEffect, useRef } from "react";
import type { ContentDoc, Locator } from "../domain/types";

export interface ContentPaneProps {
  doc: ContentDoc;
  /** Locators to highlight (text path: offset locators). */
  highlight: Locator[];
}

function overlaps(a: Locator, b: Locator): boolean {
  if (a.kind === "offset" && b.kind === "offset") {
    return a.startChar < b.endChar && b.startChar < a.endChar;
  }
  if (a.kind === "time" && b.kind === "time") {
    return a.startSec < b.endSec && b.startSec < a.endSec;
  }
  return false;
}

export function ContentPane({ doc, highlight }: ContentPaneProps) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (highlight.length === 0) return;
    root.current
      ?.querySelector('[data-highlighted="true"]')
      ?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }, [highlight]);

  return (
    <div className="content-pane" ref={root}>
      {doc.segments.map((s) => {
        const on = highlight.some((h) => overlaps(s.locator, h));
        return (
          <p key={s.id} data-segment-id={s.id} data-highlighted={on ? "true" : "false"}>
            {s.speaker !== null && <strong>{s.speaker}: </strong>}
            <span className={on ? "highlight" : undefined}>{s.text}</span>
          </p>
        );
      })}
    </div>
  );
}
