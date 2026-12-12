import type { Page, Request } from "@playwright/test";
import { test, expect } from "./app";

/** Measures actual diff-list and view milestones on the generated repository from scripts/measure-diffs.ps1. */
const repository = process.env["SWITCHYARD_MEASURE_DIFFS_REPOSITORY"];
const runs = Number(process.env["SWITCHYARD_MEASURE_RUNS"] ?? 3);
const listSelector = '[data-testid="file-entry"]';

function commitRow(page: Page, subject: string) {
  return page.getByTestId("graph").locator("app-graph-row", {
    has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }),
  });
}

function markRequest(page: Page, pathname: (path: string) => boolean): () => number {
  let started: number | undefined;
  const listener = (request: Request) => {
    if (started === undefined && pathname(new URL(request.url()).pathname)) started = performance.now();
  };
  page.on("request", listener);
  return () => {
    page.off("request", listener);
    if (started === undefined) throw new Error("The expected diff request was not observed.");
    return performance.now() - started;
  };
}

async function selectCommit(page: Page, subject: string): Promise<void> {
  const row = commitRow(page, subject);
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.getByTestId("subject")).toHaveText(subject);
}

async function closeDiff(page: Page): Promise<void> {
  await page.getByTestId("close-diff").click();
  await expect(page.getByTestId("diff-view")).toHaveCount(0);
}

async function listToFirstEntry(page: Page, repositoryId: string, subject: string): Promise<number> {
  const elapsed = markRequest(page, (path) => path === `/api/repositories/${repositoryId}/changes`);
  await selectCommit(page, subject);
  await expect(page.locator(listSelector).first().getByTestId("file-name")).toBeVisible();
  return elapsed();
}

async function openFileAndMeasure(page: Page, repositoryId: string, path: string): Promise<{ firstLineMs: number; highlightedMs: number }> {
  const entry = page.locator(listSelector).filter({ has: page.getByTestId("file-name").getByText(path, { exact: true }) });
  await expect(entry).toBeVisible();
  const elapsed = markRequest(page, (requestPath) => requestPath === `/api/repositories/${repositoryId}/changes/diff`);
  await entry.click();
  await expect(page.getByTestId("diff-line").first()).toBeVisible();
  const firstLineMs = elapsed();
  await expect(page.getByTestId("diff-line").locator('.token[style*="--token-light"]').first()).toBeVisible();
  return { firstLineMs, highlightedMs: elapsed() };
}

async function openFileToFirstLine(page: Page, repositoryId: string, path: string): Promise<number> {
  const entry = page.locator(listSelector).filter({ has: page.getByTestId("file-name").getByText(path, { exact: true }) });
  await expect(entry).toBeVisible();
  const elapsed = markRequest(page, (requestPath) => requestPath === `/api/repositories/${repositoryId}/changes/diff`);
  await entry.click();
  await expect(page.getByTestId("diff-line").first()).toBeVisible();
  return elapsed();
}

async function scrollWholeFile(page: Page): Promise<{ elapsedMs: number; maxEmptyRows: number; bottomEmptyRows: number; bottomLine: number }> {
  await page.getByTestId("whole-file").check();
  const viewport = page.getByTestId("diff-viewport");
  await expect(viewport).toBeVisible();
  return viewport.evaluate(async (element) => {
    const visibleState = () => {
      const bounds = element.getBoundingClientRect();
      const rows = [...element.querySelectorAll<HTMLElement>(".diff-row")].filter((row) => {
        const rect = row.getBoundingClientRect();
        return rect.bottom > bounds.top && rect.top < bounds.bottom;
      });
      const empty = rows.filter((row) => {
        const line = row.querySelector<HTMLElement>('[data-testid="diff-line"]');
        return !line || line.textContent?.trim().length === 0;
      }).length;
      const numbers = rows.flatMap((row) =>
        [...row.querySelectorAll<HTMLElement>('[data-testid="diff-line"]')].flatMap((line) => [line.dataset["oldLine"], line.dataset["newLine"]]),
      ).filter((value): value is string => !!value).map(Number);
      const rowIndex = (row: HTMLElement) => Math.round((row.getBoundingClientRect().top - bounds.top + element.scrollTop) / 26);
      return {
        empty,
        visibleRows: rows.length,
        firstRowIndex: rows.length ? rowIndex(rows[0]) : -1,
        lastRowIndex: rows.length ? rowIndex(rows[rows.length - 1]) : -1,
        bottomLine: numbers.length > 0 ? Math.max(...numbers) : 0,
      };
    };
    const settle = () => new Promise<{ waitMs: number; empty: number; bottomLine: number }>((resolve, reject) => {
      const started = performance.now();
      let stable = 0;
      let prior = "";
      const sample = () => {
        const state = visibleState();
        // Wait for the virtual row range to stop moving. Line numbers are not row indices in unified diffs:
        // a removed/added pair shifts the rendered row index while preserving the new-side line number.
        const range = `${state.firstRowIndex}:${state.lastRowIndex}:${state.visibleRows}`;
        stable = state.visibleRows > 0 && range === prior ? stable + 1 : 0;
        prior = range;
        if (stable >= 2) resolve({ waitMs: performance.now() - started, empty: state.empty, bottomLine: state.bottomLine });
        else if (performance.now() - started > 5000) {
          reject(new Error(`Timed out settling virtual diff rows at scrollTop=${element.scrollTop}, scrollHeight=${element.scrollHeight}, rows=${state.visibleRows}, range=${range}, bottomLine=${state.bottomLine}`));
        } else requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });

    const started = performance.now();
    const step = Math.max(element.clientHeight, 26 * 100);
    const bottom = Math.max(0, element.scrollHeight - element.clientHeight);
    let maxWait = 0;
    let maxEmptyRows = 0;
    let bottomEmptyRows = 0;
    let bottomLine = 0;
    for (let top = 0; top < bottom; top += step) {
      element.scrollTop = top;
      const state = await settle();
      maxWait = Math.max(maxWait, state.waitMs);
      maxEmptyRows = Math.max(maxEmptyRows, state.empty);
    }
    element.scrollTop = bottom;
    const last = await settle();
    maxWait = Math.max(maxWait, last.waitMs);
    maxEmptyRows = Math.max(maxEmptyRows, last.empty);
    bottomEmptyRows = last.empty;
    bottomLine = last.bottomLine;
    return { elapsedMs: performance.now() - started, maxWaitMs: maxWait, maxEmptyRows, bottomEmptyRows, bottomLine };
  });
}

test.describe("measuring diffs", () => {
      test.skip(!repository, "The measurement script sets SWITCHYARD_MEASURE_DIFFS_REPOSITORY to a generated disposable repository.");

  test("5,000-file lists, 10,000-line highlighting, 100,000-line scrolling and the large-file gate", async ({ openApp }) => {
    test.setTimeout(30 * 60_000);
    const results: Record<string, number>[] = [];

    for (let run = 1; run <= runs; run++) {
      const page = await openApp();
      let repositoryId: string | undefined;
      try {
        const openedResponse = await page.request.post("/api/repositories", { data: { path: repository } });
        expect(openedResponse.ok()).toBe(true);
        const opened = (await openedResponse.json()) as { id: string; outcome: string };
        expect(opened.outcome).toBe("opened");
        repositoryId = opened.id;

        await expect(commitRow(page, "Modify 100000-line file")).toBeVisible();
        const measurements: Record<string, number> = {};
        measurements["Add 5,000-file list to first entry (ms)"] = await listToFirstEntry(page, opened.id, "Add 5000 files");
        measurements["Modify 5,000-file list to first entry (ms)"] = await listToFirstEntry(page, opened.id, "Modify 5000 files");

        await selectCommit(page, "Modify 10000-line C# file");
        const csharp = await openFileAndMeasure(page, opened.id, "Benchmark.cs");
        measurements["10,000-line C# diff to first line (ms)"] = csharp.firstLineMs;
        measurements["10,000-line C# diff to highlighting complete (ms)"] = csharp.highlightedMs;

        await closeDiff(page);
        await selectCommit(page, "Modify 100000-line file");
        await expect(page.locator(listSelector).first()).toBeVisible();
        measurements["100,000-line diff to first line (ms)"] = await openFileToFirstLine(page, opened.id, "Scroll.txt");
        const scroll = await scrollWholeFile(page);
        measurements["100,000-line whole-file scroll top-to-bottom (ms)"] = scroll.elapsedMs;
        measurements["100,000-line max empty visible rows at a settled scroll stop"] = scroll.maxEmptyRows;
        measurements["100,000-line empty visible rows at the bottom"] = scroll.bottomEmptyRows;
        measurements["Highest line visible after bottom scroll"] = scroll.bottomLine;
        expect(scroll.bottomLine).toBeGreaterThanOrEqual(100000);

        await closeDiff(page);
        await selectCommit(page, "Modify 6 MiB generated file");
        const largeEntry = page.locator(listSelector).filter({ has: page.getByTestId("file-name").getByText("Generated.js", { exact: true }) });
        await expect(largeEntry).toBeVisible();
        const largeGate = markRequest(page, (path) => path === `/api/repositories/${opened.id}/changes/diff`);
        await largeEntry.click();
        await expect(page.getByTestId("diff-special")).toContainText("too large");
        await expect(page.getByTestId("show-anyway")).toBeVisible();
        measurements["6 MiB file diff request to size gate (ms)"] = largeGate();
        results.push(measurements);
        console.log(`Run ${run}: ${JSON.stringify(measurements)}`);
      } finally {
        if (repositoryId) await page.request.delete(`/api/repositories/${repositoryId}`);
        await page.close();
      }
    }

    const median = (values: number[]) => {
      const sorted = [...values].sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    };
    const lines = Object.keys(results[0]).map((key) => {
      const values = results.map((result) => result[key]);
      return `${key.padEnd(66)} median ${median(values).toFixed(1).padStart(9)}   min ${Math.min(...values).toFixed(1).padStart(9)}   max ${Math.max(...values).toFixed(1).padStart(9)}`;
    });
    console.log(`\nDiff measurements over ${results.length} runs of generated repository ${repository}\n${lines.join("\n")}`);
  });
});
