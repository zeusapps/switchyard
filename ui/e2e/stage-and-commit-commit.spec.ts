import { unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, focusKeys } from "./app";
import { Sandbox } from "./repository";
import { commitAll, entry, graph, openWorkingTree, press, wipRow, selectWorkingTree } from "./writing";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const summary = (page: import("@playwright/test").Page) => page.getByTestId("commit-summary");
const description = (page: import("@playwright/test").Page) => page.getByTestId("commit-description");
const commitButton = (page: import("@playwright/test").Page) => page.getByTestId("commit-button");

test.describe("the commit box", () => {
  test("names the number of staged files on the button", async ({ signedIn: page }) => {
    const repo = sandbox.create("count-button");
    for (const name of ["a.txt", "b.txt", "c.txt"]) repo.write(name, "x\n");
    commitAll(repo, "Start");
    for (const name of ["a.txt", "b.txt", "c.txt"]) repo.write(name, "y\n");
    repo.git("add", "--all");
    await openWorkingTree(page, repo);

    await expect(commitButton(page)).toHaveText("Commit 3 files");
  });

  test("keeps the draft while another commit is selected and the uncommitted changes row is selected again", async ({ signedIn: page }) => {
    const repo = sandbox.create("draft-kept");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    await openWorkingTree(page, repo);
    await summary(page).fill("A message in progress");
    await description(page).fill("With a description");

    await graph(page).locator("app-graph-row .subject", { hasText: /^Start$/ }).click();
    await expect(page.getByTestId("subject")).toHaveText("Start");
    await expect(page.getByTestId("commit-box")).toHaveCount(0);
    await selectWorkingTree(page);

    await expect(summary(page)).toHaveValue("A message in progress");
    await expect(description(page)).toHaveValue("With a description");
  });

  test("says why Commit is unavailable: an empty summary, then nothing staged", async ({ signedIn: page }) => {
    const repo = sandbox.create("reasons");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    await openWorkingTree(page, repo);

    await expect(commitButton(page)).toBeDisabled();
    await expect(page.getByTestId("commit-reason")).toContainText("summary");
    await summary(page).fill("Change a");
    await expect(page.getByTestId("commit-reason")).toContainText("Stage changes");
    await press(entry(page, "unstaged", "a.txt"), "stage-file");
    await expect(commitButton(page)).toBeEnabled();
    await expect(page.getByTestId("commit-reason")).toBeHidden();
  });

  test("commits the staged files only, empties the draft and keeps the uncommitted changes row selected", async ({ signedIn: page }) => {
    const repo = sandbox.create("commit-staged");
    for (const name of ["a.txt", "b.txt", "c.txt"]) repo.write(name, "x\n");
    commitAll(repo, "Start");
    for (const name of ["a.txt", "b.txt", "c.txt"]) repo.write(name, "y\n");
    repo.git("add", "a.txt", "b.txt");
    await openWorkingTree(page, repo);

    await summary(page).fill("Fix the parser");
    await commitButton(page).click();

    // Changes are left: the focus goes to them, and the diff of the first one lies over the graph.
    await expect(page.getByTestId("diff-path")).toHaveText("c.txt");
    await page.getByTestId("close-diff").click();
    await expect(graph(page).locator("app-graph-row .subject", { hasText: /^Fix the parser$/ })).toBeVisible();
    expect(repo.git("log", "-1", "--format=%s").trim()).toBe("Fix the parser");
    expect(repo.git("show", "--name-only", "--format=", "HEAD").trim().split("\n").sort()).toEqual(["a.txt", "b.txt"]);
    expect(repo.git("status", "--porcelain").trim()).toBe("M c.txt");
    await expect(summary(page)).toHaveValue("");
    await expect(entry(page, "unstaged", "c.txt")).toBeVisible();
    await expect(page.getByTestId("working-tree-summary")).toBeVisible();
  });

  test("commits with Ctrl+Enter from the box and selects the new commit when nothing is left", async ({ signedIn: page }) => {
    const repo = sandbox.create("commit-keyboard");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    repo.git("add", "a.txt");
    await openWorkingTree(page, repo);

    await expect(commitButton(page)).toHaveText("Commit 1 file");
    await summary(page).fill("Change a");
    await description(page).fill("Why it changed");
    await description(page).press("ControlOrMeta+Enter");

    await expect(page.getByTestId("subject")).toHaveText("Change a");
    expect(repo.git("log", "-1", "--format=%B").trim()).toBe("Change a\n\nWhy it changed");
    await expect(wipRow(page)).toHaveCount(0);
  });

  test("commits exactly the typed text, with quotes, a leading dash, paragraphs, non-ASCII text and # lines", async ({ signedIn: page }) => {
    const repo = sandbox.create("commit-text");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    repo.git("add", "a.txt");
    await openWorkingTree(page, repo);
    const text = `- fix "quotes" and 'apostrophes' $HOME \`ticks\`\n\nFirst paragraph: zażółć gęślą jaźń, naïve café ✓.\n\nSecond paragraph.\n#123 stays a line of the message.`;
    const [first, ...rest] = text.split("\n");

    await summary(page).fill(first);
    await description(page).fill(rest.join("\n").replace(/^\n/, ""));
    await commitButton(page).click();

    await expect(page.getByTestId("subject")).toHaveText(first);
    expect(repo.git("log", "-1", "--format=%B").trim()).toBe(text);
  });

  test("shows the hook's message when a pre-commit hook refuses, makes no commit and keeps the draft", async ({ signedIn: page }) => {
    const repo = sandbox.create("commit-hook");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    repo.git("add", "a.txt");
    writeFileSync(join(repo.path, ".git", "hooks", "pre-commit"), "#!/bin/sh\necho 'the hook says no' >&2\nexit 1\n", { mode: 0o755 });
    await openWorkingTree(page, repo);
    const head = repo.git("rev-parse", "HEAD");

    await summary(page).fill("Change a");
    await commitButton(page).click();

    await expect(page.getByTestId("commit-error")).toContainText("the hook says no");
    expect(repo.git("rev-parse", "HEAD")).toBe(head);
    await expect(summary(page)).toHaveValue("Change a");
    await page.getByTestId("commit-error-dismiss").click();
    await expect(page.getByTestId("commit-error")).toHaveCount(0);
  });

  test("says that finishing a merge comes later, and starts with git's prepared merge message", async ({ signedIn: page }) => {
    const repo = sandbox.create("commit-merge");
    repo.write("clash.txt", "base\n");
    commitAll(repo, "Start");
    repo.git("switch", "--quiet", "--create", "topic");
    repo.write("clash.txt", "topic\n");
    commitAll(repo, "Topic");
    repo.git("switch", "--quiet", "main");
    repo.write("clash.txt", "main\n");
    commitAll(repo, "Main");
    try {
      repo.git("merge", "--no-edit", "topic");
    } catch {
      // The merge stops with a conflict, which the test resolves by hand.
    }
    repo.write("clash.txt", "resolved\n");
    repo.git("add", "clash.txt");
    await openWorkingTree(page, repo);

    await expect(summary(page)).toHaveValue(/Merge branch 'topic'/);
    await expect(commitButton(page)).toBeDisabled();
    await expect(page.getByTestId("commit-reason")).toHaveText("Finish the merge with Continue in the bar at the top.");
  });
});

test.describe("amending", () => {
  test("is not offered before the first commit", async ({ signedIn: page }) => {
    const repo = sandbox.create("amend-first");
    repo.write("a.txt", "x\n");
    repo.git("add", "a.txt");
    await openWorkingTree(page, repo);

    await expect(page.getByTestId("commit-amend")).toBeDisabled();
  });

  test("fills the empty box with the last message and replaces the last commit with the new message", async ({ signedIn: page }) => {
    const repo = sandbox.create("amend-message");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    repo.git("add", "a.txt");
    repo.git("commit", "--quiet", "-m", "Old subject", "-m", "Old body");
    repo.write("b.txt", "unstaged\n");
    await openWorkingTree(page, repo);
    const tree = repo.git("rev-parse", "HEAD^{tree}");

    await page.getByTestId("commit-amend").check();
    await expect(summary(page)).toHaveValue("Old subject");
    await expect(description(page)).toHaveValue("Old body");
    await summary(page).fill("New subject");
    await commitButton(page).click();

    // Changes are left: the focus goes to them, and the diff of the first one lies over the graph.
    await expect(page.getByTestId("diff-path")).toHaveText("b.txt");
    await page.getByTestId("close-diff").click();
    await expect(graph(page).locator("app-graph-row .subject", { hasText: /^New subject$/ })).toBeVisible();
    await expect(graph(page).locator("app-graph-row .subject", { hasText: /^Old subject$/ })).toHaveCount(0);
    expect(repo.git("log", "-1", "--format=%s").trim()).toBe("New subject");
    expect(repo.git("rev-parse", "HEAD^{tree}")).toBe(tree);
    expect(repo.git("rev-list", "--count", "HEAD").trim()).toBe("2");
  });

  test("asks before amending a commit that a remote branch contains, and cancelling changes nothing", async ({ signedIn: page }) => {
    const repo = sandbox.create("amend-pushed");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.withRemote("amend-pushed-origin.git", "main");
    repo.write("a.txt", "y\n");
    repo.git("add", "a.txt");
    await openWorkingTree(page, repo);
    const head = repo.git("rev-parse", "HEAD");

    await page.getByTestId("commit-amend").check();
    await summary(page).fill("Start, reworded");
    await commitButton(page).click();
    const dialog = page.getByTestId("confirmation");
    await expect(dialog).toContainText("already pushed");
    await expect(dialog).toContainText("rewrites history");
    await page.getByTestId("confirmation-cancel").click();

    expect(repo.git("rev-parse", "HEAD")).toBe(head);
    await expect(summary(page)).toHaveValue("Start, reworded");

    await commitButton(page).click();
    await page.getByTestId("confirmation-confirm").click();
    await expect(page.getByTestId("subject")).toHaveText("Start, reworded");
    expect(repo.git("rev-parse", "HEAD")).not.toBe(head);
  });
});

test.describe("the commit box keeps the keyboard and its size", () => {
  test("returns the focus to the summary after a refused commit and after a commit, so Ctrl+Enter works again", async ({ signedIn: page }) => {
    const repo = sandbox.create("commit-focus");
    repo.write("a.txt", "x\n");
    repo.write("b.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    repo.write("b.txt", "y\n");
    repo.git("add", "a.txt");
    const hook = join(repo.path, ".git", "hooks", "pre-commit");
    writeFileSync(hook, "#!/bin/sh\necho 'the hook says no' >&2\nexit 1\n", { mode: 0o755 });
    await openWorkingTree(page, repo);

    await expect(commitButton(page)).toHaveText("Commit 1 file");
    await summary(page).fill("Change a");
    await expect(commitButton(page)).toBeEnabled();
    await summary(page).press("ControlOrMeta+Enter");
    await expect(page.getByTestId("commit-error")).toContainText("the hook says no");
    await expect(summary(page)).toBeFocused();

    unlinkSync(hook);
    await page.keyboard.press("ControlOrMeta+Enter");

    await expect(page.getByTestId("commit-error")).toHaveCount(0);
    expect(repo.git("log", "-1", "--format=%s").trim()).toBe("Change a");
    // A change is left: the keyboard is on it.
    await expect(page.getByTestId("file-list")).toBeFocused();
  });

  test("returns the focus from the Commit button to the summary after a refusal, and Ctrl+Enter then commits", async ({ signedIn: page }) => {
    const repo = sandbox.create("commit-button-focus");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    repo.git("add", "a.txt");
    const hook = join(repo.path, ".git", "hooks", "pre-commit");
    writeFileSync(hook, "#!/bin/sh\necho 'the hook says no' >&2\nexit 1\n", { mode: 0o755 });
    await openWorkingTree(page, repo);
    await summary(page).fill("Change a");
    await expect(commitButton(page)).toBeEnabled();
    await summary(page).focus();
    for (let step = 0; step < 6 && !(await commitButton(page).evaluate((button) => button === document.activeElement)); step++) await page.keyboard.press(focusKeys.next);
    await expect(commitButton(page)).toBeFocused();

    await page.keyboard.press("Enter");

    await expect(page.getByTestId("commit-error")).toContainText("the hook says no");
    await expect(summary(page)).toBeFocused();
    unlinkSync(hook);
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(page.getByTestId("commit-error")).toHaveCount(0);
    expect(repo.git("log", "-1", "--format=%s").trim()).toBe("Change a");
  });

  test("keeps the height of the box when the reason line goes away", async ({ signedIn: page }) => {
    const repo = sandbox.create("commit-height");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    repo.git("add", "a.txt");
    await openWorkingTree(page, repo);
    const box = page.getByTestId("commit-box");
    await expect(page.getByTestId("commit-reason")).toBeVisible();
    // The scan for the AI clients adds a second hint line while it runs; the box is measured once that line has settled.
    await expect(page.getByTestId("draft-reason")).not.toHaveText("Looking for the AI clients.");
    const before = (await box.boundingBox())!;

    await summary(page).fill("A");

    await expect(page.getByTestId("commit-reason")).toBeHidden();
    const after = (await box.boundingBox())!;
    expect(after.height).toBe(before.height);
    expect(after.y).toBe(before.y);
  });
});
