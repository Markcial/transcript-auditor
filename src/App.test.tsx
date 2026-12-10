import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import type { ContentDoc } from "./domain/types";

afterEach(cleanup);

describe("App", () => {
  it("starts on entry, moves to interrogation after pasting text", async () => {
    render(<App />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Hello there. How are you?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^analy[sz]e$/i }));
    expect(await screen.findByRole("textbox", { name: /question/i })).toBeTruthy();
  });

  it("opens a media example with the remote player and its credit", async () => {
    const doc: ContentDoc = {
      id: "ex",
      kind: "audio",
      language: "en",
      normalizationVersion: "1",
      segments: [{ id: "S-001", locator: { kind: "time", startSec: 0, endSec: 3 }, speaker: null, text: "Good morning.", source: "whisper" }],
    };
    const media = {
      src: "https://example.org/a.mp3",
      kind: "audio" as const,
      credit: { text: "© European Union, 2026 – Source: European Parliament", href: "https://example.org/item" },
    };
    render(
      <App
        mediaExamples={[{ id: "ep", kind: "audio", label: "Audio example", blurb: "A recording." }]}
        loadMediaExample={async () => ({ doc, media })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /see examples/i }));
    fireEvent.click(screen.getByRole("button", { name: /Audio example/i }));
    expect(await screen.findByText("Good morning.")).toBeTruthy();
    expect(screen.getByTestId("media").getAttribute("src")).toBe(media.src);
    expect(screen.getByRole("link", { name: media.credit.text })).toBeTruthy();
  });
});
