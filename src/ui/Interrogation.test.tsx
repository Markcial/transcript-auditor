import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Interrogation } from "./Interrogation";
import { doc } from "./fixtures";
import type { AnswerProvider, RetrieveFn } from "../qa/ask";

afterEach(cleanup);
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

const retrieve: RetrieveFn = async () => [
  { segmentId: "S-002", score: 1, bm25Rank: 1, denseRank: 1 },
];
const llm: AnswerProvider = {
  answer: async () => ({
    raw: "",
    parsed: { ids: ["S-002"], answer: "The budget is 50,000 euros." },
  }),
};

function askQ(q: string) {
  fireEvent.change(screen.getByRole("textbox", { name: /question/i }), { target: { value: q } });
  fireEvent.click(screen.getByRole("button", { name: /^ask$/i }));
}

describe("Interrogation", () => {
  it("asks, shows the answer, and clicking the evidence chip highlights the segment", async () => {
    render(<Interrogation doc={doc} retrieve={retrieve} llm={llm} />);
    askQ("What is the budget?");
    expect(await screen.findByText("The budget is 50,000 euros.")).toBeTruthy();
    expect(document.querySelectorAll('[data-highlighted="true"]').length).toBe(0);
    fireEvent.click(await screen.findByRole("button", { name: /Bob.*21/ }));
    const marked = document.querySelectorAll('[data-highlighted="true"]');
    expect(marked.length).toBe(1);
    expect(marked[0]!.getAttribute("data-segment-id")).toBe("S-002");
  });

  it("asking the same question again reuses the first verdict (no second model call)", async () => {
    const answer = vi.fn(llm.answer);
    render(<Interrogation doc={doc} retrieve={retrieve} llm={{ answer }} />);
    askQ("What is the budget?");
    expect(await screen.findByText("The budget is 50,000 euros.")).toBeTruthy();
    askQ("what is the BUDGET");
    expect(await screen.findByText("The budget is 50,000 euros.")).toBeTruthy();
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it("shows not stated when retrieval is empty", async () => {
    render(<Interrogation doc={doc} retrieve={async () => []} llm={llm} />);
    askQ("Who won the world cup?");
    expect(await screen.findByText(/Not stated/)).toBeTruthy();
  });

  it("finding a card item highlights its segment", () => {
    render(<Interrogation doc={doc} retrieve={retrieve} llm={llm} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "budget" } });
    fireEvent.click(screen.getByRole("button", { name: /What is your budget/ }));
    const marked = document.querySelectorAll('[data-highlighted="true"]');
    expect(marked.length).toBe(1);
    expect(marked[0]!.getAttribute("data-segment-id")).toBe("S-001");
  });

  it("shows an error if the provider throws", async () => {
    const bad: AnswerProvider = {
      answer: async () => {
        throw new Error("boom");
      },
    };
    render(<Interrogation doc={doc} retrieve={retrieve} llm={bad} />);
    askQ("What is the budget?");
    expect((await screen.findByRole("alert")).textContent).toMatch(/boom/);
  });
});
