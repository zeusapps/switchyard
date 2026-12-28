import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox, createDemoRepository, git } from "./repository";
import { selectWorkingTree, waitForWorkingTreeRow, wipRow } from "./writing";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const entries = (page: Page) => page.getByTestId("file-entry");
const entry = (page: Page, name: string) => entries(page).filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
const folder = (page: Page, name: string) => page.getByTestId("file-folder").filter({ hasText: name });

async function open(page: Page, repo: Repo) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

async function selectCommit(page: Page, subject: string) {
  await expect(row(page, subject)).toBeVisible();
  await row(page, subject).click();
  await expect(page.getByTestId("subject")).toHaveText(subject);
}

function commitAll(repo: Repo, message: string) {
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", message);
}

test.describe("changed files of a commit", () => {
  test("lists an added, a modified and a deleted file with their kind and line counts, and the totals", async ({ signedIn: page }) => {
    const repo = sandbox.create("files-ordinary");
    repo.write("keep.txt", "one\ntwo\nthree\n");
    repo.write("gone.txt", "a\nb\n");
    commitAll(repo, "Start");
    repo.write("keep.txt", "one\nTWO\nthree\nfour\n");
    repo.write("fresh.txt", "x\ny\nz\n");
    repo.git("rm", "--quiet", "gone.txt");
    commitAll(repo, "Change three files");
    await open(page, repo);

    await selectCommit(page, "Change three files");

    await expect(entries(page)).toHaveCount(3);
    await expect(entry(page, "fresh.txt").locator(".badge")).toHaveAttribute("data-status", "added");
    await expect(entry(page, "fresh.txt")).toContainText("+3");
    await expect(entry(page, "keep.txt").locator(".badge")).toHaveAttribute("data-status", "modified");
    await expect(entry(page, "keep.txt").getByTestId("file-counts")).toContainText("+2");
    await expect(entry(page, "keep.txt").getByTestId("file-counts")).toContainText("−1");
    await expect(entry(page, "gone.txt").locator(".badge")).toHaveAttribute("data-status", "deleted");
    await expect(entry(page, "gone.txt")).toContainText("−2");
    await expect(page.getByTestId("change-totals")).toContainText("3 files changed");
    await expect(page.getByTestId("change-totals")).toContainText("+5");
    await expect(page.getByTestId("change-totals")).toContainText("−3");
  });

  test("draws the keyboard focus ring of the file list and of the diff view inside them, above their sticky headers", async ({ signedIn: page }) => {
    const repo = sandbox.create("files-focus-ring");
    repo.write("keep.txt", "one\ntwo\nthree\n");
    repo.write("other.txt", "a\nb\n");
    commitAll(repo, "Start");
    repo.write("keep.txt", "one\nTWO\nthree\nfour\n");
    repo.write("other.txt", "a\nB\n");
    commitAll(repo, "Change both");
    await open(page, repo);
    await selectCommit(page, "Change both");
    await entry(page, "keep.txt").click();
    await expect(page.getByTestId("diff-viewport")).toBeVisible();

    // The ring is the container's inset box shadow, drawn over the list's inside edge and over everything sticky in it.
    const ring = (id: string) =>
      page.getByTestId(id).evaluate((list) => {
        const style = getComputedStyle(list.parentElement!, "::after");
        return { shadow: style.boxShadow, position: style.position, zIndex: Number(style.zIndex), inset: [style.top, style.right, style.bottom, style.left], outline: getComputedStyle(list).outlineStyle };
      });
    for (const id of ["file-list", "diff-viewport"]) {
      expect((await ring(id)).shadow, id).toBe("none");
      await page.getByTestId(id).focus();
      await page.keyboard.press("ArrowDown");
      await expect.poll(async () => (await ring(id)).shadow, id).toMatch(/0px 0px 0px 1px inset|inset 0px 0px 0px 1px/);
      const shown = await ring(id);
      expect(shown.position).toBe("absolute");
      expect(shown.inset).toEqual(["0px", "0px", "0px", "0px"]);
      expect(shown.zIndex).toBeGreaterThan(2); // above the pinned group header (1) and the diff's sticky hunk header (2)
      expect(shown.outline).toBe("none");
      if (process.env["SY_SHOTS"]) {
        for (const scheme of ["light", "dark"] as const) {
          await page.emulateMedia({ colorScheme: scheme });
          await page.screenshot({ path: join(process.env["SY_SHOTS"], `${process.env["SY_TAG"] ?? "after"}-focus-${id}-${scheme}.png`) });
        }
      }
      // The arrow in the list shows the file that it reached: the diff view is read once that one is drawn.
      if (id === "file-list") {
        await expect(page.getByTestId("diff-path")).toHaveText("other.txt");
        await expect(page.getByTestId("diff-viewport")).toBeVisible();
      }
    }
  });

  test("lists a file that moved to another folder and changed once, with its previous path", async ({ signedIn: page }) => {
    const repo = sandbox.create("files-renamed");
    repo.write("old/place/report.txt", Array.from({ length: 12 }, (_, line) => `line ${line}`).join("\n") + "\n");
    commitAll(repo, "Start");
    mkdirSync(join(repo.path, "new/home"), { recursive: true });
    repo.git("mv", "old/place/report.txt", "new/home/report.txt");
    repo.write("new/home/report.txt", Array.from({ length: 12 }, (_, line) => (line === 3 ? "changed" : `line ${line}`)).join("\n") + "\n");
    commitAll(repo, "Move the report");
    await open(page, repo);

    await selectCommit(page, "Move the report");

    await expect(entries(page)).toHaveCount(1);
    await expect(entries(page).first().locator(".badge")).toHaveAttribute("data-status", "renamed");
    await expect(entries(page).first().getByTestId("file-folder-part")).toHaveText("new/home/");
    await expect(entries(page).first().getByTestId("old-path")).toContainText("old/place/report.txt");
    await expect(entries(page).first().getByTestId("file-counts")).toContainText("+1");
  });

  test("says that a binary file is binary, and shows names with spaces, an apostrophe and non-ASCII characters as they are", async ({ signedIn: page }) => {
    const repo = sandbox.create("files-names");
    repo.write("readme.txt", "start\n");
    commitAll(repo, "Start");
    writeFileSync(join(repo.path, "logo.bin"), Buffer.from([0, 1, 2, 3, 0, 255]));
    repo.write("my notes/it's café ü.txt", "text\n");
    commitAll(repo, "Add odd names");
    await open(page, repo);

    await selectCommit(page, "Add odd names");

    await expect(entry(page, "logo.bin").getByTestId("binary-mark")).toHaveText("binary");
    await expect(entry(page, "logo.bin").getByTestId("file-counts")).toHaveCount(0);
    await expect(entry(page, "it's café ü.txt")).toBeVisible();
    await expect(entry(page, "it's café ü.txt").getByTestId("file-folder-part")).toHaveText("my notes/");
  });

  test("lists every file of the first commit as added, and says that an empty commit changed no files", async ({ signedIn: page }) => {
    const repo = sandbox.create("files-first-and-empty");
    repo.write("a.txt", "a\n");
    repo.write("b.txt", "b\n");
    commitAll(repo, "First commit");
    repo.git("commit", "--quiet", "--allow-empty", "--message", "Nothing changed");
    await open(page, repo);

    await selectCommit(page, "Nothing changed");
    await expect(page.getByTestId("changes-empty")).toHaveText("This commit changed no files.");
    await expect(entries(page)).toHaveCount(0);
    await expect(page.getByTestId("summary")).toBeVisible();

    await selectCommit(page, "First commit");
    await expect(entries(page)).toHaveCount(2);
    await expect(page.locator('[data-testid="file-entry"] .badge[data-status="added"]')).toHaveCount(2);
  });

  test("lists the changes of a merge commit against its first parent and names the parent", async ({ signedIn: page }) => {
    const repo = sandbox.create("files-merge");
    repo.write("base.txt", "base\n");
    commitAll(repo, "Start");
    repo.git("switch", "--quiet", "--create", "topic");
    repo.write("topic-one.txt", "1\n");
    repo.write("topic-two.txt", "2\n");
    commitAll(repo, "Work on the topic");
    repo.git("switch", "--quiet", "main");
    repo.write("main-only.txt", "m\n");
    commitAll(repo, "Work on main");
    const parent = repo.git("rev-parse", "HEAD").trim();
    repo.merge("topic", "Merge the topic");
    await open(page, repo);

    await selectCommit(page, "Merge the topic");

    await expect(entries(page)).toHaveCount(2);
    await expect(entry(page, "topic-one.txt")).toBeVisible();
    await expect(entry(page, "topic-two.txt")).toBeVisible();
    await expect(page.getByTestId("first-parent-note")).toContainText("first parent");
    await expect(page.getByTestId("first-parent-note")).toContainText(parent.slice(0, 7));
  });

  test("lists the files of a stash with its untracked files marked", async ({ signedIn: page }) => {
    const repo = sandbox.create("files-stash");
    repo.write("tracked.txt", "one\n");
    commitAll(repo, "Start");
    repo.write("tracked.txt", "one\ntwo\n");
    repo.write("scratch.txt", "untracked\n");
    repo.git("stash", "push", "--include-untracked", "--message", "Save my work");
    await open(page, repo);

    await expect(graph(page).locator('app-graph-row[data-kind="stash"]')).toBeVisible();
    await graph(page).locator('app-graph-row[data-kind="stash"]').click();

    await expect(entries(page)).toHaveCount(2);
    await expect(entry(page, "tracked.txt").locator(".badge")).toHaveAttribute("data-status", "modified");
    await expect(entry(page, "tracked.txt").getByTestId("untracked-mark")).toHaveCount(0);
    await expect(entry(page, "scratch.txt").locator(".badge")).toHaveAttribute("data-status", "added");
    await expect(entry(page, "scratch.txt").getByTestId("untracked-mark")).toBeVisible();
  });

  test("shows git's message in place of the list and keeps the summary when the list cannot be read", async ({ openApp }) => {
    const repo = sandbox.create("files-failure");
    repo.write("a.txt", "a\n");
    commitAll(repo, "Only commit");
    const page = await openApp(async (page) => {
      await page.route(/\/changes\?/, (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "fatal: bad object deadbeef" }) }));
    });
    await open(page, repo);

    await selectCommit(page, "Only commit");

    await expect(page.getByTestId("changes-error")).toHaveText("fatal: bad object deadbeef");
    await expect(page.getByTestId("summary")).toBeVisible();
    await expect(entries(page)).toHaveCount(0);
  });
});

test.describe("the file list modes and choosing a file", () => {
  function treeRepo(name: string) {
    const repo = sandbox.create(name);
    repo.write("README.md", "start\n");
    commitAll(repo, "Start");
    repo.write("src/app/core/a.ts", "a\n");
    repo.write("src/app/core/b.ts", "b\n");
    repo.write("src/main.ts", "m\n");
    repo.write("docs/guide/deep/page.md", "p\n");
    repo.write("README.md", "start\nmore\n");
    commitAll(repo, "Add the tree");
    return repo;
  }

  test("a path list is sorted by path, and the folder tree joins single folders, collapses and is remembered", async ({ signedIn: page }) => {
    await open(page, treeRepo("files-tree"));
    await selectCommit(page, "Add the tree");

    await expect(entries(page).getByTestId("file-name")).toHaveText(["README.md", "page.md", "a.ts", "b.ts", "main.ts"]);

    await page.getByTestId("mode-tree").click();
    await expect(page.getByTestId("file-folder")).toHaveCount(3);
    await expect(folder(page, "docs/guide/deep")).toBeVisible();
    await expect(folder(page, "app/core")).toBeVisible();
    await expect(page.getByTestId("file-folder").filter({ hasText: /^\s*src\s*\d+\s*$/ })).toBeVisible();

    await folder(page, "app/core").click();
    await expect(entry(page, "a.ts")).toHaveCount(0);
    await expect(entry(page, "main.ts")).toBeVisible();
    await folder(page, "app/core").click();
    await expect(entry(page, "a.ts")).toBeVisible();

    await expect.poll(async () => (await (await page.request.get("/api/preferences")).json()).fileListMode).toBe("tree");
    await page.reload();
    await selectCommit(page, "Add the tree");
    await expect(page.getByTestId("mode-tree")).toHaveAttribute("aria-pressed", "true");
    await expect(folder(page, "docs/guide/deep")).toBeVisible();
    await page.getByTestId("mode-path").click();
    await expect(page.getByTestId("file-folder")).toHaveCount(0);
  });

  test("choosing a file by mouse or keyboard marks it, and the arrow keys move and fold in the tree", async ({ signedIn: page }) => {
    await open(page, treeRepo("files-keys"));
    await selectCommit(page, "Add the tree");
    const marked = page.locator('[data-testid="file-entry"][aria-selected="true"]');

    await entry(page, "page.md").click();
    await expect(marked).toHaveCount(1);
    await expect(marked.getByTestId("file-name")).toHaveText("page.md");

    await page.getByTestId("file-list").focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(marked.getByTestId("file-name")).toHaveText("a.ts");

  });

  test("in the tree the arrow keys fold and unfold folders and move between a folder and its files", async ({ signedIn: page }) => {
    await open(page, treeRepo("files-tree-keys"));
    await selectCommit(page, "Add the tree");
    const marked = page.locator('[data-testid="file-entry"][aria-selected="true"]');
    await page.getByTestId("mode-tree").click();
    // The arrow keys fold only once the list is drawn as a tree.
    const first = folder(page, "docs/guide/deep");
    await expect(first).toBeVisible();
    await page.getByTestId("file-list").focus();
    // The tree: docs/guide/deep, page.md, src, app/core, a.ts, b.ts, main.ts, README.md.
    await page.keyboard.press("ArrowLeft"); // on the first folder: collapses it
    await expect(entry(page, "page.md")).toHaveCount(0);
    await page.keyboard.press("ArrowRight"); // expands it
    await expect(entry(page, "page.md")).toBeVisible();
    await page.keyboard.press("ArrowRight"); // on an expanded folder: onto its first child
    await expect(entry(page, "page.md")).toHaveClass(/\bcursor\b/);
    await page.keyboard.press("Enter");
    await expect(marked.getByTestId("file-name")).toHaveText("page.md");
    await page.keyboard.press("ArrowLeft"); // on a file: onto the folder that holds it
    await expect(first).toHaveClass(/\bcursor\b/);
    await page.keyboard.press("ArrowLeft"); // and again: collapses it
    await expect(entry(page, "page.md")).toHaveCount(0);
  });

  test("expand all and collapse all include descendants and keep the selected file and open diff", async ({ signedIn: page }) => {
    await open(page, treeRepo("files-tree-controls"));
    await selectCommit(page, "Add the tree");
    await page.getByTestId("mode-tree").click();
    await entry(page, "a.ts").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();

    await page.getByTestId("collapse-all-folders").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await page.getByTestId("expand-all-folders").click();
    await expect(entry(page, "a.ts")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await page.getByTestId("close-diff").click();
    await page.getByTestId("collapse-all-folders").click();
    await folder(page, "src").click();
    await expect(folder(page, "app/core")).toHaveAttribute("aria-expanded", "false");

    await page.getByTestId("expand-all-folders").click();
    await expect(entry(page, "a.ts")).toBeVisible();
  });
});

test.describe("changed files of the working tree", () => {
  function workingTreeRepo(name: string) {
    const repo = sandbox.create(name);
    repo.write(".gitignore", "*.log\n");
    for (const file of ["staged.txt", "unstaged.txt", "partly.txt"]) repo.write(file, "one\ntwo\nthree\n");
    commitAll(repo, "Start");
    repo.write("staged.txt", "one\ntwo\nthree\nfour\n");
    repo.git("add", "staged.txt");
    repo.write("unstaged.txt", "ONE\ntwo\nthree\n");
    repo.write("partly.txt", "one\ntwo\nthree\nstaged line\n");
    repo.git("add", "partly.txt");
    repo.write("partly.txt", "one\ntwo\nthree\nstaged line\nunstaged line\n");
    repo.write("brand-new.txt", "new\n");
    repo.write("debug.log", "ignored\n");
    return repo;
  }

  test("lists the unstaged and the staged changes in two groups, a partly staged file in both, untracked files marked and ignored files left out", async ({ signedIn: page }) => {
    await open(page, workingTreeRepo("files-wip"));

    await selectWorkingTree(page);

    await expect(page.getByTestId("file-group")).toHaveText([/Unstaged\s*3 files/, /Staged\s*2 files/]);
    await expect(entries(page).getByTestId("file-name")).toHaveText(["brand-new.txt", "partly.txt", "unstaged.txt", "partly.txt", "staged.txt"]);
    await expect(entry(page, "brand-new.txt").getByTestId("untracked-mark")).toBeVisible();
    await expect(entries(page).filter({ hasText: "debug.log" })).toHaveCount(0);
    await expect(entry(page, "staged.txt")).toContainText("+1");
  });

  test("marks the chosen entry of one group only when the file is in both groups", async ({ signedIn: page }) => {
    await open(page, workingTreeRepo("files-wip-choose"));
    await selectWorkingTree(page);
    await expect(entry(page, "partly.txt")).toHaveCount(2);

    await entry(page, "partly.txt").nth(1).click();

    await expect(entry(page, "partly.txt").nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(entry(page, "partly.txt").nth(0)).toHaveAttribute("aria-selected", "false");
  });

  test("lists files that a stopped merge left in conflict in a group of their own", async ({ signedIn: page }) => {
    const repo = sandbox.create("files-conflict");
    repo.write("clash.txt", "base\n");
    repo.write("quiet.txt", "q\n");
    commitAll(repo, "Start");
    repo.git("switch", "--quiet", "--create", "topic");
    repo.write("clash.txt", "from topic\n");
    commitAll(repo, "Topic edit");
    repo.git("switch", "--quiet", "main");
    repo.write("clash.txt", "from main\n");
    commitAll(repo, "Main edit");
    expect(() => repo.merge("topic", "Merge the topic")).toThrow();
    repo.write("quiet.txt", "q\nedited\n");
    await open(page, repo);

    await selectWorkingTree(page);

    await expect(page.getByTestId("file-group")).toHaveText([/Conflicted\s*1 file/, /Unstaged\s*1 file/]);
    await expect(entry(page, "clash.txt").getByTestId("conflicted-mark")).toBeVisible();
    await expect(entry(page, "quiet.txt").getByTestId("conflicted-mark")).toHaveCount(0);
  });
});

test.describe("the uncommitted changes row can be selected", () => {
  test("is available in a repository with no commits and opens staged and untracked changes", async ({ signedIn: page }) => {
    const repo = sandbox.create("wip-unborn-mouse");
    repo.write("staged.txt", "staged\n");
    repo.git("add", "staged.txt");
    repo.write("scratch.txt", "untracked\n");
    await open(page, repo);

    await expect(page.getByTestId("empty-repository")).toHaveText("This repository has no commits yet.");
    await waitForWorkingTreeRow(page);
    await expect(wipRow(page).locator("path.line[stroke-dasharray]")).toHaveCount(0);
    await wipRow(page).click();

    await expect(wipRow(page)).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("working-tree-summary")).toBeVisible();
    await expect(page.getByTestId("file-group")).toHaveText([/Unstaged\s*1 file/, /Staged\s*1 file/]);
    await expect(entry(page, "scratch.txt").getByTestId("untracked-mark")).toBeVisible();
    await expect(entry(page, "staged.txt")).toBeVisible();
  });

  test("can select WIP with the keyboard before the first commit", async ({ signedIn: page }) => {
    const repo = sandbox.create("wip-unborn-keys");
    repo.write("scratch.txt", "untracked\n");
    await open(page, repo);

    await expect(page.getByTestId("empty-repository")).toBeVisible();
    await expect(wipRow(page)).toBeVisible();
    await graph(page).focus();
    await page.keyboard.press("Home");

    await expect(wipRow(page)).toHaveClass(/selected/);
    await expect(page.getByTestId("working-tree-summary")).toBeVisible();
    await expect(entry(page, "scratch.txt")).toBeVisible();
  });

  test("is selected by the mouse, shows the working tree in the details panel, and gives way to a commit", async ({ signedIn: page }) => {
    const repo = createDemoRepository(sandbox, "wip-select-mouse");
    await open(page, repo);
    await waitForWorkingTreeRow(page);

    await wipRow(page).click();

    await expect(wipRow(page)).toHaveClass(/selected/);
    await expect(wipRow(page)).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("working-tree-summary")).toContainText("Uncommitted changes");
    await expect(page.getByTestId("nothing-selected")).toHaveCount(0);

    await row(page, "Prepare version 1.1").click();
    await expect(wipRow(page)).not.toHaveClass(/selected/);
    await expect(page.getByTestId("working-tree-summary")).toHaveCount(0);
    await expect(page.getByTestId("subject")).toHaveText("Prepare version 1.1");
  });

  test("is selected with the up arrow from the first commit and with Home, and the down arrow goes back to the first commit", async ({ signedIn: page }) => {
    const repo = createDemoRepository(sandbox, "wip-select-keys");
    await open(page, repo);
    const first = graph(page).locator("app-graph-row:not(.wip)").first();
    await expect(first).toBeVisible();
    await first.click();
    await expect(first).toHaveClass(/selected/);
    await graph(page).focus();

    await page.keyboard.press("ArrowUp");
    await expect(wipRow(page)).toHaveClass(/selected/);
    await expect(first).not.toHaveClass(/selected/);
    await page.keyboard.press("ArrowDown");
    await expect(wipRow(page)).not.toHaveClass(/selected/);
    await expect(first).toHaveClass(/selected/);

    await row(page, "Add the settings page").click();
    await graph(page).focus();
    await page.keyboard.press("Home");
    await expect(wipRow(page)).toHaveClass(/selected/);
    await expect(page.getByTestId("working-tree-summary")).toBeVisible();
  });

  test("disappears with nothing selected when the working tree becomes clean", async ({ signedIn: page }) => {
    const repo = sandbox.create("wip-becomes-clean");
    repo.write("a.txt", "a\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "b\n");
    await open(page, repo);
    await selectWorkingTree(page);

    commitAll(repo, "Commit from a terminal");

    await expect(wipRow(page)).toHaveCount(0);
    await expect(page.getByTestId("nothing-selected")).toBeVisible();
    await expect(page.getByTestId("working-tree-summary")).toHaveCount(0);
  });
});

test.describe("a commit with 5,000 files", () => {
  test("shows its count and first entries, renders only the entries near the view, and scrolls to the last entry", async ({ signedIn: page }) => {
    const repo = sandbox.create("files-5000");
    const message = "Add 5,000 files";
    const paths: string[] = [];
    let stream = `commit refs/heads/main\nauthor Ada Example <ada@example.test> 1790000000 +0000\ncommitter Ada Example <ada@example.test> 1790000000 +0000\ndata ${Buffer.byteLength(message)}\n${message}\n`;
    for (let index = 0; index < 5000; index++) {
      const path = `d${String(index % 50).padStart(2, "0")}/f${String(index).padStart(4, "0")}.txt`;
      paths.push(path);
      stream += `M 100644 inline ${path}\ndata 2\nx\n\n`;
    }
    git(repo.path, ["fast-import", "--quiet"], {}, stream);
    git(repo.path, ["reset", "--quiet", "--hard"]);
    await open(page, repo);

    await selectCommit(page, message);

    await expect(page.getByTestId("change-totals")).toContainText("5000 files changed");
    await expect(entries(page).first()).toBeVisible();
    await expect.poll(() => entries(page).count()).toBeLessThan(60);
    const last = [...paths].sort().at(-1)!.split("/").at(-1)!;
    await page.getByTestId("file-list").evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
    await expect(entry(page, last)).toBeVisible();
    await expect.poll(() => entries(page).count()).toBeLessThan(60);
    await page.getByTestId("file-list").evaluate((element) => element.scrollTo({ top: 0 }));
    await expect(entries(page).first()).toBeVisible();
    // The window still answers: the mode switch works.
    await page.getByTestId("mode-tree").click();
    await expect(page.getByTestId("file-folder").first()).toBeVisible();
    await expect.poll(() => page.getByTestId("file-folder").count()).toBeLessThan(60);
  });
});
