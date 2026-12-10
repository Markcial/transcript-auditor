import type { ModelAnswer, Segment } from "../domain/types";
import { detectLanguage } from "../lang/detect";
import { generateViaWorker } from "../workers/client";
import { parseModelAnswer } from "./parse";
import { buildPrompt } from "./prompt";

export interface LlmProvider {
  readonly locality: "local" | "remote";
  answer(req: {
    question: string;
    candidates: Pick<Segment, "id" | "speaker" | "text">[];
  }): Promise<{ raw: string; parsed: ModelAnswer | null }>;
}

export type GenerateFn = (system: string, user: string) => Promise<string>;

// Local provider (Qwen3-0.6B in the model worker, thinking off). ONE generation per
// call: the retry-once-then-null policy lives in qa/ask.ts.
// The model path is NOT runtime-verified in the sandbox; `generate` is injectable for tests.
export function createLocalProvider(generate: GenerateFn = (s, u) => generateViaWorker(s, u)): LlmProvider {
  return {
    locality: "local",
    async answer({ question, candidates }) {
      const prompt = buildPrompt(question, candidates, detectLanguage(question));
      const raw = await generate(prompt.system, prompt.user);
      return { raw, parsed: parseModelAnswer(raw) };
    },
  };
}
