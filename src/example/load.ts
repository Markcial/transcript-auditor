import type { ContentDoc, ContentKind, Locator, Segment } from "../domain/types";

export const EXAMPLE_URL = "example/transcript.json";

const KINDS: readonly ContentKind[] = ["text", "timed-text", "audio", "video"];
const LANGS = ["en", "es", "unknown"] as const;
const SOURCES = ["user-text", "subtitle-file", "whisper"] as const;

type Rec = Record<string, unknown>;

function isRec(v: unknown): v is Rec {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function fail(what: string): never {
  throw new Error(`Invalid ContentDoc: ${what}`);
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], what: string): T {
  const hit = allowed.find((a) => a === v);
  if (hit === undefined) fail(what);
  return hit;
}

function parseLocator(v: unknown, id: string): Locator {
  if (isRec(v) && v["kind"] === "offset" && typeof v["startChar"] === "number" && typeof v["endChar"] === "number") {
    return { kind: "offset", startChar: v["startChar"], endChar: v["endChar"] };
  }
  if (isRec(v) && v["kind"] === "time" && typeof v["startSec"] === "number" && typeof v["endSec"] === "number") {
    return { kind: "time", startSec: v["startSec"], endSec: v["endSec"] };
  }
  return fail(`locator of ${id}`);
}

function parseSegment(v: unknown, index: number): Segment {
  if (!isRec(v) || typeof v["id"] !== "string") return fail(`segment #${index}`);
  const id = v["id"];
  if (typeof v["text"] !== "string" || v["text"] === "") fail(`text of ${id}`);
  const speaker = v["speaker"];
  if (speaker !== null && typeof speaker !== "string") fail(`speaker of ${id}`);
  return {
    id,
    locator: parseLocator(v["locator"], id),
    speaker,
    text: v["text"] as string,
    source: oneOf(v["source"], SOURCES, `source of ${id}`),
  };
}

// Validates untrusted JSON into a ContentDoc. Extra marker fields (e.g. _placeholder) are dropped.
export function parseContentDoc(input: unknown): ContentDoc {
  if (!isRec(input)) return fail("not an object");
  if (typeof input["id"] !== "string") fail("id");
  if (typeof input["normalizationVersion"] !== "string") fail("normalizationVersion");
  const raw = input["segments"];
  if (!Array.isArray(raw) || raw.length === 0) fail("segments must be a non-empty array");
  const segments = (raw as unknown[]).map(parseSegment);
  if (new Set(segments.map((s) => s.id)).size !== segments.length) fail("duplicate segment id");
  const doc: ContentDoc = {
    id: input["id"] as string,
    kind: oneOf(input["kind"], KINDS, "kind"),
    language: oneOf(input["language"], LANGS, "language"),
    normalizationVersion: input["normalizationVersion"] as string,
    segments,
  };
  const dur = input["durationSec"];
  if (typeof dur === "number") doc.durationSec = dur;
  return doc;
}

export type FetchLike = (url: string) => Promise<Response>;

// Loads the bundled synthetic example. Backs App's `loadExample` prop.
export async function loadExample(fetchFn: FetchLike = (u) => fetch(u), url: string = EXAMPLE_URL): Promise<ContentDoc> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`Could not load the example (HTTP ${res.status}).`);
  return parseContentDoc(await res.json());
}
