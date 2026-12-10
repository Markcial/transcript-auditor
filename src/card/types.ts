export interface CardMention {
  value: string; // surface form shown in the UI
  segmentIds: string[]; // every segment it was found in
}

export interface CardQuestion {
  segmentId: string;
  text: string;
}

// Fixed structured card, deterministic fields only. Topic labels are
// LLM-written and not implemented yet.
export interface Card {
  speakers: string[];
  questions: CardQuestion[];
  names: CardMention[];
  dates: CardMention[];
  figures: CardMention[];
}
