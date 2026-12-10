import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MediaPane } from "./MediaPane";
import type { ContentDoc } from "../domain/types";

afterEach(cleanup);

const DOC: ContentDoc = {
  id: "d",
  kind: "video",
  language: "unknown",
  durationSec: 6,
  normalizationVersion: "1",
  segments: [
    { id: "S-001", locator: { kind: "time", startSec: 0, endSec: 2 }, speaker: null, text: "Hello there.", source: "whisper" },
    { id: "S-002", locator: { kind: "time", startSec: 2, endSec: 6 }, speaker: null, text: "How are you.", source: "whisper" },
  ],
};

describe("MediaPane", () => {
  it("renders the transcript segments and a media element", () => {
    render(<MediaPane doc={DOC} src="blob:fake" highlight={[]} />);
    expect(screen.getByText("Hello there.")).toBeTruthy();
    expect(screen.getByText("How are you.")).toBeTruthy();
    expect(screen.getByTestId("media")).toBeTruthy();
  });

  it("marks the segment overlapping the highlighted time range", () => {
    render(
      <MediaPane doc={DOC} src="blob:fake" highlight={[{ kind: "time", startSec: 3, endSec: 4 }]} />,
    );
    const marked = document.querySelectorAll('[data-highlighted="true"]');
    expect(marked).toHaveLength(1);
    expect(marked[0]!.getAttribute("data-segment-id")).toBe("S-002");
  });

  it("shows the source credit as a link and the speech-recognition note", () => {
    const credit = { text: "Credit: NASA", href: "https://images.nasa.gov/details/x", note: "No endorsement implied." };
    render(<MediaPane doc={DOC} src="https://example.org/v.mp4" highlight={[]} credit={credit} />);
    const link = screen.getByRole("link", { name: "Credit: NASA" });
    expect(link.getAttribute("href")).toBe(credit.href);
    expect(screen.getByTestId("credit").textContent).toMatch(/No endorsement implied/);
    expect(screen.getByText(/speech recognition/i)).toBeTruthy();
  });

  it("shows no credit for uploads", () => {
    render(<MediaPane doc={DOC} src="blob:fake" highlight={[]} />);
    expect(screen.queryByTestId("credit")).toBeNull();
  });

  it("renders an audio element for audio docs", () => {
    render(<MediaPane doc={{ ...DOC, kind: "audio" }} src="blob:fake" highlight={[]} />);
    expect(screen.getByTestId("media").tagName.toLowerCase()).toBe("audio");
  });
});
