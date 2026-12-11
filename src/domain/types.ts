export type ContentKind = "text" | "timed-text" | "audio" | "video";

export type Locator =
  | { kind: "time"; startSec: number; endSec: number }
  | { kind: "offset"; startChar: number; endChar: number };

export interface Segment {
  id: string; // "S-001"
  locator: Locator;
  speaker: string | null; // null => UI shows "unknown speaker"
  text: string; // original text, shown verbatim as evidence
  source: "user-text" | "subtitle-file" | "whisper";
}

export interface ContentDoc {
  id: string;
  kind: ContentKind;
  language: "en" | "es" | "unknown";
  durationSec?: number;
  normalizationVersion: string;
  segments: Segment[];
}

export interface Evidence {
  segmentId: string;
  locator: Locator;
  text: string;
  speaker: string | null;
}

export type ModelAnswer = { ids: string[]; answer: string | null };

export interface Retrieved {
  segmentId: string;
  score: number;
  bm25Rank: number;
  denseRank: number;
  // Dense cosine between the question and this segment, when the retriever computed it.
  cosine?: number;
}

export type VerifierCheck =
  | "ids_in_top8"
  | "max_3_ids"
  | "answer_present_iff_ids"
  | "numbers_dates_names_supported"
  | "answer_language_matches"
  | "answer_grounded"
  | "question_relevant";

export type Verdict =
  | { kind: "answered"; answer: string; evidence: Evidence[] }
  | {
      kind: "not_stated";
      reason:
        | "model"
        | "model_declined"
        | "below_threshold"
        | "malformed_twice"
        | "empty_ids"
        | "no_valid_evidence"
        | "unsupported";
    }
  | { kind: "unverified"; evidence: Evidence[]; failedChecks: VerifierCheck[] };
