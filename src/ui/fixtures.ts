import type { ContentDoc } from "../domain/types";

export const doc: ContentDoc = {
  id: "d1",
  kind: "text",
  language: "en",
  normalizationVersion: "1",
  segments: [
    {
      id: "S-001",
      locator: { kind: "offset", startChar: 0, endChar: 20 },
      speaker: "Ana",
      text: "What is your budget?",
      source: "user-text",
    },
    {
      id: "S-002",
      locator: { kind: "offset", startChar: 21, endChar: 50 },
      speaker: "Bob",
      text: "We have 50,000 euros for 2025.",
      source: "user-text",
    },
    {
      id: "S-003",
      locator: { kind: "offset", startChar: 51, endChar: 70 },
      speaker: null,
      text: "Great, thank you.",
      source: "user-text",
    },
  ],
};
