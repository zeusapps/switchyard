import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, keycaps } from "./app";
import { keyOf } from "./keys";
import { Sandbox, type Repo } from "./repository";

/**
 * The main scenario of the keyboard by keys alone: look, stage, look, stage, commit, push. Once the repository is open, no test here
 * touches the mouse. The pushes go to a bare repository in the sandbox.
 */
const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

/** The signs that the app writes: macOS in WebKit on a Mac has its own. */
const mac = process.platform === "darwin";
/** The direct key of a panel: Alt with a digit, Cmd with it on a Mac. */
const panel = (digit: number) => `${mac ? "Meta" : "Alt"}+${digit}`;

const graph = (page: Page) => page.getByTestId("graph");
const list = (page: Page) => page.getByTestId("file-list");
const diffPath = (page: Page) => page.getByTestId("diff-path");
const cursorName = (page: Page) => page.locator('[data-testid="file-list"] .row.cursor [data-testid="file-name"]');
const groupCount = (page: Page, group: "unstaged" | "staged") =>
  page.locator('[data-testid="file-group"]').filter({ has: page.locator(`[data-group="${group}"]`) }).getByTestId("group-count");

/** Once the row of the uncommitted changes is there: before the status has arrived the key only says that the repository is being read. */
async function goToChanges(page: Page) {
  await expect(graph(page).locator("app-graph-row.wip")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+" + (mac ? "0" : "Backquote"));
}
/** The git series: the leader, then one key. */
async function git(page: Page, second: string) {
  await page.keyboard.press("ControlOrMeta+g");
  await page.keyboard.press(second);
}
async function command(page: Page, title: string) {
  await page.keyboard.press("ControlOrMeta+p");
  await page.getByRole("combobox").fill(title);
  await page.getByRole("combobox").press("Enter");
}

/** A repository with three committed files, an upstream in a bare repository, and a change in each of the files. */
function prepare(name: string, files = ["a.txt", "b.txt", "c.txt"]): Repo {
  const repo = sandbox.create(name);
  for (const file of files) repo.write(file, "one\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  repo.withRemote(`${name}-remote.git`, "main");
  for (const file of files) repo.write(file, `one\nmore of ${file}\n`);
  return repo;
}

async function open(page: Page, repo: Repo, commits = 1) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  await expect(graph(page).locator("app-graph-row:not(.wip)")).toHaveCount(commits);
}

// Without optional locks: it is polled while the app writes, and must not hold the index then.
const status = (repo: Repo) => repo.git("--no-optional-locks", "status", "--porcelain").split("\n").filter(Boolean).sort();
const remoteHead = (repo: Repo) => repo.git("ls-remote", "origin", "refs/heads/main").split("\t")[0];

test("three files are read, staged, committed and pushed by keys alone", async ({ signedIn: page }) => {
  const repo = prepare("main-scenario");
  await open(page, repo);

  await goToChanges(page);
  await expect(list(page)).toBeFocused();
  await expect(diffPath(page)).toHaveText("a.txt");
  await expect(page.getByTestId("diff-view")).toContainText("more of a.txt");

  // Each stroke stages the file that is shown, and the next one is shown before its stroke.
  for (const [staged, next] of [["1 file", "b.txt"], ["2 files", "c.txt"]]) {
    await page.keyboard.press("Space");
    await expect(groupCount(page, "staged")).toHaveText(staged);
    await expect(cursorName(page)).toHaveText(next);
    await expect(diffPath(page)).toHaveText(next);
    await expect(page.getByTestId("diff-view")).toContainText(`more of ${next}`);
    await expect(list(page)).toBeFocused();
  }
  await page.keyboard.press("Space");
  await expect(groupCount(page, "staged")).toHaveText("3 files");
  // Nothing is unstaged now: the cursor is on the first staged file.
  await expect(cursorName(page)).toHaveText("a.txt");
  await expect(diffPath(page)).toHaveText("a.txt");

  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByTestId("commit-summary")).toBeFocused();
  await page.keyboard.type("Say more in three files");
  await page.keyboard.press("ControlOrMeta+Enter");

  // Nothing is left: the focus is in the history, on the new commit.
  await expect(graph(page)).toBeFocused();
  await expect(page.getByTestId("subject")).toHaveText("Say more in three files");
  expect(repo.git("show", "--name-only", "--format=%s", "HEAD").split("\n").filter(Boolean)).toEqual(["Say more in three files", "a.txt", "b.txt", "c.txt"]);
  expect(remoteHead(repo)).not.toBe(repo.git("rev-parse", "HEAD").trim());

  await git(page, "p");
  await expect.poll(() => remoteHead(repo)).toBe(repo.git("rev-parse", "HEAD").trim());
});

test("the same key unstages, discard asks first, and a commit leaves the focus on the changes that are left", async ({ signedIn: page }) => {
  const repo = prepare("take-back");
  await open(page, repo);
  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.txt");

  // The badges are on the row of the cursor only.
  await expect(page.locator('[data-testid="file-list"] app-key-hint[data-command="stage-cursor"]')).toHaveCount(1);
  const row = page.locator('[data-testid="file-list"] .row.cursor');
  await expect(row.locator('app-key-hint[data-command="stage-cursor"]')).toBeVisible();
  await expect(keycaps(row.locator('app-key-hint[data-command="stage-cursor"]'))).toHaveAttribute("aria-label", "Space");
  await expect(keycaps(row.locator('app-key-hint[data-command="discard-cursor"]'))).toHaveAttribute("aria-label", mac ? "Backspace" : "Delete");

  // The menu names the keys.
  await page.keyboard.press("Shift+F10");
  await expect(keycaps(page.getByRole("menuitem", { name: "Stage", exact: true }))).toHaveAttribute("aria-label", "Space");
  await page.keyboard.press("Escape");
  await expect(list(page)).toBeFocused();

  // By the key, and then from the command panel: the same way.
  await page.keyboard.press("Space");
  await expect(diffPath(page)).toHaveText("b.txt");
  await page.keyboard.press("End");
  await expect(diffPath(page)).toHaveText("a.txt");
  await page.keyboard.press("Space");
  await expect.poll(() => status(repo)).toEqual([" M a.txt", " M b.txt", " M c.txt"]);
  // The staged group is empty: the first unstaged file.
  await expect(groupCount(page, "staged")).toHaveCount(0);
  await expect(cursorName(page)).toHaveText("a.txt");
  await expect(diffPath(page)).toHaveText("a.txt");
  await command(page, "Stage or unstage");
  await expect.poll(() => status(repo)).toEqual([" M b.txt", " M c.txt", "M  a.txt"]);
  await expect(diffPath(page)).toHaveText("b.txt");

  // Discard asks, and nothing is lost before the answer.
  await expect(list(page)).toBeFocused();
  await page.keyboard.press(keyOf("discard-cursor"));
  await expect(page.getByTestId("confirmation")).toContainText("Discard changes to b.txt?");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("confirmation")).toBeHidden();
  expect(readFileSync(join(repo.path, "b.txt"), "utf8")).toBe("one\nmore of b.txt\n");
  await expect(list(page)).toBeFocused();
  await page.keyboard.press(keyOf("discard-cursor"));
  await expect(page.getByTestId("confirmation-cancel")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("confirmation-confirm")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(() => readFileSync(join(repo.path, "b.txt"), "utf8")).toBe("one\n");
  await expect(cursorName(page)).toHaveText("c.txt");
  await expect(diffPath(page)).toHaveText("c.txt");
  await expect(list(page)).toBeFocused();

  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByTestId("commit-summary")).toBeFocused();
  await page.keyboard.type("Only a");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect.poll(() => repo.git("log", "-1", "--format=%s").trim()).toBe("Only a");
  await expect(list(page)).toBeFocused();
  await expect(cursorName(page)).toHaveText("c.txt");
  await expect(diffPath(page)).toHaveText("c.txt");
});

test("a refused push is answered from its notice by keys", async ({ signedIn: page }) => {
  const repo = prepare("refused", ["a.txt"]);
  repo.git("checkout", "--quiet", "--", "a.txt");
  // The remote gets a commit that the branch lacks and does not know of.
  repo.write("theirs.txt", "theirs\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Theirs");
  repo.git("push", "--quiet", "origin", "main");
  const theirs = repo.git("rev-parse", "HEAD").trim();
  repo.git("reset", "--quiet", "--hard", "HEAD~1");
  repo.git("update-ref", "refs/remotes/origin/main", "HEAD");
  repo.write("a.txt", "one\nours\n");
  await open(page, repo);

  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.txt");
  await page.keyboard.press("Space");
  await expect(groupCount(page, "staged")).toHaveText("1 file");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByTestId("commit-summary")).toBeFocused();
  await page.keyboard.type("Ours");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(graph(page)).toBeFocused();
  await git(page, "p");

  const notice = page.getByTestId("repo-notice");
  await expect(notice).toHaveAttribute("data-kind", "rejected");
  // The focus did not jump onto it; the panel keys reach its first action.
  await expect(graph(page)).toBeFocused();
  const reach = async (testid: string) => {
    for (let step = 0; step < 7 && !(await notice.evaluate((element) => element.contains(document.activeElement))); step++) {
      const before = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200));
      await page.keyboard.press("Shift+F6");
      await expect.poll(() => page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200))).not.toBe(before);
    }
    await expect(page.getByTestId(testid)).toBeFocused();
  };
  await reach("repo-notice-pull");
  await page.keyboard.press("Enter");
  await expect(notice).toHaveAttribute("data-kind", "diverged");
  // The notice that held the focus is gone: the focus went on to the main view, not to nothing.
  await expect(graph(page)).toBeFocused();
  await page.keyboard.press(panel(2));
  await reach("repo-notice-pull-merge");
  await page.keyboard.press("Space");
  await expect.poll(() => repo.git("log", "--format=%H", "HEAD").split("\n")).toContain(theirs);
  await expect(notice).toBeHidden();
  await expect(graph(page)).toBeFocused();
  // The pull is over once Push is offered again.
  await expect(page.getByTestId("toolbar-push")).toBeEnabled();

  await git(page, "p");
  await expect.poll(() => remoteHead(repo)).toBe(repo.git("rev-parse", "HEAD").trim());
});

test("a commit is gone into with its file shown, and its files cannot be staged", async ({ signedIn: page }) => {
  const repo = prepare("history");
  repo.git("add", "a.txt");
  repo.git("commit", "--quiet", "--message", "Change a");
  await open(page, repo, 2);

  await page.keyboard.press(panel(2));
  await expect(graph(page)).toBeFocused();
  // Down to the last commit, under the uncommitted changes.
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("subject")).toHaveText("Change a");
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeFocused();
  await expect(diffPath(page)).toHaveText("a.txt");

  await page.keyboard.press("Space");
  await expect(page.getByRole("status").filter({ hasText: "Open the uncommitted changes to stage." })).toBeVisible();
  await page.keyboard.press(keyOf("discard-cursor"));
  await expect(page.getByRole("status").filter({ hasText: "Open the uncommitted changes to discard." })).toBeVisible();
  await expect(page.getByTestId("confirmation")).toHaveCount(0);
  expect(status(repo)).toEqual([" M b.txt", " M c.txt"]);

  // The key of the message goes to it from here.
  await page.keyboard.press(panel(4));
  await expect(page.getByTestId("commit-summary")).toBeFocused();
  await expect(page.getByTestId("working-tree-summary")).toBeVisible();
});

test("every move of the cursor shows the file it ends on, and a held arrow reads none that it passes", async ({ signedIn: page }) => {
  const repo = sandbox.create("held-arrow");
  repo.commit("Start", { file: "start.txt" });
  for (let index = 0; index < 200; index++) repo.write(`f${String(index).padStart(3, "0")}.txt`, `file ${index}\n`);
  repo.write("zz/deep.txt", "deep\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Many files");
  await open(page, repo, 2);

  await page.keyboard.press(panel(2));
  await expect(graph(page)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(page.getByTestId("subject")).toHaveText("Many files");
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeFocused();
  await expect(diffPath(page)).toHaveText("f000.txt");

  await page.keyboard.press("End");
  await expect(diffPath(page)).toHaveText("zz/deep.txt");
  await page.keyboard.press("Home");
  await expect(diffPath(page)).toHaveText("f000.txt");
  await page.keyboard.press("PageDown");
  await expect(cursorName(page)).not.toHaveText("f000.txt");
  const paged = await cursorName(page).textContent();
  await expect(diffPath(page)).toHaveText(paged!);
  await page.keyboard.press("PageUp");
  await expect(diffPath(page)).toHaveText("f000.txt");

  const reads: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/changes/diff")) reads.push(new URL(request.url()).searchParams.get("path") ?? request.url());
  });
  // The page's time is held, and goes on only by what the test says: the strokes follow each other within the pause however slow
  // the machine is.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  // The same key again while it is down is a repeat, as a held key sends it.
  for (let step = 0; step < 60; step++) {
    await page.keyboard.down("ArrowDown");
    await page.clock.runFor(20);
  }
  await page.keyboard.up("ArrowDown");
  expect(reads).toEqual([]);
  // The pause after the last stroke: the file of the stop is read.
  await page.clock.runFor(100);
  await expect.poll(() => reads).toEqual(["f060.txt"]);
  await page.clock.resume();
  await expect(cursorName(page)).toHaveText("f060.txt");
  await expect(diffPath(page)).toHaveText("f060.txt");
  expect(reads).toEqual(["f060.txt"]);
  await expect(list(page)).toBeFocused();

  // Go into the diff.
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("diff-viewport")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(list(page)).toBeFocused();

  // A folder of the tree is not opened or closed by an arrow, and Shift with an arrow only marks.
  await command(page, "Tree of files");
  // The closing command panel gives the focus back: the panel key comes after it.
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await expect(list(page)).toBeFocused();
  await page.keyboard.press(panel(3));
  await page.keyboard.press("Home");
  const folder = page.getByTestId("file-folder");
  await expect(folder).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("ArrowDown");
  await expect(diffPath(page)).toHaveText("zz/deep.txt");
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(300);
  await expect(folder).toHaveAttribute("aria-expanded", "true");
  await expect(diffPath(page)).toHaveText("zz/deep.txt");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  await page.waitForTimeout(300);
  await expect(diffPath(page)).toHaveText("zz/deep.txt");
});

test("when another program takes the cursor's file away, the diff says so, nothing is written, and Down goes on from its place", async ({ signedIn: page }) => {
  const files = Array.from({ length: 60 }, (_, index) => `f${String(index).padStart(2, "0")}.txt`);
  const repo = prepare("taken-away", files);
  await open(page, repo);
  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("f00.txt");
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await expect(diffPath(page)).toHaveText("f58.txt");
  repo.git("checkout", "--quiet", "--", "f58.txt");
  const gone = page.getByRole("heading", { name: "This file has no changes any more." });
  await expect(gone).toBeVisible();
  await expect(diffPath(page)).toHaveText("f58.txt");
  await expect(cursorName(page)).toHaveCount(0);
  await expect(list(page)).toBeFocused();

  // Scrolled away: the arrow goes on from the file's place all the same, and brings it into view.
  await list(page).evaluate((element) => element.scrollTo({ top: 0 }));
  await page.keyboard.press("Space");
  await page.keyboard.press(keyOf("discard-cursor"));
  await expect(page.getByTestId("confirmation")).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(cursorName(page)).toHaveText("f59.txt");
  await expect(cursorName(page)).toBeInViewport();
  await expect(diffPath(page)).toHaveText("f59.txt");

  await page.keyboard.press("Space");
  // The first Space wrote nothing: only the file of the second is staged.
  await expect.poll(() => status(repo).filter((line) => !line.startsWith(" "))).toEqual(["M  f59.txt"]);
});

test("after another tab and back, another program takes the chosen file away and no key writes another one", async ({ signedIn: page }) => {
  const repo = prepare("tab-and-back");
  const other = prepare("tab-other", ["other.txt"]);
  await open(page, repo);
  await page.request.post("/api/repositories", { data: { path: other.path } });
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(2);
  const toTab = async (index: number) => {
    if ((await tabs.nth(index).getAttribute("aria-selected")) !== "true") await page.keyboard.press("Control+Tab");
    await expect(tabs.nth(index)).toHaveAttribute("aria-selected", "true");
  };

  await toTab(0);
  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.txt");
  await page.keyboard.press("ArrowDown");
  await expect(diffPath(page)).toHaveText("b.txt");
  await toTab(1);
  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("other.txt");
  await toTab(0);
  await expect(diffPath(page)).toHaveText("b.txt");
  await expect(cursorName(page)).toHaveText("b.txt");

  repo.git("checkout", "--quiet", "--", "b.txt");
  await expect(page.getByRole("heading", { name: "This file has no changes any more." })).toBeVisible();
  await expect(cursorName(page)).toHaveCount(0);
  await page.keyboard.press(panel(3));
  await expect(list(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(cursorName(page)).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(cursorName(page)).toHaveText("c.txt");
  await expect(diffPath(page)).toHaveText("c.txt");
  await page.keyboard.press("Space");
  // The first Space wrote nothing: only the file of the second is staged.
  await expect.poll(() => status(repo)).toEqual([" M a.txt", "M  c.txt"]);
  expect(status(other)).toEqual([" M other.txt"]);
});

test("a press on a button of the diff that takes the last change moves no cursor, and no key writes until it is moved", async ({ signedIn: page }) => {
  // One changed file: the lists are empty for a moment between their reads.
  const repo = prepare("button-takes", ["a.txt"]);
  await open(page, repo);
  await goToChanges(page);
  await expect(diffPath(page)).toHaveText("a.txt");
  await page.getByTestId("hunk-stage").click();
  await expect(page.getByRole("heading", { name: "This file has no changes any more." })).toBeVisible();
  await expect(groupCount(page, "staged")).toHaveText("1 file");
  await expect(cursorName(page)).toHaveCount(0);

  await page.keyboard.press(panel(3));
  await expect(list(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(cursorName(page)).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(cursorName(page)).toHaveText("a.txt");
  await expect(page.getByTestId("diff-target")).toHaveText("Index against HEAD");
  expect(status(repo)).toEqual(["M  a.txt"]);
  await page.keyboard.press("Space");
  await expect.poll(() => status(repo)).toEqual([" M a.txt"]);
});
