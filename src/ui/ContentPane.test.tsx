import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ContentPane } from "./ContentPane";
import { doc } from "./fixtures";

afterEach(cleanup);
const scroll = vi.fn();
beforeEach(() => {
  scroll.mockClear();
  Element.prototype.scrollIntoView = scroll;
});

describe("ContentPane", () => {
  it("renders every segment", () => {
    render(<ContentPane doc={doc} highlight={[]} />);
    expect(screen.getByText("What is your budget?")).toBeTruthy();
    expect(screen.getByText("Great, thank you.")).toBeTruthy();
  });

  it("highlights only the segment overlapping the offset range and scrolls to it", () => {
    render(<ContentPane doc={doc} highlight={[{ kind: "offset", startChar: 21, endChar: 50 }]} />);
    const marked = document.querySelectorAll('[data-highlighted="true"]');
    expect(marked.length).toBe(1);
    expect(marked[0]!.getAttribute("data-segment-id")).toBe("S-002");
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it("highlights nothing and does not scroll with empty highlight", () => {
    render(<ContentPane doc={doc} highlight={[]} />);
    expect(document.querySelectorAll('[data-highlighted="true"]').length).toBe(0);
    expect(scroll).not.toHaveBeenCalled();
  });

  it("does not throw when scrollIntoView is missing", () => {
    // @ts-expect-error simulate jsdom
    delete Element.prototype.scrollIntoView;
    render(<ContentPane doc={doc} highlight={[{ kind: "offset", startChar: 0, endChar: 5 }]} />);
    expect(document.querySelectorAll('[data-highlighted="true"]').length).toBe(1);
  });
});
