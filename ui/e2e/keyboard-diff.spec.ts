import type { Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, keycaps, scrollSettled } from "./app";
import { keyOf } from "./keys";
import { Sandbox, type Repo } from "./repository";

/**
 * The diff by keys alone: read change by change across files, stage a part of a file and a whole file, and switch the views with
 * the place kept. Once the repository is open, no test here touches the mouse.
 */
const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

const mac = process.platform === "darwin";
/** The direct key of a panel: Alt with a digit, Cmd with it on a Mac. */
const panel = (digit: number) => `${mac ? "Meta" : "Alt"}+${digit}`;
/** A picture of one pixel, which git takes for a binary file. */
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const list = (page: Page) => page.getByTestId("file-list");
const viewport = (page: Page) => page.getByTestId("diff-viewport");
const diffPath = (page: Page) => page.getByTestId("diff-path");
const cursorName = (page: Page) => page.locator('[data-testid="file-list"] .row.cursor [data-testid="file-name"]');
/** The text of the line at the cursor of the diff: of a change, its removed line comes first. */
const cursorLine = (page: Page) => page.locator('[data-testid="diff-viewport"] .cursor-line [data-testid="diff-line"]').last();
/** Once the row of the uncommitted changes is there: before the status has arrived the key only says that the repository is being read. */
async function goToChanges(page: Page) {
  await expect(page.getByTestId("graph").locator("app-graph-row.wip")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+" + (mac ? "0" : "Backquote"));
}
const next = (page: Page) => page.keyboard.press("ControlOrMeta+ArrowDown");
const previous = (page: Page) => page.keyboard.press("ControlOrMeta+ArrowUp");

const numbered = (count: number, changed: number[] = [], word = "changed") =>
  Array.from({ length: count }, (_, index) => (changed.includes(index) ? `${word} ${index}` : `line ${index}`)).join("\n") + "\n";

async function open(page: Page, repo: Repo, commits: number) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(page.getByTestId("graph").locator("app-graph-row:not(.wip)")).toHaveCount(commits);
}

const cached = (repo: Repo, file: string) => repo.git("show", `:${file}`);

test("a commit is read change by change across its files, with a picture as one stop", async ({ signedIn: page }) => {
  const repo = sandbox.create("read-commit");
  repo.write("a.txt", numbered(200));
  repo.write("c.txt", numbered(40));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  repo.write("a.txt", numbered(200, [10, 150]));
  writeFileSync(join(repo.path, "b.png"), PIXEL);
  repo.write("c.txt", numbered(40, [5]));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Change three files");
  await open(page, repo, 2);

  await page.keyboard.press(panel(2));
  await expect(page.getByTestId("graph")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(page.getByTestId("subject")).toHaveText("Change three files");
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeFocused();
  await expect(diffPath(page)).toHaveText("a.txt");

  // From the list.
  await next(page);
  await expect(cursorLine(page)).toHaveText("line 10");
  await next(page);
  await expect(cursorLine(page)).toHaveText("line 150");
  await expect(cursorLine(page)).toBeInViewport();
  await expect(list(page)).toBeFocused();
  await next(page);
  await expect(diffPath(page)).toHaveText("b.png");
  await expect(cursorName(page)).toHaveText("b.png");
  await expect(page.getByTestId("diff-special")).toContainText("Binary file");
  await next(page);
  await expect(diffPath(page)).toHaveText("c.txt");
  await expect(cursorName(page)).toHaveText("c.txt");
  await expect(cursorLine(page)).toHaveText("line 5");
  await next(page);
  await expect(page.getByRole("status").filter({ hasText: "There are no more changes." })).toBeVisible();

  // Back, from inside the diff: into the picture, which scrolls and takes the focus too.
  await page.keyboard.press("Enter");
  await expect(viewport(page)).toBeFocused();
  await previous(page);
  await expect(diffPath(page)).toHaveText("b.png");
  await expect(page.getByTestId("diff-special")).toBeFocused();
  await previous(page);
  await expect(diffPath(page)).toHaveText("a.txt");
  await expect(cursorLine(page)).toHaveText("line 150");
  await expect(viewport(page)).toBeFocused();
  await expect(cursorName(page)).toHaveText("a.txt");

  // A diff without lines to choose scrolls by the keys, and its lines cannot be staged.
  await page.keyboard.press("Home");
  await expect.poll(() => viewport(page).evaluate((element) => element.scrollTop)).toBe(0);
  await page.keyboard.press("PageDown");
  await expect.poll(() => viewport(page).evaluate((element) => element.scrollTop)).toBeGreaterThanOrEqual(0);
  await page.keyboard.press("Space");
  await expect(page.getByRole("status").filter({ hasText: "Open the uncommitted changes to stage." })).toBeVisible();

  // The whole file, with the change that was in view still in view, and kept for the next file.
  await previous(page);
  await next(page);
  await expect(cursorLine(page)).toHaveText("line 150");
  await page.keyboard.press("f");
  await expect(page.getByTestId("whole-file")).toBeChecked();
  await expect(cursorLine(page)).toHaveText("line 150");
  await expect(cursorLine(page)).toBeInViewport();
  await expect.poll(() => viewport(page).evaluate((element) => element.scrollHeight)).toBeGreaterThan(3000);
  await page.keyboard.press("PageUp");
  await expect.poll(() => viewport(page).evaluate((element) => element.scrollTop)).toBeLessThan(2800);
  // WebKit scrolls a page by a key over time, and a key pressed while it still scrolls can lose against that scroll.
  await scrollSettled(viewport(page));
  await page.keyboard.press("Home");
  await expect.poll(() => viewport(page).evaluate((element) => element.scrollTop)).toBe(0);
  await page.keyboard.press("End");
  await expect(page.getByText("line 199", { exact: true }).first()).toBeVisible();
  await page.keyboard.press("f");
  await expect(page.getByTestId("whole-file")).not.toBeChecked();
  await page.keyboard.press("f");
  await expect(page.getByTestId("whole-file")).toBeChecked();

  // Side by side.
  await page.keyboard.press("v");
  await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", "sideBySide");
  await expect(viewport(page)).toBeFocused();
  await page.keyboard.press("Alt+ArrowDown");
  // The next file is read before the key for the one after it.
  await expect(diffPath(page)).toHaveText("b.png");
  await expect(page.getByTestId("diff-special")).toBeFocused();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(diffPath(page)).toHaveText("c.txt");
  await expect(viewport(page)).toBeFocused();
  await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", "sideBySide");
  await expect(page.getByTestId("whole-file")).toBeChecked();
  await page.keyboard.press("v");
  await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", "unified");
  await expect(viewport(page)).toBeFocused();
  await page.keyboard.press("f");

  // Tree or flat list: the cursor stays on the file.
  await page.keyboard.press(panel(3));
  await expect(cursorName(page)).toHaveText("c.txt");
  await page.keyboard.press("t");
  await expect(page.getByTestId("mode-tree")).toHaveAttribute("aria-pressed", "true");
  await expect(cursorName(page)).toHaveText("c.txt");
  await expect(list(page)).toBeFocused();
  await page.keyboard.press("t");
  await expect(page.getByTestId("mode-path")).toHaveAttribute("aria-pressed", "true");
  await expect(cursorName(page)).toHaveText("c.txt");
});

/** How far the middle of some lines of the diff is below the middle of its view, in rows. */
const offMiddle = async (page: Page, first: string, last: string) => {
  const box = async (text: string) => (await page.locator('[data-testid="diff-viewport"] [data-testid="diff-line"]').getByText(text, { exact: true }).boundingBox())!;
  const [from, to, view] = [await box(first), await box(last), (await viewport(page).boundingBox())!];
  return ((from.y + to.y + to.height) / 2 - (view.y + view.height / 2)) / 20;
};
const scrollTop = (page: Page) => viewport(page).evaluate((element) => element.scrollTop);

test("a step shows its change in the middle, a tall one from its header, and keys scroll the diff from the list", async ({ signedIn: page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const repo = sandbox.create("step-middle");
  const base = Array.from({ length: 400 }, (_, index) => `line ${index}`);
  repo.write("a.txt", base.join("\n") + "\n");
  repo.write("b.txt", "other\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  const added = (word: string, count: number) => Array.from({ length: count }, (_, index) => `${word} ${index}`);
  // A change that gives the view something above the next one, five lines far down, a change several times as tall as the view,
  // then one line, and a last change that gives the view something below that line. Spliced from the end.
  const changed = [...base];
  changed.splice(390, 0, ...added("after", 20));
  changed.splice(350, 0, "last");
  changed.splice(220, 0, ...added("tall", 66));
  changed.splice(100, 0, ...added("small", 5));
  changed.splice(10, 0, ...added("early", 20));
  repo.write("a.txt", changed.join("\n") + "\n");
  repo.write("b.txt", "another\n");
  await open(page, repo, 1);
  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.txt");
  await expect(list(page)).toBeFocused();
  const height = await viewport(page).evaluate((element) => element.clientHeight);
  // The tall change is about three times as tall as the view.
  expect(66 * 20 / height).toBeGreaterThan(2.5);
  expect(66 * 20 / height).toBeLessThan(3.2);

  // A change in the middle, with unchanged lines above and below.
  await next(page);
  await expect(cursorLine(page)).toHaveText("early 0");
  await next(page);
  await expect(cursorLine(page)).toHaveText("small 0");
  await expect.poll(async () => Math.abs(await offMiddle(page, "small 0", "small 4"))).toBeLessThanOrEqual(1);
  await expect(viewport(page).getByText("line 99", { exact: true })).toBeInViewport();
  await expect(viewport(page).getByText("line 100", { exact: true })).toBeInViewport();

  // More context around a small change.
  const centred = await scrollTop(page);
  await page.keyboard.press("ControlOrMeta+Shift+ArrowUp");
  await expect.poll(() => scrollTop(page)).toBe(centred - Math.floor(height / 2));
  await expect(viewport(page).getByText("early 19", { exact: true })).toBeInViewport();
  await expect(cursorName(page)).toHaveText("a.txt");
  await expect(list(page)).toBeFocused();

  // A tall change: from its header, read by the scroll key, and the step goes to the change after it.
  await next(page);
  await expect(cursorLine(page)).toHaveText("tall 0");
  await expect(viewport(page).getByText("tall 0", { exact: true })).toBeInViewport();
  await expect(viewport(page).getByText("line 219", { exact: true })).toBeInViewport();
  const top = (await viewport(page).getByText("tall 0", { exact: true }).boundingBox())!.y - (await viewport(page).boundingBox())!.y;
  // Above the first changed line stand the header of the change and three unchanged lines.
  expect(top).toBeGreaterThanOrEqual(4 * 20);
  expect(top).toBeLessThan(5 * 20);
  await expect(viewport(page).locator('[data-testid="diff-hunk"].current')).toBeInViewport();
  // Five half views reach the end also where the row of the diff's options wraps and leaves the view one row less.
  for (let stroke = 0; stroke < 5; stroke++) await page.keyboard.press("ControlOrMeta+Shift+ArrowDown");
  await expect(viewport(page).getByText("tall 65", { exact: true })).toBeInViewport();
  await expect(cursorName(page)).toHaveText("a.txt");
  await expect(list(page)).toBeFocused();
  await next(page);
  await expect(cursorLine(page)).toHaveText("last");
  await expect.poll(async () => Math.abs(await offMiddle(page, "last", "last"))).toBeLessThanOrEqual(1);
  await expect(diffPath(page)).toHaveText("a.txt");
});

test("a step shows a rendered passage that is taller than the view from its top", async ({ signedIn: page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const repo = sandbox.create("step-passage");
  const block = (word: string) => ["# Title", "", "```", ...Array.from({ length: 60 }, (_, index) => `${word} ${index}`), "```", "", "The end.", ""].join("\n");
  repo.write("a.md", "Start.\n\n" + block("old"));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  repo.write("a.md", "Begin.\n\n" + block("new"));
  await open(page, repo, 1);
  await goToChanges(page);
  const rendered = page.getByTestId("markdown-document");
  await expect(page.getByTestId("markdown-change-count")).toHaveText("1 of 2");
  await next(page);
  await expect(page.getByTestId("markdown-change-count")).toHaveText("2 of 2");
  const passage = rendered.locator('[aria-current="location"]').first();
  expect((await passage.boundingBox())!.height).toBeGreaterThan((await rendered.boundingBox())!.height);
  await expect.poll(async () => Math.abs((await passage.boundingBox())!.y - (await rendered.boundingBox())!.y)).toBeLessThanOrEqual(2);
});

test("each step from the changed files list marks its change, which is on the screen already", async ({ signedIn: page }) => {
  const repo = sandbox.create("step-marks");
  for (const file of ["a.ts", "b.ts"]) repo.write(file, numbered(40));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  repo.write("a.ts", numbered(40, [5, 15, 25]));
  repo.write("b.ts", numbered(40, [8]));
  await open(page, repo, 1);
  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.ts");
  await expect(list(page)).toBeFocused();

  const marked = page.locator('[data-testid="diff-viewport"] .unified-line.cursor-line');
  for (const line of ["line 5", "line 15", "line 25"]) {
    await next(page);
    await expect(cursorLine(page)).toHaveText(line);
    await expect(marked.first()).toHaveCSS("outline-style", "solid");
    await expect(diffPath(page)).toHaveText("a.ts");
  }
  // The keys of a change run in the diff only, so their badges stay hidden.
  await expect(page.locator('[data-testid="hunk-stage"] app-key-hint').filter({ visible: true })).toHaveCount(0);
  await expect(list(page)).toBeFocused();
  await next(page);
  await expect(diffPath(page)).toHaveText("b.ts");
  await expect(cursorLine(page)).toHaveText("line 8");
  await expect(marked.first()).toHaveCSS("outline-style", "solid");
});

test("a part of a file is staged by keys, and then the whole file with the next one shown", async ({ signedIn: page }) => {
  const repo = sandbox.create("stage-parts");
  for (const file of ["a.txt", "b.txt", "c.txt"]) repo.write(file, numbered(40));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  repo.write("a.txt", numbered(40, [5, 30]));
  repo.write("b.txt", numbered(40, [2]));
  repo.write("c.txt", numbered(40, [8]));
  await open(page, repo, 1);

  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.txt");
  await page.keyboard.press("Enter");
  await expect(viewport(page)).toBeFocused();
  await expect(cursorLine(page)).toHaveText("line 5");

  // The badges are on the buttons of the change at the cursor, and show while the diff has the keyboard.
  const badge = page.locator('[data-testid="hunk-stage"] app-key-hint').filter({ visible: true });
  await expect(badge).toHaveCount(1);
  await expect(badge).toBeVisible();
  await expect(keycaps(badge)).toHaveAttribute("aria-label", "Shift+Space");
  // Every hunk keeps the room of the badges, so no button moves when the cursor goes to another change or a press takes the keyboard.
  const buttons = page.getByTestId("hunk-stage");
  const places = async () => (await Promise.all((await buttons.all()).map((button) => button.boundingBox()))).map((box) => [box!.x, box!.width]);
  const before = await places();
  expect(before[0]).toEqual(before[1]);
  // The cursor's line and its change are marked while the diff has the keyboard, and not without it.
  const marked = page.locator('[data-testid="diff-viewport"] .unified-line.cursor-line').first();
  const header = page.locator('[data-testid="diff-viewport"] .hunk-row.current');
  await expect(marked).toHaveCSS("outline-style", "solid");
  await expect(header).not.toHaveCSS("box-shadow", "none");
  await page.keyboard.press("ArrowLeft");
  await expect(list(page)).toBeFocused();
  await expect(marked).toHaveCSS("outline-style", "none");
  await expect(header).toHaveCSS("box-shadow", "none");
  await page.keyboard.press("Enter");
  await expect(viewport(page)).toBeFocused();
  const box = (await buttons.first().boundingBox())!;
  await page.mouse.move(box.x + 3, box.y + box.height / 2);
  await page.mouse.down();
  expect(await buttons.first().boundingBox()).toEqual(box);
  expect(await places()).toEqual(before);
  // Let go elsewhere: this is a look at the buttons, not a press of one.
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(viewport(page)).toBeFocused();

  // One change of two, by one stroke; the cursor goes on to the other.
  await page.keyboard.press("Shift+Space");
  await expect(page.getByTestId("diff-hunk")).toHaveCount(1);
  expect(cached(repo, "a.txt")).toBe(numbered(40, [5]));
  await expect(cursorLine(page)).toHaveText("line 30");
  await expect(viewport(page)).toBeFocused();

  // Chosen lines: the added one alone.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  await expect(page.getByTestId("choice-count")).toHaveText("1 line chosen");
  await page.keyboard.press("Shift+Space");
  await expect(page.getByTestId("choice-count")).toHaveCount(0);
  await expect.poll(() => cached(repo, "a.txt")).toContain("line 30\nchanged 30\n");
  // The removed line is left, with the cursor on it.
  await expect(cursorLine(page)).toHaveText("line 30");

  // Discard asks first; Escape leaves everything.
  await page.keyboard.press(keyOf("discard-cursor"));
  await expect(page.getByTestId("confirmation")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewport(page)).toBeFocused();

  // The last change of the file is staged: the next file shows, with the focus still in the diff.
  await page.keyboard.press("Shift+Space");
  await expect(diffPath(page)).toHaveText("b.txt");
  await expect(viewport(page)).toBeFocused();
  await expect(cursorName(page)).toHaveText("b.txt");
  await expect(cursorLine(page)).toHaveText("line 2");
  expect(cached(repo, "a.txt")).toBe(numbered(40, [5, 30]));

  // The whole file from inside the diff, by the key of the list.
  await page.keyboard.press("Space");
  await expect(diffPath(page)).toHaveText("c.txt");
  await expect(viewport(page)).toBeFocused();
  await expect(cursorLine(page)).toHaveText("line 8");
  expect(cached(repo, "b.txt")).toBe(numbered(40, [2]));

  // In a staged diff the same key unstages.
  await page.keyboard.press("Space");
  await expect(page.getByTestId("diff-target")).toHaveText("Index against HEAD");
  await expect.poll(() => cached(repo, "c.txt")).toBe(numbered(40, [8]));
});

for (const from of ["diff", "list"]) {
  test(`from the ${from}, Next file and then Space with no wait stage the next file, which the page shows`, async ({ signedIn: page }) => {
    const repo = sandbox.create(`next-then-stage-${from}`);
    for (const file of ["a.txt", "b.txt"]) repo.write(file, numbered(40));
    repo.git("add", "--all");
    repo.git("commit", "--quiet", "--message", "Start");
    for (const file of ["a.txt", "b.txt"]) repo.write(file, numbered(40, [5]));
    await open(page, repo, 1);

    await goToChanges(page);
    await expect(diffPath(page)).toHaveText("a.txt");
    await expect(list(page)).toBeFocused();
    await expect(viewport(page).getByText("changed 5", { exact: true })).toBeVisible();
    if (from === "diff") {
      await page.keyboard.press("Enter");
      await expect(viewport(page)).toBeFocused();
      await expect(cursorLine(page)).toHaveText("line 5");
    }
    // What the page shows at the moment the write is sent: nothing is staged that is not shown.
    await page.evaluate(() => {
      const send = window.fetch;
      window.fetch = (input, init) => {
        if (String(input).endsWith("/stage")) document.body.dataset["shownAtStage"] = document.querySelector('[data-testid="diff-path"]')!.textContent!.trim();
        return send(input, init);
      };
    });

    // Both keys in one task of the page, so that it draws nothing between them. A press by the test's driver leaves it time to.
    await page.evaluate(() => {
      for (const [key, code, altKey] of [["ArrowDown", "ArrowDown", true], [" ", "Space", false]] as const) {
        document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, code, altKey, bubbles: true, cancelable: true }));
      }
    });
    await expect.poll(() => repo.git("diff", "--cached", "--name-only")).not.toBe("");
    expect(repo.git("diff", "--cached", "--name-only").trim()).toBe("b.txt");
    await expect(page.locator("body")).toHaveAttribute("data-shown-at-stage", "b.txt");
  });
}

test("discarding the last change leaves the focus in the history", async ({ signedIn: page }) => {
  const repo = sandbox.create("discard-last");
  repo.write("a.txt", numbered(10));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  repo.write("a.txt", numbered(10, [3]));
  await open(page, repo, 1);

  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.txt");
  await page.keyboard.press("Enter");
  await expect(viewport(page)).toBeFocused();
  // The first stroke only marks a change until the diff has its cursor.
  await expect(cursorLine(page)).toHaveText("line 3");
  await page.keyboard.press(keyOf("discard-cursor"));
  await expect(page.getByTestId("confirmation-cancel")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("graph")).toBeFocused();
  expect(repo.git("status", "--porcelain")).toBe("");
});

test("a Markdown file is switched between rendered and source with the focus and the choice kept", async ({ signedIn: page }) => {
  const repo = sandbox.create("markdown-keys");
  const document = (word: string) => [`# Title`, ``, `First says ${word}.`, ``, ...Array.from({ length: 40 }, (_, index) => `Filler ${index}.\n`), `Second says ${word}.`, ``].join("\n");
  repo.write("a.md", document("one"));
  repo.write("b.md", document("one"));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  repo.write("a.md", document("two"));
  repo.write("b.md", document("two"));
  await open(page, repo, 1);

  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.md");
  await page.keyboard.press("Enter");
  const rendered = page.getByTestId("markdown-document");
  await expect(rendered).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect.poll(() => rendered.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  // A key pressed while the page still scrolls can lose against that scroll.
  await scrollSettled(rendered);
  await page.keyboard.press("Home");
  await expect.poll(() => rendered.evaluate((element) => element.scrollTop)).toBe(0);
  await next(page);
  await expect(page.getByTestId("markdown-change-count")).toHaveText("2 of 2");
  await page.keyboard.press("Shift+Space");
  await expect(page.getByRole("status").filter({ hasText: "Lines can be chosen in the Source view." })).toBeVisible();

  await expect(page.getByTestId("markdown-change-count")).toHaveText("2 of 2");
  await page.keyboard.press("m");
  await expect(viewport(page)).toBeFocused();
  // The cursor is on the passage that was read, so that one more step leaves the file.
  await expect(cursorLine(page)).toHaveText("Second says two.");
  await next(page);
  await expect(diffPath(page)).toHaveText("b.md");
  await expect(viewport(page)).toBeFocused();
  await page.keyboard.press("m");
  await expect(rendered).toBeFocused();
});

test("the hunk buttons are whole in a narrow diff, without badges, and keep them where there is room", async ({ signedIn: page }) => {
  const repo = sandbox.create("narrow-hunk");
  repo.write("a.txt", numbered(40));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  repo.write("a.txt", numbered(40, [12, 30]));
  await open(page, repo, 1);
  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.txt");
  await page.keyboard.press("Enter");
  await expect(viewport(page)).toBeFocused();

  const hunk = page.getByTestId("diff-hunk").first();
  const badges = hunk.locator("app-key-hint");
  for (const [width, roomy] of [[800, false], [950, false], [1000, false], [1100, true], [1440, true]] as const) {
    await page.setViewportSize({ width, height: 900 });
    for (const id of ["hunk-stage", "hunk-discard"]) {
      // The whole button is inside the diff.
      await expect.poll(async () => {
        const [button, view] = [(await hunk.getByTestId(id).boundingBox())!, (await viewport(page).boundingBox())!];
        return button.x >= view.x && button.x + button.width <= view.x + view.width;
      }, { message: `${id} at ${width} px` }).toBe(true);
    }
    await expect(badges.filter({ visible: true }), `badges at ${width} px`).toHaveCount(roomy ? 2 : 0);
  }
});
