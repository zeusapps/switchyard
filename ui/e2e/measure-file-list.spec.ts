import { test, expect } from "./app";
import { Sandbox } from "./repository";

/**
 * Measures the changed files list with many files while an arrow is held (design decision 9 of the operate-by-keyboard change).
 * It prints numbers and asserts only that the run happened, so it is skipped unless SWITCHYARD_MEASURE_FILE_LIST is set. See "The
 * changed files list under a held arrow" in docs/architecture.md.
 */
const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

const FILES = 2000;
/** A held key as a keyboard sends it: the first repeat after a delay, then about 30 a second. */
const DELAY = 500;
const EVERY = 33;
const STEPS = 300;

test("the changed files list with 2,000 files while an arrow is held", async ({ signedIn: page }) => {
  test.skip(!process.env["SWITCHYARD_MEASURE_FILE_LIST"], "Set SWITCHYARD_MEASURE_FILE_LIST to measure.");
  test.setTimeout(10 * 60_000);
  const repo = sandbox.create("measure-list");
  const name = (index: number) => `f${String(index).padStart(4, "0")}.txt`;
  const text = (index: number, changed: boolean) => Array.from({ length: 40 }, (_, line) => `${changed && line === 20 ? "changed" : "line"} ${line} of ${index}`).join("\n") + "\n";
  for (let index = 0; index < FILES; index++) repo.write(name(index), text(index, false));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  for (let index = 0; index < FILES; index++) repo.write(name(index), text(index, true));
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(page.locator("app-graph-row.wip")).toBeVisible({ timeout: 60_000 });
  await page.keyboard.press("ControlOrMeta+" + (process.platform === "darwin" ? "0" : "Backquote"));
  await expect(page.getByTestId("diff-path")).toHaveText(name(0), { timeout: 60_000 });

  // In the page: how long after each arrow the cursor stands on its row, and every file whose diff is shown.
  await page.evaluate((stopText) => {
    const measured = { steps: [] as number[], gaps: [] as number[], shown: [] as string[], stopShown: 0, at: 0, released: 0 };
    (window as unknown as { measured: typeof measured }).measured = measured;
    document.addEventListener("keydown", () => {
      const start = performance.now();
      if (measured.at) measured.gaps.push(start - measured.at);
      measured.at = start;
      // The frame after the one that follows the key has the new cursor drawn.
      requestAnimationFrame(() => setTimeout(() => measured.steps.push(performance.now() - start)));
    }, true);
    document.addEventListener("keyup", () => (measured.released = performance.now()), true);
    new MutationObserver(() => {
      const path = document.querySelector('[data-testid="diff-path"]')?.textContent?.trim();
      if (path && measured.shown.at(-1) !== path) measured.shown.push(path);
      if (!measured.stopShown && document.querySelector('[data-testid="diff-view"]')?.textContent?.includes(stopText)) measured.stopShown = performance.now();
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  }, `changed 20 of ${STEPS}`);

  const asked: { path: string; ended: boolean; dropped: boolean }[] = [];
  page.on("request", (request) => {
    if (!request.url().includes("/changes/diff")) return;
    const entry = { path: new URL(request.url()).searchParams.get("path") ?? "", ended: false, dropped: false };
    asked.push(entry);
    void request.response().then((response) => (entry.ended = !!response), () => (entry.dropped = true));
  });

  await page.keyboard.down("ArrowDown");
  await page.waitForTimeout(DELAY);
  let next = Date.now();
  for (let step = 1; step < STEPS; step++) {
    await page.keyboard.down("ArrowDown");
    next += EVERY;
    const wait = next - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
  }
  const duringHold = { asked: asked.map((entry) => entry.path) };
  await page.keyboard.up("ArrowDown");
  const stop = name(STEPS);
  await expect(page.getByTestId("diff-path")).toHaveText(stop);
  await expect(page.getByTestId("diff-view")).toContainText(`changed 20 of ${STEPS}`);
  // The pause starts with the last arrow; the release of the key follows it.
  const measured = await page.evaluate(() => (window as unknown as { measured: { steps: number[]; gaps: number[]; shown: string[]; at: number; released: number; stopShown: number } }).measured);

  const of = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const at = (share: number) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]);
    return { median: at(0.5), p95: at(0.95), max: at(1) };
  };
  console.log(JSON.stringify({
    files: FILES,
    arrows: STEPS,
    arrowEveryMs: of(measured.gaps.slice(1)),
    arrowToCursorDrawnMs: of(measured.steps),
    askedDuringHold: duringHold.asked,
    askedInAll: asked,
    diffsShown: measured.shown,
    lastArrowToStopShownMs: Math.round(measured.stopShown - measured.at),
    releaseToStopShownMs: Math.round(measured.stopShown - measured.released),
  }, null, 1));
});
