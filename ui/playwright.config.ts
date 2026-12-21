import { defineConfig } from "@playwright/test";
import { availableParallelism } from "node:os";

// Windows tests run in Chromium (the installed Edge, which shares its engine with WebView2); macOS in WebKit, the engine of its webview.
const mac = process.platform === "darwin";
// SWITCHYARD_BROWSER=webkit runs the tests in WebKit on any system (on Windows it is a check of the engine only, not of macOS).
const webkit = mac || process.env["SWITCHYARD_BROWSER"] === "webkit";

// A quarter of the logical processors (about half of the cores of a machine with hyper-threading; 6 workers on 12 cores / 24 threads), since each worker
// runs its own backend and browser. Measured on that machine: 12 workers were slower than 6 and made load-sensitive tests fail.
// SWITCHYARD_E2E_WORKERS=1 runs the tests one at a time, for debugging.
const requested = Number(process.env["SWITCHYARD_E2E_WORKERS"]);
const workers = Number.isInteger(requested) && requested >= 1 ? requested : Math.max(1, Math.floor(availableParallelism() / 4));

// SWITCHYARD_E2E_RETRIES is set only by the Validate workflow (1), so that a spec that depends on the speed of the hosted machine does not fail the run
// by itself; a spec that passes only on its retry is listed in the job summary. Local runs and QA keep 0, so they see such specs fail.
// Roadmap step 8d (reliable-browser-tests) removes the variable from the workflow.
const requestedRetries = Number(process.env["SWITCHYARD_E2E_RETRIES"]);
const retries = Number.isInteger(requestedRetries) && requestedRetries >= 1 ? requestedRetries : 0;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers,
  retries,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  outputDir: "test-results/results",
  reporter: [["list"], ["html", { open: "never" }], ...(retries > 0 ? [["./e2e/flaky-reporter.ts"] as [string]] : [])],
  use: {
    ...(webkit ? { browserName: "webkit" as const } : { channel: process.env["SWITCHYARD_BROWSER_CHANNEL"] ?? "msedge" }),
    headless: true,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
