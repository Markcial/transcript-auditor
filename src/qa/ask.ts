import type { ContentDoc, ModelAnswer, Retrieved, Segment, Verdict } from "../domain/types";
import { ABSTENTION_THRESHOLD } from "../config/retrieval";
import { detectLanguage } from "../lang/detect";
import { verify } from "../verifier/verify";

export type Candidate = Pick<Segment, "id" | "speaker" | "text">;

export interface AnswerProvider {
  answer(req: { question: string; candidates: Candidate[] }): Promise<{
    raw: string;
    parsed: ModelAnswer | null;
  }>;
}

export type RetrieveFn = (question: string) => Promise<Retrieved[]>;

// Orchestrates retrieval -> abstention shortcut -> LLM (one retry) -> verifier.
export async function ask(
  question: string,
  doc: ContentDoc,
  retrieve: RetrieveFn,
  llm: AnswerProvider,
): Promise<Verdict> {
  const retrieved = await retrieve(question);
  if (retrieved.length === 0 || retrieved[0]!.score < ABSTENTION_THRESHOLD) {
    return { kind: "not_stated", reason: "below_threshold" };
  }

  const segById = new Map(doc.segments.map((s) => [s.id, s]));
  const candidates: Candidate[] = retrieved
    .map((r) => segById.get(r.segmentId))
    .filter((s): s is Segment => s !== undefined)
    .map((s) => ({ id: s.id, speaker: s.speaker, text: s.text }));

  let parsed = (await llm.answer({ question, candidates })).parsed;
  if (parsed === null) {
    parsed = (await llm.answer({ question, candidates })).parsed; // retry once
  }
  if (parsed === null) {
    return { kind: "not_stated", reason: "malformed_twice" };
  }

  const ql = resolveQuestionLanguage(question, doc);
  return verify({ output: parsed, retrieved, doc, questionLanguage: ql });
}

function resolveQuestionLanguage(question: string, doc: ContentDoc): "en" | "es" {
  const q = detectLanguage(question);
  if (q === "en" || q === "es") return q;
  return doc.language === "es" ? "es" : "en";
}
