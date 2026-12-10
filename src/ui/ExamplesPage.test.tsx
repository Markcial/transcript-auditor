import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ExamplesPage, type GalleryItem } from "./ExamplesPage";

afterEach(cleanup);

const ITEMS: GalleryItem[] = [
  { id: "text", kind: "text", title: "Interview transcript", blurb: "Highlights the lines." },
  { id: "nasa", kind: "video", title: "News conference", blurb: "Jumps to the clip." },
];

describe("ExamplesPage", () => {
  it("renders a card per item with its kind badge", () => {
    render(<ExamplesPage items={ITEMS} onPick={() => {}} onBack={() => {}} />);
    expect(screen.getByText("Interview transcript")).toBeTruthy();
    expect(screen.getByText("News conference")).toBeTruthy();
    expect(screen.getByText("Video")).toBeTruthy();
  });

  it("picks the clicked item", () => {
    const onPick = vi.fn();
    render(<ExamplesPage items={ITEMS} onPick={onPick} onBack={() => {}} />);
    fireEvent.click(screen.getByText("News conference"));
    expect(onPick).toHaveBeenCalledWith(ITEMS[1]);
  });

  it("goes back", () => {
    const onBack = vi.fn();
    render(<ExamplesPage items={ITEMS} onPick={() => {}} onBack={onBack} />);
    fireEvent.click(screen.getByRole("button", { name: /back/i }));
    expect(onBack).toHaveBeenCalled();
  });
});
