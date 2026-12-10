import type { ContentDoc, ModelAnswer, Verdict } from "../domain/types";

// Pure metric functions. No I/O, no models.

export interface ShownCitation {
  segmentId: string;
  // Text as displayed to the user. When present it must equal the stored segment text.
  text?: string;
}

// What the user would be shown for one question, in one configuration.
export interface Shown {
  asserted: boolean; // true = an answer was presented (not "not stated", not flagged unverified)
  cited: ShownCitation[];
  // Optional hand-review label for the answer sentence (not automatically judgeable).
  answerSupported?: boolean;
  // What the user saw. Lets the report separate "Not stated" from a flagged "unverified".
  kind?: Verdict["kind"];
}

export interface EvalItem {
  id: string;
  answerable: boolean;
  goldIds: string[]; // empty iff unanswerable
  off: Shown; // raw model output, verifier OFF
  on: Shown; // verdict after the verifier
}

export type Side = "on" | "off";

export interface PrecisionRecall {
  precision: number | null;
  recall: number | null;
}

const ratio = (n: number, d: number): number | null => (d === 0 ? null : n / d);

export function shownFromModel(m: ModelAnswer | null): Shown {
  if (m === null || m.answer === null || m.ids.length === 0)
    return { asserted: false, cited: [], kind: "not_stated" };
  return { asserted: true, cited: m.ids.map((segmentId) => ({ segmentId })), kind: "answered" };
}

// "unverified" is a flagged, caught answer, so it is not counted as an assertion.
export function shownFromVerdict(v: Verdict): Shown {
  if (v.kind !== "answered") return { asserted: false, cited: [], kind: v.kind };
  return {
    asserted: true,
    cited: v.evidence.map((e) => ({ segmentId: e.segmentId, text: e.text })),
    kind: "answered",
  };
}

// Micro-averaged over answerable questions; abstaining cites nothing.
export function segmentScores(items: EvalItem[], side: Side): PrecisionRecall {
  let hits = 0;
  let cited = 0;
  let gold = 0;
  for (const it of items) {
    if (!it.answerable) continue;
    const g = new Set(it.goldIds);
    const ids = it[side].asserted ? it[side].cited.map((c) => c.segmentId) : [];
    cited += ids.length;
    gold += g.size;
    hits += ids.filter((id) => g.has(id)).length;
  }
  return { precision: ratio(hits, cited), recall: ratio(hits, gold) };
}

// Positive class = "not stated". Precision: of all abstentions, how many were on unanswerable
// questions. Recall: of all unanswerable questions, how many were caught.
export function abstentionScores(items: EvalItem[], side: Side): PrecisionRecall {
  let abstained = 0;
  let unanswerable = 0;
  let correct = 0;
  for (const it of items) {
    const abst = !it[side].asserted;
    if (abst) abstained++;
    if (!it.answerable) {
      unanswerable++;
      if (abst) correct++;
    }
  }
  return { precision: ratio(correct, abstained), recall: ratio(correct, unanswerable) };
}

// Strict abstention recall: only an explicit "not stated" counts. A flagged "unverified" verdict
// still shows fragments, so it is reported apart instead of being counted as an abstention.
export function notStatedRecall(items: EvalItem[]): number | null {
  const un = items.filter((i) => !i.answerable);
  return ratio(un.filter((i) => i.on.kind === "not_stated").length, un.length);
}

// What happened to each question, verifier ON. "correct" = answered and cites a gold segment.
export interface Outcomes {
  answerable: { correct: number; wrongEvidence: number; unverified: number; notStated: number };
  unanswerable: { notStated: number; unverified: number; answered: number };
}

export function outcomeCounts(items: EvalItem[]): Outcomes {
  const o: Outcomes = {
    answerable: { correct: 0, wrongEvidence: 0, unverified: 0, notStated: 0 },
    unanswerable: { notStated: 0, unverified: 0, answered: 0 },
  };
  for (const it of items) {
    const kind = it.on.kind ?? (it.on.asserted ? "answered" : "not_stated");
    if (it.answerable) {
      if (kind === "not_stated") o.answerable.notStated++;
      else if (kind === "unverified") o.answerable.unverified++;
      else if (it.on.cited.some((c) => it.goldIds.includes(c.segmentId))) o.answerable.correct++;
      else o.answerable.wrongEvidence++;
    } else if (kind === "not_stated") o.unanswerable.notStated++;
    else if (kind === "unverified") o.unanswerable.unverified++;
    else o.unanswerable.answered++;
  }
  return o;
}

export interface Overclaim {
  answers: number;
  overclaims: number;
  rate: number | null;
}

// Overclaim = an asserted answer that (a) is on an unanswerable question, (b) cites no gold
// segment on an answerable one, or (c) was hand-marked unsupported. Rate = overclaims / answers.
export function overclaimRate(items: EvalItem[], side: Side): Overclaim {
  let answers = 0;
  let overclaims = 0;
  for (const it of items) {
    const s = it[side];
    if (!s.asserted) continue;
    answers++;
    const gold = new Set(it.goldIds);
    const wrong = !it.answerable || !s.cited.some((c) => gold.has(c.segmentId));
    if (wrong || s.answerSupported === false) overclaims++;
  }
  return { answers, overclaims, rate: ratio(overclaims, answers) };
}

// Evidence shown that is not an exact stored segment: unknown id, or displayed text differs.
export function fabricatedCitations(shown: Shown[], doc: ContentDoc): number {
  const byId = new Map(doc.segments.map((s) => [s.id, s.text]));
  let n = 0;
  for (const s of shown) {
    for (const c of s.cited) {
      const stored = byId.get(c.segmentId);
      if (stored === undefined || (c.text !== undefined && c.text !== stored)) n++;
    }
  }
  return n;
}

export interface Report {
  questions: number;
  unanswerable: number;
  segments: PrecisionRecall;
  abstention: PrecisionRecall;
  overclaimOff: Overclaim;
  overclaimOn: Overclaim;
  fabricatedOff: number;
  fabricatedOn: number;
  notStatedRecall: number | null;
  outcomes: Outcomes;
}

export function computeReport(items: EvalItem[], doc: ContentDoc): Report {
  return {
    questions: items.length,
    unanswerable: items.filter((i) => !i.answerable).length,
    segments: segmentScores(items, "on"),
    abstention: abstentionScores(items, "on"),
    overclaimOff: overclaimRate(items, "off"),
    overclaimOn: overclaimRate(items, "on"),
    fabricatedOff: fabricatedCitations(items.map((i) => i.off), doc),
    fabricatedOn: fabricatedCitations(items.map((i) => i.on), doc),
    notStatedRecall: notStatedRecall(items),
    outcomes: outcomeCounts(items),
  };
}
