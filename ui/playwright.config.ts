import { defineConfig } from "@playwright/test";
import { availableParallelism } from "node:os";
import { launchOptionsWithoutTabRegistration } from "./e2e/edge-tab-registration";

// Windows tests run in Chromium (the installed Edge, which shares its engine with WebView2); macOS in WebKit, the engine of its webview.
const mac = process.platform === "darwin";
// SWITCHYARD_BROWSER=webkit runs the tests in WebKit on any system (on Windows it is a check of the engine only, not of macOS).
const webkit = mac || process.env["SWITCHYARD_BROWSER"] === "webkit";
const channel = process.env["SWITCHYARD_BROWSER_CHANNEL"] ?? "msedge";
// Edge on Windows would leave objects behind in Explorer for every page: see e2e/edge-tab-registration.ts.
const windowsEdge = process.platform === "win32" && !webkit && /^msedge(-|$)/.test(channel);

// A quarter of the logical processors (about half of the cores of a machine with hyper-threading; 6 workers on 12 cores / 24 threads), since each worker
// runs its own backend and browser. Measured on that machine: 12 workers were slower than 6 and made load-sensitive tests fail.
// SWITCHYARD_E2E_WORKERS=1 runs the tests one at a time, for debugging.
const requested = Number(process.env["SWITCHYARD_E2E_WORKERS"]);
const workers = Number.isInteger(requested) && requested >= 1 ? requested : Math.max(1, Math.floor(availableParallelism() / 4));

export default defineConfig({
  ...(windowsEdge ? { globalSetup: "./e2e/edge-tab-registration.ts" } : {}),
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  outputDir: "test-results/results",
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    ...(webkit ? { browserName: "webkit" as const } : { channel }),
    ...(windowsEdge ? { launchOptions: launchOptionsWithoutTabRegistration() } : {}),
    headless: true,
    viewport: { width: 1440, height: 900 },
    // A failed test keeps its trace with the page's snapshots, actions, network and console, and its picture below. The trace records no
    // film of the page: every test paid for that film, about a tenth of the time of the suite, and only a failed one kept it.
    trace: { mode: "retain-on-failure", screenshots: false },
    screenshot: "only-on-failure",
  },
});
