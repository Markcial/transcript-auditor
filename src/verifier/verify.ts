import type {
  ContentDoc,
  Evidence,
  ModelAnswer,
  Retrieved,
  Segment,
  Verdict,
  VerifierCheck,
} from "../domain/types";
import { detectLanguage } from "../lang/detect";
import { MAX_CITED_IDS } from "../config/limits";
import { extractNumbers, extractProperNouns, foldText } from "../normalize/text-norm";

export interface VerifyInput {
  output: ModelAnswer;
  retrieved: Retrieved[];
  doc: ContentDoc;
  questionLanguage: "en" | "es";
}

function toEvidence(seg: Segment): Evidence {
  return { segmentId: seg.id, locator: seg.locator, text: seg.text, speaker: seg.speaker };
}

export function verify(input: VerifyInput): Verdict {
  const { output, retrieved, doc, questionLanguage } = input;
  const retrievedIds = new Set(retrieved.map((r) => r.segmentId));
  const segById = new Map(doc.segments.map((s) => [s.id, s]));

  // Clean abstention / empty-ids handling.
  if (output.ids.length === 0) {
    return output.answer === null
      ? { kind: "not_stated", reason: "model" }
      : { kind: "not_stated", reason: "empty_ids" };
  }

  // Keep only cited IDs that are in the retrieved top-8 and exist in the doc.
  const validIds = output.ids.filter((id) => retrievedIds.has(id) && segById.has(id));
  const evidence: Evidence[] = validIds.map((id) => toEvidence(segById.get(id)!));

  const failedChecks: VerifierCheck[] = [];
  if (output.ids.some((id) => !retrievedIds.has(id))) failedChecks.push("ids_in_top8");
  if (output.ids.length > MAX_CITED_IDS) failedChecks.push("max_3_ids");

  // answer must be non-null iff ids non-empty; here ids are non-empty.
  if (output.answer === null) failedChecks.push("answer_present_iff_ids");

  if (output.answer !== null) {
    // Data-support check: every number and proper noun in the answer must appear
    // (after folding) in the cited segments.
    const citedFolded = evidence.map((e) => foldText(e.text)).join(" ");
    const citedNumbers = new Set(evidence.flatMap((e) => extractNumbers(e.text)));
    const unsupportedNumber = extractNumbers(output.answer).some((n) => !citedNumbers.has(n));
    const unsupportedNoun = extractProperNouns(output.answer).some(
      (n) => !citedFolded.split(" ").includes(n),
    );
    if (unsupportedNumber || unsupportedNoun) failedChecks.push("numbers_dates_names_supported");

    // Language: only a definite mismatch to the other supported language fails.
    const answerLang = detectLanguage(output.answer);
    if (answerLang !== "unknown" && answerLang !== questionLanguage) {
      failedChecks.push("answer_language_matches");
    }
  }

  if (failedChecks.length === 0 && output.answer !== null) {
    return { kind: "answered", answer: output.answer, evidence };
  }

  // Some check failed: show only valid fragments with a warning, or not stated.
  if (evidence.length > 0) {
    return { kind: "unverified", evidence, failedChecks };
  }
  return { kind: "not_stated", reason: "no_valid_evidence" };
}
