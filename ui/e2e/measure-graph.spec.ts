import { test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { start, stop } from "./app";
import { removeFolder } from "./repository";

/**
 * Measures the speed and the memory of the interface on a big repository (decision 13 of the browse-repository-graph change).
 * It asserts nothing about time and only prints numbers, so it is skipped unless SWITCHYARD_MEASURE_REPOSITORY names the
 * repository. See "Measuring the graph" in docs/development.md.
 *
 * The probe MAKES COMMITS in that repository (one empty commit per run), so it must be a disposable clone in the temporary
 * folder. It starts its own backend (--no-window, a disposable data folder) for every run and Chromium only, because the heap
 * is read through the Chrome DevTools protocol.
 */
const repository = process.env["SWITCHYARD_MEASURE_REPOSITORY"];
const runs = Number(process.env["SWITCHYARD_MEASURE_RUNS"] ?? 3);
const SUBJECTS = '[data-testid="graph"] app-graph-row .subject';
const ROW_HEIGHT = 26;
const PAGE_SIZE = 200;

test.describe("measuring the graph", () => {
  test.skip(!repository, "Set SWITCHYARD_MEASURE_REPOSITORY to a disposable clone to measure the interface.");
  test.skip(process.platform === "darwin", "The heap is read through the DevTools protocol, which needs Chromium.");

  test("first rows, an outside commit, a search and the heap", async ({ browser }) => {
    test.setTimeout(30 * 60_000);
    const root = resolve(repository!);
    if (!existsSync(join(root, ".git"))) throw new Error("SWITCHYARD_MEASURE_REPOSITORY is not the top folder of a repository.");
    const temporary = resolve(tmpdir()).toLowerCase();
    if (!root.toLowerCase().startsWith(temporary) && !process.env["SWITCHYARD_MEASURE_ALLOW_OUTSIDE_TEMP"]) {
      throw new Error("The probe makes commits. Use a disposable clone in the temporary folder.");
    }

    const work = mkdtempSync(join(tmpdir(), "switchyard-measure-ui-"));
    const emptyConfig = join(work, "empty.gitconfig");
    writeFileSync(emptyConfig, "");
    const identity = {
      GIT_AUTHOR_NAME: "Measurement Probe",
      GIT_AUTHOR_EMAIL: "measure@example.test",
      GIT_COMMITTER_NAME: "Measurement Probe",
      GIT_COMMITTER_EMAIL: "measure@example.test",
    };
    const commit = (subject: string) =>
      execFileSync("git", ["commit", "--allow-empty", "--no-verify", "--quiet", "-m", subject], {
        cwd: root,
        env: { PATH: process.env["PATH"] ?? "", SystemRoot: process.env["SystemRoot"] ?? "", GIT_CONFIG_GLOBAL: emptyConfig, GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0", ...identity },
      });

    const results: Record<string, number>[] = [];
    try {
      for (let run = 1; run <= runs; run++) {
        const data = join(work, `data-${run}`);
        const backend = await start(data);
        const context = await browser.newContext();
        try {
          const origin = new URL(backend.connectUrl).origin;
          // Sign in and turn pictures of people off before the page loads, as e2e/app.ts does, so that a run never asks Gravatar or GitHub.
          await context.request.get(backend.connectUrl);
          await context.request.put(`${origin}/api/preferences`, { data: { authorPictures: false } });
          const page = await context.newPage();
          await page.goto(`${origin}/`);
          const result: Record<string, number> = {};

          // Resolves with the time at which the document first satisfies the condition. Armed before the action that causes it.
          const arm = (name: string, condition: string) =>
            page.evaluate(
              ([key, source]) => {
                const holder = window as unknown as Record<string, Promise<number>>;
                const holds = new Function(`return (${source})`) as () => boolean;
                holder[key] = new Promise<number>((done) => {
                  const check = () => {
                    if (!holds()) return false;
                    observer.disconnect();
                    done(Date.now());
                    return true;
                  };
                  const observer = new MutationObserver(check);
                  observer.observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
                  check();
                });
              },
              [name, condition],
            );
          const seen = (name: string) => page.evaluate((key) => (window as unknown as Record<string, Promise<number>>)[key], name);

          // First rows: from sending the open request to the first row that has a subject.
          await arm("first", `[...document.querySelectorAll('${SUBJECTS}')].some((element) => element.textContent.trim().length > 0)`);
          const opened = Date.now();
          const response = await page.request.post(`${origin}/api/repositories`, { data: { path: root } });
          if (!response.ok()) throw new Error(`Opening the repository failed: ${await response.text()}`);
          result["First rows (ms)"] = (await seen("first")) - opened;
          await page.getByTestId("graph").locator("app-graph-row .subject").first().waitFor();

          // An outside commit: from launching git to the new subject in the first rows.
          const subject = `measurement ${Date.now()}-${run}`;
          await arm("outside", `[...document.querySelectorAll('${SUBJECTS}')].some((element) => element.textContent.trim() === ${JSON.stringify(subject)})`);
          const committing = Date.now();
          commit(subject);
          result["Outside commit shown (ms)"] = (await seen("outside")) - committing;

          // A search: from the text entered to the result line that is no longer "Searching".
          const graph = page.getByTestId("graph");
          await graph.focus();
          await page.keyboard.press("ControlOrMeta+f");
          const input = page.getByTestId("search-input");
          await input.waitFor();
          await arm("search", `(() => { const text = document.querySelector('[data-testid="search-result"]')?.textContent.trim() ?? ''; return text.length > 0 && text !== 'Searching'; })()`);
          const searching = Date.now();
          await input.fill("fix");
          result["Search shown (ms)"] = (await seen("search")) - searching;
          await page.keyboard.press("Escape");

          // Every page: scroll through the whole history in steps of less than a page, waiting after each step for the rows to fill in.
          const sweep = await graph.evaluate(
            async (element, [height, pageSize]) => {
              const step = Math.floor(pageSize * 0.6) * height;
              const empty = () => [...element.querySelectorAll("app-graph-row:not(.wip) .subject")].filter((subject) => subject.textContent!.trim().length === 0).length;
              let worst = 0;
              let left = 0;
              for (let top = 0; top < element.scrollHeight; top += step) {
                element.scrollTop = top;
                const from = performance.now();
                // The list needs a frame to render the new rows, so the first look comes after one.
                await new Promise((frame) => requestAnimationFrame(() => frame(null)));
                while (empty() > 0 && performance.now() - from < 10_000) await new Promise((later) => setTimeout(later, 5));
                worst = Math.max(worst, performance.now() - from);
                left = empty();
              }
              return { worst, left, height: element.scrollHeight };
            },
            [ROW_HEIGHT, PAGE_SIZE],
          );
          result["Longest wait for filled rows after a scroll step (ms)"] = sweep.worst;
          result["Empty rows left after the last step"] = sweep.left;
          result["Rows in the graph"] = Math.round(sweep.height / ROW_HEIGHT);

          const session = await context.newCDPSession(page);
          await session.send("HeapProfiler.collectGarbage");
          await session.send("HeapProfiler.collectGarbage");
          const heap = await session.send("Runtime.getHeapUsage");
          result["JS heap after reading every page (MB)"] = heap.usedSize / 1024 / 1024;
          results.push(result);
          console.log(`Run ${run}: ${JSON.stringify(result)}`);
        } finally {
          await context.close();
          await stop(backend);
          await removeFolder(data);
        }
      }

      const median = (values: number[]) => {
        const sorted = [...values].sort((a, b) => a - b);
        const middle = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
      };
      const lines = Object.keys(results[0]).map((key) => {
        const values = results.map((result) => result[key]);
        return `${key.padEnd(62)} median ${median(values).toFixed(1).padStart(9)}   min ${Math.min(...values).toFixed(1).padStart(9)}   max ${Math.max(...values).toFixed(1).padStart(9)}`;
      });
      console.log(`\nInterface measurements over ${results.length} runs of ${root}\n${lines.join("\n")}`);
    } finally {
      await removeFolder(work);
    }
  });
});
