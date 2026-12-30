import { defineConfig, devices } from "@playwright/test";

// The tests prepare data in local Supabase, like those in Vitest. CI and developers have this file.
process.loadEnvFile(".env.local");

// Port 3000 belongs to `npm run dev`.
const port = 3100;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/browser",
  forbidOnly: Boolean(process.env.CI),
  // A flaky test must fail, not pass on the second try.
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  // Playwright would otherwise add the author's email to reports made in CI.
  captureGitInfo: { commit: false, diff: false },
  use: { ...devices["Desktop Chrome"], baseURL, trace: "retain-on-failure" },
  webServer: {
    // Serves the build that `npm run test:browser` makes just before.
    command: `npm start -- --hostname localhost --port ${port}`,
    url: `${baseURL}/login`,
    reuseExistingServer: false,
  },
});
