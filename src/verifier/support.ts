// Extra verifier signals (strict mode): does the answer sentence actually come from the cited
// segments, and did the model write a refusal in prose instead of the JSON abstention?
// Pure and model-free, like the rest of the verifier.
import { foldText } from "../normalize/text-norm";

// Function words skipped when measuring lexical support. Small on purpose; folded (no accents).
const STOP = new Set(
  (
    "the a an and or but of to in on at by for with from as is are was were be been being it its " +
    "this that these those there here they them their he she his her we our you your i me my " +
    "do does did done have has had will would can could should may might must shall not no yes " +
    "what which who whom whose when where why how than then so if about into over also just " +
    "very more most some any all each other such only own same too s t " +
    "el la los las un una unos unas de del al y o u e ni que en por para con sin sobre entre " +
    "es son era eran fue fueron ser estar esta estan este esto estos estas ese esa eso esos esas " +
    "lo le les se su sus mi mis tu tus nos nuestro nuestra ha han he hemos hay habia como pero " +
    "si no mas muy ya tambien cuando donde quien quienes cual cuales cuanto cuantos cuanta cuantas"
  ).split(" "),
);

// Prefix length used as a cheap stemmer ("launching" ~ "launch", "colores" ~ "colors").
const STEM = 5;
const stem = (w: string): string => w.slice(0, STEM);

export function contentWords(text: string): string[] {
  return foldText(text)
    .split(" ")
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
}

// Share of the answer's content words (stemmed) that occur in the cited text. Words the answer
// repeats from the question ("The budget is 50,000 euros" for "What is the budget?") are not
// judged: they carry no new claim. Null when nothing is left to judge (e.g. "Yes.", "Six"): the
// other checks decide then.
export function lexicalSupport(answer: string, citedTexts: string[], question = ""): number | null {
  const asked = new Set(contentWords(question).map(stem));
  const words = contentWords(answer).filter((w) => !asked.has(stem(w)));
  if (words.length === 0) return null;
  const cited = new Set(citedTexts.flatMap((t) => contentWords(t)).map(stem));
  const hit = words.filter((w) => cited.has(stem(w))).length;
  return hit / words.length;
}

// The model sometimes writes its abstention as a sentence ("The cost is not mentioned in the
// provided segments.") instead of {"ids": [], "answer": null}. Treat that as "not stated".
const DECLINE: RegExp[] = [
  /\bnot\s+(?:explicitly\s+|directly\s+)?(?:mentioned|stated|specified|provided|given|included|discussed|indicated|said)\b/,
  /\b(?:does|do|did)\s+not\s+(?:mention|state|specify|say|provide|indicate|include)\b/,
  /\b(?:doesn|don|didn)\s+t\s+(?:mention|state|specify|say|provide|indicate|include)\b/,
  /\b(?:isn|aren|wasn|weren)\s+t\s+(?:explicitly\s+)?(?:mentioned|stated|specified|provided|given)\b/,
  /\bno\s+(?:information|mention|details?|data)\b/,
  /\b(?:cannot|can\s?not|unable\s+to)\s+(?:be\s+)?(?:determine|determined|answer|find|found|infer|inferred)\b/,
  /\bno\s+(?:se\s+)?(?:menciona|mencionan|especifica|especifican|indica|indican|dice|consta|proporciona)\b/,
  /\bno\s+hay\s+(?:informacion|datos|mencion)\b/,
  /\bno\s+(?:esta|estan|aparece|aparecen)\s+(?:mencionad|especificad|indicad)/,
];

export function isDecline(answer: string): boolean {
  const f = foldText(answer);
  return DECLINE.some((re) => re.test(f));
}
