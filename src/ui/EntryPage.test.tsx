import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EntryPage } from "./EntryPage";

afterEach(cleanup);

const SUBMIT = /^analy[sz]e$/i;

describe("EntryPage", () => {
  it("shows locality notice", () => {
    render(<EntryPage onSubmit={() => {}} cap={null} />);
    expect(screen.getByText(/Runs locally/)).toBeTruthy();
  });

  it("shows rejection reason when gate fails (empty input)", () => {
    const onSubmit = vi.fn();
    render(<EntryPage onSubmit={onSubmit} cap={null} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: SUBMIT }));
    expect(screen.getByRole("alert").textContent).toMatch(/empty/i);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows over-cap rejection", () => {
    render(<EntryPage onSubmit={() => {}} cap={2} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "one two three four" } });
    fireEvent.click(screen.getByRole("button", { name: SUBMIT }));
    expect(screen.getByRole("alert").textContent).toMatch(/4 words/);
  });

  it("submits detected kind on pasted vtt", () => {
    const onSubmit = vi.fn();
    render(<EntryPage onSubmit={onSubmit} cap={null} />);
    const vtt = "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHello there\n";
    fireEvent.change(screen.getByRole("textbox"), { target: { value: vtt } });
    fireEvent.click(screen.getByRole("button", { name: SUBMIT }));
    expect(onSubmit).toHaveBeenCalledWith({ kind: "vtt", content: vtt });
  });

  it("shows the examples link only when onShowExamples is given", () => {
    const onShowExamples = vi.fn();
    const { unmount } = render(<EntryPage onSubmit={() => {}} cap={null} />);
    expect(screen.queryByRole("button", { name: /examples/i })).toBeNull();
    unmount();
    render(<EntryPage onSubmit={() => {}} cap={null} onShowExamples={onShowExamples} />);
    fireEvent.click(screen.getByRole("button", { name: /examples/i }));
    expect(onShowExamples).toHaveBeenCalled();
  });

  it("reads a picked file and submits it", async () => {
    const onSubmit = vi.fn();
    render(<EntryPage onSubmit={onSubmit} cap={null} />);
    const file = new File(["Hello from a file"], "notes.txt", { type: "text/plain" });
    const input = document.querySelector('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [file] } });
    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ kind: "plain", content: "Hello from a file" }),
    );
  });

  it("passes the picked spoken language with an uploaded audio file", async () => {
    const onMedia = vi.fn();
    render(<EntryPage onSubmit={() => {}} onMedia={onMedia} cap={null} />);
    fireEvent.change(screen.getByRole("combobox", { name: /spoken language/i }), { target: { value: "es" } });
    const file = new File(["x"], "rueda.mp3", { type: "audio/mpeg" });
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
    await vi.waitFor(() => expect(onMedia).toHaveBeenCalledWith(file, "audio", "es"));
  });

  it("hides the spoken-language picker when media is not supported", () => {
    render(<EntryPage onSubmit={() => {}} cap={null} />);
    expect(screen.queryByRole("combobox", { name: /spoken language/i })).toBeNull();
  });
});
