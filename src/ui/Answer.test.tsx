import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Answer } from "./Answer";
import type { Evidence } from "../domain/types";

afterEach(cleanup);

const ev: Evidence = {
  segmentId: "S-002",
  locator: { kind: "offset", startChar: 21, endChar: 50 },
  text: "We have 50,000 euros for 2025.",
  speaker: "Bob",
};

describe("Answer", () => {
  it("renders answered sentence with evidence chip; click highlights", () => {
    const onHighlight = vi.fn();
    render(
      <Answer
        verdict={{ kind: "answered", answer: "The budget is 50,000 euros.", evidence: [ev] }}
        onHighlight={onHighlight}
      />,
    );
    expect(screen.getByText("The budget is 50,000 euros.")).toBeTruthy();
    const chip = screen.getByRole("button", { name: /Bob/ });
    expect(chip.textContent).toContain("21");
    fireEvent.click(chip);
    expect(onHighlight).toHaveBeenCalledWith([ev.locator]);
  });

  it("renders unknown speaker for null speaker", () => {
    render(
      <Answer
        verdict={{ kind: "answered", answer: "x", evidence: [{ ...ev, speaker: null }] }}
        onHighlight={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /unknown speaker/i })).toBeTruthy();
  });

  it("renders unverified with warning and fragments", () => {
    render(
      <Answer
        verdict={{
          kind: "unverified",
          evidence: [ev],
          failedChecks: ["numbers_dates_names_supported"],
        }}
        onHighlight={() => {}}
      />,
    );
    expect(screen.getByText(/unverified answer/i)).toBeTruthy();
    expect(screen.getByText("We have 50,000 euros for 2025.")).toBeTruthy();
  });

  it("renders not stated", () => {
    render(<Answer verdict={{ kind: "not_stated", reason: "model" }} onHighlight={() => {}} />);
    expect(screen.getByText(/Not stated/)).toBeTruthy();
    expect(screen.getByText(/No consta/)).toBeTruthy();
  });
});
