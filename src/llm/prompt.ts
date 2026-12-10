export interface PromptCandidate {
  id: string;
  speaker: string | null;
  text: string;
}

export interface Prompt {
  system: string;
  user: string;
}

const SYSTEM = {
  en: `You answer questions using ONLY the numbered transcript segments provided.
Reply with a single JSON object and nothing else, in this exact shape:
{"ids": ["S-001"], "answer": "short answer"}
Rules:
- "ids": the IDs of the segments that support the answer (at most 3), copied exactly.
- "answer": a short answer in English, using only facts stated in those segments.
- If the segments do not state the answer, reply exactly {"ids": [], "answer": null}.
Output JSON only. No explanations, no markdown, no thinking.`,
  es: `Respondes preguntas usando SOLO los segmentos de transcripción numerados que se te dan.
Responde con un único objeto JSON y nada más, con exactamente esta forma:
{"ids": ["S-001"], "answer": "respuesta breve"}
Reglas:
- "ids": los IDs de los segmentos que respaldan la respuesta (como máximo 3), copiados tal cual.
- "answer": una respuesta breve en español, usando solo hechos dichos en esos segmentos.
- Si los segmentos no indican la respuesta, responde exactamente {"ids": [], "answer": null}.
Solo JSON. Sin explicaciones, sin markdown, sin razonamiento.`,
} as const;

const LABELS = {
  en: { q: "Question", segs: "Segments", unknown: "unknown speaker" },
  es: { q: "Pregunta", segs: "Segmentos", unknown: "hablante desconocido" },
} as const;

export function buildPrompt(
  question: string,
  candidates: PromptCandidate[],
  language: "en" | "es" | "unknown",
): Prompt {
  const lang = language === "es" ? "es" : "en";
  const l = LABELS[lang];
  const lines = candidates.map((c) => `[${c.id}] (${c.speaker ?? l.unknown}) ${c.text}`);
  return {
    system: SYSTEM[lang],
    // Qwen3 soft switch: `/no_think` makes the model skip its <think> block and emit the
    // JSON directly (the generate-time enable_thinking flag is ignored by the pipeline).
    user: `${l.segs}:\n${lines.join("\n")}\n\n${l.q}: ${question} /no_think`,
  };
}
