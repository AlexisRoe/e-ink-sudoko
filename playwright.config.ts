import { defineConfig, devices } from "@playwright/test";

/** Port of the local preview server the end-to-end tests run against (localhost only). */
const PORT = 4173;

/**
 * Set by CI, which builds once in the build job and hands `dist/` to the end-to-end job. Locally the
 * tests build first, so they always run against the current code.
 */
const PREBUILT = process.env.E2E_PREBUILT === "1";

/** Serves the production build; builds it first unless a build was provided. */
const PREVIEW = `npx vite preview --host localhost --port ${PORT} --strictPort`;

/**
 * End-to-end tests against the production build (service worker, CSP and Trusted Types included),
 * in a portrait tablet viewport like the e-ink devices the app targets.
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  // The update test edits dist/sw.js; other tests must not run against the server meanwhile.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  // In CI: failures as annotations on the pull request, plus an HTML report kept with the traces.
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  timeout: 120_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    serviceWorkers: "allow",
    viewport: { width: 824, height: 1100 },
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 824, height: 1100 } },
    },
  ],
  webServer: {
    command: PREBUILT ? PREVIEW : `npm run build && ${PREVIEW}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
