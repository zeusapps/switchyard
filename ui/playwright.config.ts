import { defineConfig } from "@playwright/test";

// Windows tests run in Chromium (the installed Edge, which shares its engine with WebView2); macOS in WebKit, the engine of its webview.
const mac = process.platform === "darwin";
// SWITCHYARD_BROWSER=webkit runs the tests in WebKit on any system (on Windows it is a check of the engine only, not of macOS).
const webkit = mac || process.env["SWITCHYARD_BROWSER"] === "webkit";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  outputDir: "test-results/results",
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    ...(webkit ? { browserName: "webkit" as const } : { channel: process.env["SWITCHYARD_BROWSER_CHANNEL"] ?? "msedge" }),
    headless: true,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
