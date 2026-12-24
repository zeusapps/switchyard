import type { Locator, Page } from "@playwright/test";
import { expect } from "./app";
import { Repo, Sandbox } from "./repository";
import { openRepo } from "./writing";
import { menuItem, sidebarRow } from "./branches";

/** Helpers for the specs of drag-and-drop-merge (step 10): pointer drags, repositories with real merges and conflicts, the operation bar. */

export const bar = (page: Page) => page.getByTestId("operation-bar");
export const barText = (page: Page) => page.getByTestId("operation-text");
export const barConflicted = (page: Page) => page.getByTestId("operation-conflicted");
export const dropMenu = (page: Page) => page.getByRole("menu", { name: "Actions" });
/** The names of a menu's entries, without the sentences and pictures that some of them hold. */
export const entryNames = (items: Locator) => items.evaluateAll((found) => found.map((item) => item.getAttribute("aria-label") ?? item.textContent!.trim()));
export const ghost = (page: Page) => page.getByTestId("drag-ghost");
export const mascot = (page: Page) => page.getByTestId("mascot");
export const conflictedFiles = (page: Page) => page.getByTestId("file-entry").filter({ has: page.getByTestId("conflicted-mark") });

/** The file row of a changed file, by its exact name. */
export const entryOf = (page: Page, name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });

/** The label of a branch in the graph, by exact name. */
export const label = (page: Page, name: string) => page.getByTestId("graph").locator(`[data-testid="label"][data-drag-branch="${name}"]`);

/** The sidebar row of a local branch. */
export const localRow = (page: Page, name: string) => sidebarRow(page, "local", name);

async function centerOf(target: Locator): Promise<{ x: number; y: number }> {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error("The target has no box");
  return { x: box.x + Math.min(box.width / 2, 40), y: box.y + box.height / 2 };
}

/** Presses on `source` and moves 2 px (below the threshold of 4 px), so that no drag has started yet. */
export async function press(page: Page, source: Locator): Promise<{ x: number; y: number }> {
  const at = await centerOf(source);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 2, at.y + 1);
  return at;
}

/** Presses on `source` and moves far enough to start a drag, ending at `source`'s own place plus a few pixels. */
export async function startDrag(page: Page, source: Locator): Promise<void> {
  const at = await press(page, source);
  await page.mouse.move(at.x + 10, at.y + 6, { steps: 3 });
}

/** Moves the pointer over `target` in steps, so that the drag sees the way. */
export async function dragOver(page: Page, target: Locator): Promise<{ x: number; y: number }> {
  const at = await centerOf(target);
  await page.mouse.move(at.x, at.y, { steps: 6 });
  return at;
}

/** Drags `source` onto `target` and drops it. Answers the drop point. */
export async function dragAndDrop(page: Page, source: Locator, target: Locator): Promise<{ x: number; y: number }> {
  await startDrag(page, source);
  const at = await dragOver(page, target);
  await page.mouse.up();
  return at;
}

/** Merges `feature` into `main` from the drop menu. */
export async function mergeInApp(page: Page): Promise<void> {
  await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
  await menuItem(page, "Merge feature into main").click();
}

/** Opens the repository and waits for its sidebar and toolbar. */
export async function open(page: Page, repo: Repo, ready = "main"): Promise<Repo> {
  await openRepo(page, repo);
  await expect(page.getByTestId("repo-toolbar")).toBeVisible();
  await expect(localRow(page, ready)).toBeVisible();
  return repo;
}

/** `main` (checked out, two commits) and `feature`, which has two more commits in its own file: `main` can be fast-forwarded to it. */
export function featureAhead(sandbox: Sandbox, name: string, extra?: (repo: Repo) => void): Repo {
  const repo = sandbox.create(name);
  repo.commit("First commit");
  repo.commit("Second commit", { file: "second.txt" });
  repo.git("switch", "--quiet", "-c", "feature");
  repo.commit("Feature one", { file: "feature.txt" });
  repo.commit("Feature two", { file: "feature2.txt" });
  repo.git("switch", "--quiet", "main");
  extra?.(repo);
  return repo;
}

/** `feature` and `main` have each a commit of their own, in different files: a merge needs no conflict resolution. */
export function diverged(sandbox: Sandbox, name: string, extra?: (repo: Repo) => void): Repo {
  return featureAhead(sandbox, name, (repo) => {
    repo.commit("Main work", { file: "main.txt" });
    extra?.(repo);
  });
}

/**
 * `main` and `feature` both changed `shared.txt` and `other.txt` from the same base, so merging one into the other conflicts in the
 * two files. `main` is checked out. Every file holds a few lines, so that git can show the conflict.
 */
export function conflicting(sandbox: Sandbox, name: string, files = ["shared.txt", "other.txt"]): Repo {
  const repo = sandbox.create(name);
  repo.commit("First commit");
  for (const file of files) repo.write(file, "one\ntwo\nthree\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Add the shared files");
  repo.git("switch", "--quiet", "-c", "feature");
  for (const file of files) repo.write(file, "one\nfeature side\nthree\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Change the files on feature");
  repo.git("switch", "--quiet", "main");
  for (const file of files) repo.write(file, "one\nmain side\nthree\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Change the files on main");
  return repo;
}

/** Runs a git command that is expected to stop with a conflict, as a terminal would. */
export function gitMayFail(repo: Repo, ...args: string[]): void {
  try {
    repo.git(...args);
  } catch {
    // The command stops on a conflict: that is the state under test.
  }
}

/** Every request to open a file that the page sends is answered here, so that no program of the machine ever starts. */
export async function stubEditor(page: Page, answer: { status: number; error?: string } = { status: 204 }): Promise<string[]> {
  const opened: string[] = [];
  await page.route(/\/api\/repositories\/[^/]+\/open-in-editor$/, async (route) => {
    opened.push((route.request().postDataJSON() as { path: string }).path);
    if (answer.status === 204) await route.fulfill({ status: 204 });
    else await route.fulfill({ status: answer.status, contentType: "application/json", body: JSON.stringify({ error: answer.error ?? "Refused." }) });
  });
  return opened;
}

/** Records every pose the mascot shows from now on, so that a short one cannot be missed. */
export async function recordPoses(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { __poses: string[] }).__poses = seen;
    const look = () => {
      const pose = document.querySelector('[data-testid="mascot"]')?.getAttribute("data-pose");
      if (pose && seen[seen.length - 1] !== pose) seen.push(pose);
    };
    look();
    new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-pose"] });
  });
}

export const poses = (page: Page) => page.evaluate(() => (window as unknown as { __poses: string[] }).__poses);
