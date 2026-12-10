// Turns published reference transcripts into plain text for WER. Pure (references.test.ts).
// Reference texts are fetched at run time from their source and NOT committed (link to
// the source; the Spanish one also names journalists, so it stays out of git).

// SRT / WebVTT -> cue texts in order (index and timing lines dropped, cue lines joined).
export function subtitleCues(src: string): string[] {
  const blocks = src.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n\s*\n/);
  const cues: string[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim());
    const t = lines.findIndex((l) => l.includes("-->"));
    if (t < 0) continue;
    const text = lines.slice(t + 1).filter((l) => l !== "").join(" ");
    if (text !== "") cues.push(text);
  }
  return cues;
}

// "Bill Nye: hello" / "The President: hi" / "-Lo dejamos" -> spoken words only.
// A label is 1-4 capitalized words ending in ":" at the start of a cue.
export function stripCueSpeaker(cue: string): string {
  return cue.replace(/^-\s*/, "").replace(/^(?:[A-Z][\w.'’]*\s?){1,4}:\s*/, "");
}

// Minimal HTML -> text: drops script/style, turns block ends into newlines, decodes entities.
export function htmlToText(html: string): string {
  const named: Record<string, string> = {
    amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", iquest: "¿", iexcl: "¡",
    laquo: "«", raquo: "»", ordm: "º", ordf: "ª", euro: "€", hellip: "…", ndash: "–", mdash: "—",
    ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’",
  };
  for (const [v, c] of [["a", "á"], ["e", "é"], ["i", "í"], ["o", "ó"], ["u", "ú"]] as const) {
    named[v + "acute"] = c;
  }
  named["uuml"] = "ü";
  named["ntilde"] = "ñ";
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>|<\/(p|div|h\d|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") return String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
      return named[e] ?? named[e.toLowerCase()]?.toUpperCase() ?? m;
    })
    .replace(/[ \t\r]+/g, " ")
    .replace(/\n\s*\n+/g, "\n");
}

// Text strictly between the first `start` and the following `end` marker.
export function between(text: string, start: string, end: string): string {
  const a = text.indexOf(start);
  if (a < 0) throw new Error(`start marker not found: ${start}`);
  const b = text.indexOf(end, a + start.length);
  if (b < 0) throw new Error(`end marker not found: ${end}`);
  return text.slice(a + start.length, b);
}

// La Moncloa press-conference transcripts label turns "Portavoz.-" or
// "Nombre Apellidos (Medio).-" at the start of a paragraph. Drop the labels, keep the words.
export function stripMoncloaLabels(text: string): string {
  return text
    .split("\n")
    .map((l) => l.replace(/^\s*[^\n.]{2,90}?\.-\s*/, ""))
    .join("\n");
}
