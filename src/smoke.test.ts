import { describe, expect, it } from "vitest";
import { MAX_CITED_IDS, MEDIA_DURATION_CAP_SEC, RETRIEVAL_TOP_K } from "./config/limits";

describe("limits", () => {
  it("uses the documented constants", () => {
    expect(MEDIA_DURATION_CAP_SEC).toBe(1800);
    expect(RETRIEVAL_TOP_K).toBe(8);
    expect(MAX_CITED_IDS).toBe(3);
  });
});
