import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseModelAnswer } from "./parse";

describe("parseModelAnswer properties", () => {
  it("round-trips any well-formed ModelAnswer through JSON", () => {
    fc.assert(
      fc.property(
        fc.record({
          ids: fc.array(fc.string(), { maxLength: 5 }),
          answer: fc.option(fc.string(), { nil: null }),
        }),
        (m) => {
          expect(parseModelAnswer(JSON.stringify(m))).toEqual(m);
        },
      ),
    );
  });

  it("never throws on arbitrary input", () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        parseModelAnswer(s);
        return true;
      }),
    );
  });
});
