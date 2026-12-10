import { expect, test } from "@playwright/test";

// Model-free shell smoke. The full "example opens → question returns evidence"
// flow needs ~0.5 GB of model weights + WebGPU and is verified manually in a real browser;
// it is impractical in headless CI, so these cover everything up to the model boundary.

test("app shell loads with the locality promise", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Ask your content" })).toBeVisible();
  await expect(page.getByText(/nothing leaves your device/i)).toBeVisible();
});

// The examples gallery replaced the entry-page example tabs. Opening a card starts
// the model layer, so the smoke stops at listing the gallery.
test("examples links open the gallery with the text, video and audio examples", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /see examples/i }).click();

  await expect(page.getByRole("heading", { name: "Examples" })).toBeVisible();
  const gallery = page.getByRole("list");
  await expect(gallery.getByRole("button", { name: /^text job interview transcript/i })).toBeVisible();
  await expect(gallery.getByRole("button", { name: /^video crew-9 crew news conference/i })).toBeVisible();
  await expect(gallery.getByRole("button", { name: /^audio european parliament press conference/i })).toBeVisible();

  await page.getByRole("button", { name: /back/i }).click();
  await expect(page.getByRole("heading", { name: "Ask your content" })).toBeVisible();

  await page.getByRole("navigation").getByRole("button", { name: "Examples" }).click();
  await expect(page.getByRole("heading", { name: "Examples" })).toBeVisible();
});

test("empty input is rejected, not processed", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  // Still on the entry page (no processing / interrogation).
  await expect(page.getByRole("heading", { name: "Ask your content" })).toBeVisible();
});

// Hosting under a sub-path (GitHub Pages serves the app at /transcript-auditor/): the example
// transcripts must resolve against the page, and nothing the page asks its own origin for may 404.
// Run with E2E_BASE_PATH=/transcript-auditor/ to check a build served under that path.
// Remote hosts (model weights, WASM runtime, publisher media) are blocked to keep this hermetic.
test("example transcripts and assets resolve under the served base path", async ({ page, baseURL }) => {
  await page.route(/huggingface\.co|hf\.co|jsdelivr\.net|nasa\.gov|appdomain\.cloud/, (route) => route.abort());
  const failed: string[] = [];
  page.on("response", (res) => {
    if (res.url().startsWith(baseURL!) && res.status() >= 400) failed.push(`${res.status()} ${res.url()}`);
  });

  await page.goto("./");
  await page.getByRole("button", { name: /see examples/i }).click();
  const transcript = page.waitForResponse((res) => res.url().endsWith("/examples/nasa-crew9.json"));
  await page.getByRole("list").getByRole("button", { name: /^video crew-9 crew news conference/i }).click();
  const res = await transcript;
  expect(res.url()).toBe(new URL("examples/nasa-crew9.json", baseURL!).href);
  expect(res.status()).toBe(200);

  expect(failed).toEqual([]);
});
