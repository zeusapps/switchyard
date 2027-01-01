import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { keyOf } from "./keys";
import { createReadmeDemoRepository, Repo, Sandbox } from "./repository";
import { selectWorkingTree, waitForWorkingTreeRow, wipRow } from "./writing";

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const selected = (page: Page) => graph(page).locator("app-graph-row.selected");
const fileEntry = (page: Page, name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });

async function open(page: Page, repo: Repo) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

function diverged(name: string): Repo {
  const repo = sandbox.create(name);
  repo.commit("Shared base");
  repo.git("branch", "feature/review");
  repo.git("switch", "--quiet", "feature/review");
  repo.write("feature.txt", "feature change\n");
  repo.git("add", "feature.txt");
  repo.git("commit", "--quiet", "-m", "Feature change");
  repo.git("switch", "--quiet", "main");
  repo.write("main.txt", "main change\n");
  repo.git("add", "main.txt");
  repo.git("commit", "--quiet", "-m", "Main change");
  return repo;
}

test.describe("commit comparison", () => {
  test("compares graph rows, names both sides, swaps, uses the merge base and ends when the second row is chosen again", async ({ signedIn: page }) => {
    await open(page, diverged("compare-graph"));
    await expect(row(page, "Main change")).toBeVisible();
    await row(page, "Main change").click();
    await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });

    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await expect(page.getByTestId("comparison-sides")).toContainText("Feature change");
    await expect(page.getByTestId("comparison-sides")).toContainText("Main change");
    await expect(page.getByTestId("comparison-sides")).toContainText("feature/review");
    await expect(page.getByTestId("comparison-sides")).toContainText("main");
    await expect(fileEntry(page, "feature.txt")).toBeVisible();
    await expect(fileEntry(page, "main.txt")).toBeVisible();
    await expect(page.getByTestId("comparison-ancestor")).toContainText("Common ancestor:");
    await expect(row(page, "Feature change").getByTestId("comparison-mark")).toBeVisible();
    await expect(page.getByTestId("subject")).toHaveCount(0); // the single-commit summary gives way to the two-sided header

    const before = await page.getByTestId("comparison-sides").innerText();
    await page.getByTestId("comparison-swap").click();
    await expect.poll(() => page.getByTestId("comparison-sides").innerText()).not.toBe(before);
    await page.getByTestId("comparison-since-split").check();
    await expect(page.getByTestId("comparison-since-split")).toBeChecked();
    await expect(page.getByTestId("file-entry").filter({ hasText: "feature.txt" })).toBeVisible();

    await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(page.getByTestId("subject")).toHaveText("Main change");

    await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });
    await graph(page).focus();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
  });

  test("a sidebar branch sets and reveals the second side; a plain graph click ends the comparison", async ({ signedIn: page }) => {
    await open(page, diverged("compare-sidebar"));
    await row(page, "Main change").click();
    await page.locator('[data-testid="sidebar-row"][data-kind="local"][data-name="feature/review"]').click({ modifiers: ["ControlOrMeta"] });

    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await expect(selected(page).locator(".subject")).toHaveText("Main change");
    await expect(row(page, "Feature change").getByTestId("comparison-mark")).toBeVisible();
    await row(page, "Shared base").click();
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(selected(page).locator(".subject")).toHaveText("Shared base");
  });

  test("ends when either compared hash disappears from the graph", async ({ signedIn: page }) => {
    const repo = diverged("compare-hash-gone");
    await open(page, repo);
    await row(page, "Main change").click();
    await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await fileEntry(page, "feature.txt").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();

    repo.git("branch", "--delete", "--force", "feature/review");
    await expect(row(page, "Feature change")).toHaveCount(0);
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await expect(selected(page).locator(".subject")).toHaveText("Main change");

    repo.git("switch", "--quiet", "--create", "temporary");
    repo.commit("Temporary selected");
    repo.git("switch", "--quiet", "main");
    await expect(row(page, "Temporary selected")).toBeVisible();
    await row(page, "Temporary selected").click();
    await row(page, "Main change").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await fileEntry(page, "notes.txt").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    repo.git("branch", "--delete", "--force", "temporary");
    await expect(row(page, "Temporary selected")).toHaveCount(0);
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await expect(selected(page).locator(".subject")).toHaveText("Main change");
    await expect(page.getByTestId("subject")).toHaveText("Main change");
    await expect(fileEntry(page, "main.txt")).toBeVisible();
  });

  test("disables since-split for unrelated histories", async ({ signedIn: page }) => {
    const repo = sandbox.create("compare-unrelated");
    repo.commit("First history");
    repo.git("switch", "--quiet", "--orphan", "isolated");
    repo.git("clean", "-fd");
    repo.write("separate.txt", "separate\n");
    repo.git("add", "separate.txt");
    repo.git("commit", "--quiet", "-m", "Unrelated history");
    repo.git("switch", "--quiet", "main");
    await open(page, repo);

    await expect(row(page, "Unrelated history")).toBeVisible();
    await row(page, "Unrelated history").click();
    await row(page, "First history").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-ancestor")).toContainText("No common ancestor");
    await expect(page.getByTestId("comparison-since-split")).toBeDisabled();
  });

  test("shows no differences for distinct commits with equal trees", async ({ signedIn: page }) => {
    const repo = sandbox.create("compare-equal-trees");
    repo.commit("Tree is unchanged");
    repo.git("commit", "--quiet", "--allow-empty", "-m", "Empty follow-up");
    await open(page, repo);

    await expect(row(page, "Empty follow-up")).toBeVisible();
    await row(page, "Empty follow-up").click();
    await row(page, "Tree is unchanged").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await expect(page.getByTestId("changes-empty")).toHaveText("The compared commits have no differences.");
  });

  test("follows the disk: another file appears, the open diff follows, and it stays after a commit until it is ended", async ({ signedIn: page }) => {
    const repo = sandbox.create("compare-follows");
    repo.write("kept.txt", "one\n");
    repo.git("add", "kept.txt");
    repo.git("commit", "--quiet", "-m", "Start here");
    repo.commit("Later commit");
    repo.write("kept.txt", "one\ntwo\n");
    await open(page, repo);
    await waitForWorkingTreeRow(page);
    await row(page, "Start here").click();
    await wipRow(page).click({ modifiers: ["ControlOrMeta"] });
    await fileEntry(page, "kept.txt").click();
    const diff = page.getByTestId("diff-view");
    await expect(diff).toContainText("two");

    // Another program goes on working.
    repo.write("new.txt", "new\n");
    repo.write("kept.txt", "one\ntwo\nthree\n");
    await expect(fileEntry(page, "new.txt")).toBeVisible();
    await expect(diff).toContainText("three");
    await expect(page.getByTestId("comparison-panel")).toBeVisible();

    repo.git("add", "--all");
    repo.git("commit", "--quiet", "-m", "Commit it all");
    await expect(wipRow(page)).toHaveCount(0);
    await expect(page.getByTestId("comparison-panel")).toBeVisible();
    await expect(fileEntry(page, "new.txt")).toBeVisible();
    await expect(diff).toContainText("three");

    await page.getByTestId("comparison-end").click();
    await expect(page.getByTestId("comparison-panel")).toHaveCount(0);
    await expect(page.getByTestId("subject")).toHaveText("Start here");
  });
});

/** Everything that a write of this view could change: the commit that is checked out, the index, the files and the stashes. */
function written(repo: Repo): string {
  const files = ["kept.txt", "other.txt", "untracked.txt"].map((file) => readFileSync(join(repo.path, file), "utf8"));
  return JSON.stringify([repo.git("rev-parse", "HEAD"), repo.git("ls-files", "--stage"), repo.git("diff"), repo.git("ls-files", "--others"), repo.git("stash", "list"), files]);
}

test.describe("comparison with the uncommitted changes", () => {
  test("takes the uncommitted changes row as either side, and no key, command or menu of it stages, unstages or discards", async ({ signedIn: page }) => {
    const repo = sandbox.create("compare-only-reads");
    const lines = (first: string, last: string) => [first, "two", "three", "four", "five", "six", "seven", "eight", "nine", last].join("\n") + "\n";
    repo.write("kept.txt", lines("one", "ten"));
    repo.write("other.txt", "other\n");
    repo.git("add", "--all");
    repo.git("commit", "--quiet", "-m", "Start here");
    repo.commit("Later commit");
    repo.write("kept.txt", lines("one staged", "ten"));
    repo.git("add", "kept.txt");
    repo.write("kept.txt", lines("one staged", "ten not staged"));
    repo.write("other.txt", "other changed\n");
    repo.write("untracked.txt", "untracked\n");
    const before = written(repo);
    const writes: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET" && /\/api\/repositories\/[^/]+\/(stage|unstage|discard|commit|operation)/.test(request.url())) writes.push(request.url());
    });
    await open(page, repo);
    const sides = page.getByTestId("comparison-sides");

    // From the uncommitted changes to a commit.
    await selectWorkingTree(page);
    await row(page, "Start here").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByRole("heading", { name: "Comparing with uncommitted changes" })).toBeVisible();
    await expect(wipRow(page)).toHaveClass(/selected/);
    await expect(row(page, "Start here").getByTestId("comparison-mark")).toBeVisible();
    await expect(sides).toContainText("Start here");
    const fromWorkingTree = await sides.innerText();

    // And the other way round: the same comparison.
    await row(page, "Later commit").click();
    await row(page, "Start here").click();
    await wipRow(page).click({ modifiers: ["ControlOrMeta"] });
    await expect(row(page, "Start here")).toHaveClass(/selected/);
    await expect(wipRow(page).getByTestId("comparison-mark")).toBeVisible();
    await expect.poll(() => sides.innerText()).toBe(fromWorkingTree);
    await row(page, "Start here").click();
    await selectWorkingTree(page);
    await row(page, "Start here").click({ modifiers: ["ControlOrMeta"] });

    // The keys, from the file list, from the diff and from anywhere. Each says why it does nothing, so each was taken.
    const says = (verb: string) => expect(page.getByRole("status").filter({ hasText: `Open the uncommitted changes to ${verb}.` })).toBeVisible();
    await fileEntry(page, "kept.txt").click();
    await expect(page.getByTestId("diff-view")).toContainText("ten not staged");
    await expect(page.getByTestId("file-list")).toBeFocused();
    await page.keyboard.press(keyOf("stage-cursor"));
    await says("stage");
    await page.keyboard.press(keyOf("discard-cursor"));
    await says("discard");
    await page.keyboard.press(keyOf("unstage-all"));
    await says("unstage");
    await page.getByTestId("diff-viewport").focus();
    for (const [command, verb] of [["stage-change", "stage"], ["discard-cursor", "discard"], ["stage-cursor", "stage"], ["unstage-all", "unstage"], ["stage-all", "stage"]]) {
      await page.keyboard.press(keyOf(command));
      await says(verb);
    }

    // No button of a file, a hunk or a line.
    for (const id of ["stage-file", "unstage-file", "discard-file", "hunk-stage", "hunk-discard", "line-gutter"]) await expect(page.getByTestId(id)).toHaveCount(0);

    // No entry of the file's menu.
    await fileEntry(page, "kept.txt").click({ button: "right" });
    await expect(page.getByRole("menuitem", { name: "Open changes", exact: true })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /stage|discard|resolved/i })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    // No entry of the command panel. Swapping is not there either.
    await page.keyboard.press(keyOf("command-panel"));
    const input = page.getByRole("combobox");
    // An entry's name starts with its group, so the titles are read.
    const titles = page.getByRole("listbox", { name: "Commands" }).locator(".title");
    for (const query of ["stage", "discard", "swap"]) {
      await input.fill(query);
      await expect(titles.filter({ hasText: /^(Stage|Unstage|Discard|Swap)/ })).toHaveCount(0);
    }
    await input.fill("End comparison");
    await expect(titles.filter({ hasText: /^End comparison/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("comparison-swap")).toHaveCount(0);

    expect(writes).toEqual([]);
    expect(written(repo)).toBe(before);
  });

  test("compares a branch from its menu with committed, staged, unstaged and untracked files, also only since the split", async ({ signedIn: page }) => {
    const repo = sandbox.create("compare-working-branch");
    repo.write("kept.txt", "kept\n");
    repo.git("add", "kept.txt");
    repo.git("commit", "--quiet", "-m", "Shared base");
    repo.git("switch", "--quiet", "-c", "feature/review");
    repo.commit("First of the branch", { file: "committed.txt" });
    repo.commit("Second of the branch", { file: "second.txt" });
    repo.git("switch", "--quiet", "main");
    repo.commit("Later on main", { file: "main.txt" });
    repo.git("switch", "--quiet", "feature/review");
    repo.write("staged.txt", "staged text\n");
    repo.git("add", "staged.txt");
    repo.write("kept.txt", "kept\nnot staged text\n");
    repo.write("untracked.txt", "untracked text\n");
    await open(page, repo);
    await waitForWorkingTreeRow(page);

    await page.locator('[data-testid="sidebar-row"][data-kind="local"][data-name="main"]').click({ button: "right" });
    await page.getByRole("menuitem", { name: "Compare with uncommitted changes", exact: true }).click();

    await expect(row(page, "Later on main")).toHaveClass(/selected/);
    await expect(wipRow(page).getByTestId("comparison-mark")).toBeVisible();
    const names = page.getByTestId("file-entry").getByTestId("file-name");
    await expect(names).toHaveText(["committed.txt", "kept.txt", "main.txt", "second.txt", "staged.txt", "untracked.txt"]);
    for (const [file, text] of [["committed.txt", "First of the branch"], ["staged.txt", "staged text"], ["kept.txt", "not staged text"], ["untracked.txt", "untracked text"]]) {
      await fileEntry(page, file).click();
      await expect(page.getByTestId("diff-view")).toContainText(text);
    }

    await page.getByTestId("comparison-since-split").check();
    await expect(names).toHaveText(["committed.txt", "kept.txt", "second.txt", "staged.txt", "untracked.txt"]);
  });

  test("the menu of a commit offers the comparison only while the working tree has changes", async ({ signedIn: page }) => {
    const repo = sandbox.create("compare-working-menu");
    repo.commit("Start here");
    repo.commit("Later commit");
    await open(page, repo);
    const entry = page.getByRole("menuitem", { name: "Compare with uncommitted changes", exact: true });

    await row(page, "Start here").click({ button: "right" });
    await expect(entry).toBeDisabled();
    await page.keyboard.press("Escape");

    repo.write("new.txt", "new\n");
    await waitForWorkingTreeRow(page);
    await row(page, "Start here").click({ button: "right" });
    await entry.click();
    await expect(page.getByTestId("comparison-sides")).toContainText("Start here");
    await expect(wipRow(page).getByTestId("comparison-mark")).toBeVisible();
    await expect(fileEntry(page, "new.txt")).toBeVisible();
  });
});

test.describe("comparison screenshots", () => {
  test.skip(!process.env["SWITCHYARD_SCREENSHOT_DIR"], "Set SWITCHYARD_SCREENSHOT_DIR to write the review screenshots.");

  for (const theme of ["light", "dark"] as const) {
    test(`${theme} comparison`, async ({ openApp }) => {
      const page = await openApp(undefined, { colorScheme: theme });
      await open(page, diverged(`compare-screen-${theme}`));
      await row(page, "Main change").click();
      await row(page, "Feature change").click({ modifiers: ["ControlOrMeta"] });
      await expect(page.getByTestId("comparison-panel")).toBeVisible();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"]!;
      mkdirSync(folder, { recursive: true });
      await page.screenshot({ path: join(folder, `dev-d6-comparison-${theme}.png`) });
    });
  }

  for (const theme of ["light", "dark"] as const) {
    test(`${theme} comparison with the uncommitted changes`, async ({ openApp }) => {
      const page = await openApp(undefined, { colorScheme: theme });
      const repo = createReadmeDemoRepository(sandbox, `notes-${theme}`);
      // One more commit on the other branch, so that the split changes the list: without it that file counts as deleted here.
      const other = join(sandbox.root, `notes-${theme}-export`);
      repo.git("worktree", "add", "--quiet", other, "feature/export");
      writeFileSync(join(other, "docs/export.md"), "# Export\n\nAll notes go into one Markdown file.\n");
      repo.git("-C", other, "add", "--all");
      repo.git("-C", other, "commit", "--quiet", "-m", "Describe the export");
      repo.git("worktree", "remove", other);
      await open(page, repo);
      await waitForWorkingTreeRow(page);
      await row(page, "Describe the export").click();
      await wipRow(page).click({ modifiers: ["ControlOrMeta"] });
      await expect(wipRow(page).getByTestId("comparison-mark")).toBeVisible();
      await expect(page.getByTestId("file-entry").filter({ hasText: "export.ts" })).toContainText("untracked");
      const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"]!;
      mkdirSync(folder, { recursive: true });
      const picture = async (name: string) => {
        await page.mouse.move(0, 0);
        await page.screenshot({ path: join(folder, `step10j-${name}-${theme}.png`) });
      };
      await expect(page.getByTestId("file-entry").filter({ hasText: "export.md" })).toBeVisible();
      await picture("comparison");
      await page.getByTestId("file-entry").filter({ hasText: "search.ts" }).click();
      await expect(page.getByTestId("diff-line").first()).toBeVisible();
      await picture("diff");
      await page.getByTestId("comparison-since-split").check();
      await expect(page.getByTestId("file-entry")).toHaveCount(5); // without docs/export.md
      await picture("since-split");
      // The switch changes what is compared, so the diff is opened again.
      await page.getByTestId("file-entry").filter({ hasText: "search.ts" }).click();
      await expect(page.getByTestId("diff-line").first()).toBeVisible();
      await picture("since-split-diff");
    });
  }
});
