import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Card } from "./Card";
import { doc } from "./fixtures";
import type { Card as CardData } from "../card/types";

afterEach(cleanup);

const card: CardData = {
  speakers: ["Ana", "Bob"],
  questions: [{ segmentId: "S-001", text: "What is your budget?" }],
  names: [],
  dates: [{ value: "2025", segmentIds: ["S-002"] }],
  figures: [{ value: "50,000", segmentIds: ["S-002"] }],
};

describe("Card", () => {
  it("searching for a figure and clicking it highlights its segment locators", () => {
    const onHighlight = vi.fn();
    render(<Card card={card} doc={doc} onHighlight={onHighlight} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "50,000" } });
    fireEvent.click(screen.getByRole("button", { name: /50,000/ }));
    expect(onHighlight).toHaveBeenCalledWith([doc.segments[1]!.locator]);
  });

  it("searching for a question and clicking it highlights its segment", () => {
    const onHighlight = vi.fn();
    render(<Card card={card} doc={doc} onHighlight={onHighlight} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "budget" } });
    fireEvent.click(screen.getByRole("button", { name: /What is your budget/ }));
    expect(onHighlight).toHaveBeenCalledWith([doc.segments[0]!.locator]);
  });

  it("clicking a speaker highlights all their segments", () => {
    const onHighlight = vi.fn();
    render(<Card card={card} doc={doc} onHighlight={onHighlight} />);
    fireEvent.click(screen.getByRole("button", { name: "Bob" }));
    expect(onHighlight).toHaveBeenCalledWith([doc.segments[1]!.locator]);
  });
});
