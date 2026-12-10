import { defineConfig } from "@playwright/test";

// E2E_BASE_PATH mirrors the Vite BASE_PATH: set it (e.g. /transcript-auditor/) to run the
// same tests against a build served under a sub-path, as on GitHub Pages.
const basePath = process.env.E2E_BASE_PATH ?? "/";
const withTrailingSlash = basePath.endsWith("/") ? basePath : basePath + "/";

export default defineConfig({
  testDir: "e2e",
  webServer: {
    command: "npm run build && npm run preview -- --port 4173",
    port: 4173,
    reuseExistingServer: !process.env.CI,
    env: { ...(process.env as Record<string, string>), BASE_PATH: withTrailingSlash },
  },
  use: { baseURL: "http://localhost:4173" + withTrailingSlash },
});
