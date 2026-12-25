import { defineConfig } from "@playwright/test";

// Tests the exported site with its real headers. Build first: npm run build.
// SHOEBOX_URL points the tests at a server that is already running.
const port = Number(process.env.SHOEBOX_PORT ?? 4173);
const baseURL = process.env.SHOEBOX_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests",
  testMatch: ["privacy/**/*.spec.ts", "e2e/**/*.spec.ts"],
  outputDir: "test-results",
  timeout: 90_000,
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  // Installed Chrome, because Playwright's own Chromium cannot make an MP4.
  use: { baseURL, channel: "chrome", trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: process.env.SHOEBOX_URL
    ? undefined
    : { command: `node scripts/serve-out.mjs ${port}`, url: baseURL, reuseExistingServer: true },
});
