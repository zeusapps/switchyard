import { writeFileSync, existsSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox } from "./repository";
import { commitAll, entries, entry, group, openWorkingTree, press } from "./writing";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

test.describe("staging files", () => {
  test("stages a modified file with its button and leaves the working tree as it was", async ({ signedIn: page }) => {
    const repo = sandbox.create("stage-one");
    repo.write("a.txt", "one\ntwo\n");
    repo.write("b.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "one\nTWO\n");
    await openWorkingTree(page, repo);

    await press(entry(page, "unstaged", "a.txt"), "stage-file");

    await expect(entry(page, "staged", "a.txt")).toBeVisible();
    await expect(entry(page, "unstaged", "a.txt")).toHaveCount(0);
    expect(repo.git("diff", "--cached", "--name-only").trim()).toBe("a.txt");
    expect(readFileSync(join(repo.path, "a.txt"), "utf8")).toBe("one\nTWO\n");
  });

  test("unstages a staged file and keeps its changes", async ({ signedIn: page }) => {
    const repo = sandbox.create("unstage-one");
    repo.write("a.txt", "one\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "one\nmore\n");
    repo.git("add", "a.txt");
    await openWorkingTree(page, repo);

    await press(entry(page, "staged", "a.txt"), "unstage-file");

    await expect(entry(page, "unstaged", "a.txt")).toBeVisible();
    await expect(entry(page, "staged", "a.txt")).toHaveCount(0);
    expect(repo.git("diff", "--cached", "--name-only").trim()).toBe("");
    expect(readFileSync(join(repo.path, "a.txt"), "utf8")).toBe("one\nmore\n");
  });

  test("Stage all stages a modified, a deleted and an untracked file and leaves the unstaged group out", async ({ signedIn: page }) => {
    const repo = sandbox.create("stage-all");
    repo.write("mod.txt", "a\n");
    repo.write("gone.txt", "b\n");
    commitAll(repo, "Start");
    repo.write("mod.txt", "a\nb\n");
    repo.git("rm", "--quiet", "--cached", "gone.txt");
    repo.git("reset", "--quiet");
    writeFileSync(join(repo.path, "gone.txt"), "b\n");
    unlinkSync(join(repo.path, "gone.txt"));
    repo.write("fresh.txt", "new\n");
    await openWorkingTree(page, repo);
    await expect(entries(page)).toHaveCount(3);

    await page.getByTestId("stage-all").click();

    await expect(group(page, "unstaged")).toHaveCount(0);
    await expect(group(page, "staged")).toBeVisible();
    await expect(entry(page, "staged", "mod.txt")).toBeVisible();
    await expect(entry(page, "staged", "gone.txt")).toBeVisible();
    await expect(entry(page, "staged", "fresh.txt")).toBeVisible();
    expect(repo.git("status", "--porcelain").split("\n").filter(Boolean).sort()).toEqual(["A  fresh.txt", "D  gone.txt", "M  mod.txt"]);
  });

  test("before the first commit unstaging a file makes it untracked again with its content", async ({ signedIn: page }) => {
    const repo = sandbox.create("first-commit");
    repo.write("a.txt", "hello\n");
    repo.git("add", "a.txt");
    await openWorkingTree(page, repo);

    await press(entry(page, "staged", "a.txt"), "unstage-file");

    await expect(entry(page, "unstaged", "a.txt")).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page.getByTestId("untracked-mark")).toBeVisible();
    expect(repo.git("status", "--porcelain").trim()).toBe("?? a.txt");
    expect(readFileSync(join(repo.path, "a.txt"), "utf8")).toBe("hello\n");
  });

  test("stages several chosen entries together", async ({ signedIn: page }) => {
    const repo = sandbox.create("stage-several");
    for (const name of ["a.txt", "b.txt", "c.txt"]) repo.write(name, "x\n");
    commitAll(repo, "Start");
    for (const name of ["a.txt", "b.txt", "c.txt"]) repo.write(name, "y\n");
    await openWorkingTree(page, repo);

    await entry(page, "unstaged", "a.txt").click();
    await entry(page, "unstaged", "c.txt").click({ modifiers: ["ControlOrMeta"] });
    await press(entry(page, "unstaged", "c.txt"), "stage-file");

    await expect(entry(page, "staged", "a.txt")).toBeVisible();
    await expect(entry(page, "staged", "c.txt")).toBeVisible();
    await expect(entry(page, "unstaged", "b.txt")).toBeVisible();
    expect(repo.git("diff", "--cached", "--name-only").trim().split("\n").sort()).toEqual(["a.txt", "c.txt"]);
  });

  test("stages from the context menu opened with the keyboard and keeps the focus in the list", async ({ signedIn: page }) => {
    const repo = sandbox.create("stage-keyboard");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    repo.write("b.txt", "new\n");
    await openWorkingTree(page, repo);
    const list = page.getByTestId("file-list");
    await list.focus();
    await page.keyboard.press("ArrowDown");

    await page.keyboard.press("Shift+F10");
    await page.getByRole("menuitem", { name: "Stage", exact: true }).click();

    await expect(group(page, "staged")).toBeVisible();
    expect(repo.git("diff", "--cached", "--name-only").trim().length).toBeGreaterThan(0);
    await expect(list).toBeFocused();
  });

  test("stages from the command panel and for the chosen file", async ({ signedIn: page }) => {
    const repo = sandbox.create("stage-panel");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    await openWorkingTree(page, repo);
    await entry(page, "unstaged", "a.txt").click();

    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("Stage file");
    await page.getByRole("option", { name: /Stage file/ }).first().click();

    await expect(entry(page, "staged", "a.txt")).toBeVisible();
    expect(repo.git("diff", "--cached", "--name-only").trim()).toBe("a.txt");
  });

  test("a conflicted entry offers no staging or discarding, only opening and marking resolved, and an unchanged entry of All files offers no action", async ({ signedIn: page }) => {
    const repo = sandbox.create("no-actions");
    repo.write("clash.txt", "base\n");
    repo.write("quiet.txt", "q\n");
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
      // The merge stops with a conflict.
    }
    await openWorkingTree(page, repo);

    const conflicted = entries(page).filter({ has: page.getByTestId("conflicted-mark") });
    await expect(conflicted).toHaveCount(1);
    await expect(conflicted.locator("button")).toHaveCount(2);
    await expect(conflicted.getByTestId("open-in-editor-file")).toHaveCount(1);
    await expect(conflicted.getByTestId("mark-resolved-file")).toHaveCount(1);
    await expect(conflicted.getByTestId("stage-file")).toHaveCount(0);
    await expect(conflicted.getByTestId("discard-file")).toHaveCount(0);
    await page.getByTestId("mode-all").click();
    const unchanged = page.getByTestId("file-entry-unchanged").first();
    await expect(unchanged).toBeVisible();
    await expect(unchanged.locator("button")).toHaveCount(0);
  });
});

test.describe("discarding changes", () => {
  test("asks first, and cancelling with Escape changes nothing", async ({ signedIn: page }) => {
    const repo = sandbox.create("discard-cancel");
    repo.write("a.txt", "one\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "one\nedited\n");
    await openWorkingTree(page, repo);

    await press(entry(page, "unstaged", "a.txt"), "discard-file");
    const dialog = page.getByTestId("confirmation");
    await expect(dialog).toContainText("Discard changes to a.txt?");
    await expect(dialog).toContainText("cannot be undone");
    await expect(page.getByTestId("confirmation-confirm")).not.toBeFocused();
    await page.keyboard.press("Escape");

    await expect(dialog).toHaveCount(0);
    await expect(entry(page, "unstaged", "a.txt")).toBeVisible();
    expect(readFileSync(join(repo.path, "a.txt"), "utf8")).toBe("one\nedited\n");
  });

  test("the raccoon stands beside the discard question, he is the only one, and the rail keeps only the lantern", async ({ signedIn: page }) => {
    const repo = sandbox.create("discard-raccoon");
    repo.write("a.txt", "one\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "one\nedited\n");
    await openWorkingTree(page, repo);
    await expect(page.getByTestId("mascot")).toHaveAttribute("data-place", "home");

    await press(entry(page, "unstaged", "a.txt"), "discard-file");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Discard changes to a.txt?");
    await expect(dialog.getByTestId("mascot")).toBeVisible();
    await expect(dialog.getByTestId("mascot")).toHaveAttribute("data-place", "question");
    await expect(page.getByTestId("mascot")).toHaveCount(1);
    await expect(page.getByTestId("lantern")).toBeVisible();
    await expect(dialog.locator(".sy-swing")).toHaveCount(0);
    await expect(page.getByTestId("confirmation-cancel")).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId("mascot")).toHaveAttribute("data-place", "home");
    await expect(page.getByTestId("mascot")).toHaveCount(1);
  });

  test("restores a modified file after the user confirms", async ({ signedIn: page }) => {
    const repo = sandbox.create("discard-file");
    repo.write("a.txt", "one\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "one\nedited\n");
    await openWorkingTree(page, repo);

    await press(entry(page, "unstaged", "a.txt"), "discard-file");
    await page.getByTestId("confirmation-confirm").click();

    await expect(entries(page)).toHaveCount(0);
    expect(readFileSync(join(repo.path, "a.txt"), "utf8")).toBe("one\n");
  });

  test("says that an untracked file will be deleted, and deletes it after confirmation", async ({ signedIn: page }) => {
    const repo = sandbox.create("discard-untracked");
    repo.write("a.txt", "one\n");
    commitAll(repo, "Start");
    repo.write("fresh.txt", "new\n");
    await openWorkingTree(page, repo);

    await press(entry(page, "unstaged", "fresh.txt"), "discard-file");
    await expect(page.getByTestId("confirmation")).toContainText("deleted permanently");
    await page.getByTestId("confirmation-confirm").click();

    await expect(entries(page)).toHaveCount(0);
    expect(existsSync(join(repo.path, "fresh.txt"))).toBe(false);
  });
});

test.describe("one write at a time", () => {
  test("stages three files in quick succession and loses none", async ({ signedIn: page }) => {
    const repo = sandbox.create("quick-clicks");
    for (const name of ["a.txt", "b.txt", "c.txt"]) repo.write(name, "x\n");
    commitAll(repo, "Start");
    for (const name of ["a.txt", "b.txt", "c.txt"]) repo.write(name, "y\n");
    await openWorkingTree(page, repo);
    await expect(entries(page)).toHaveCount(3);

    // The buttons are pressed one right after the other, without waiting for the lists to change or for the buttons to show.
    for (const name of ["a.txt", "b.txt", "c.txt"]) await entry(page, "unstaged", name).getByTestId("stage-file").dispatchEvent("click");

    await expect(entries(page).filter({ has: page.getByTestId("unstage-file") })).toHaveCount(3);
    expect(repo.git("diff", "--cached", "--name-only").trim().split("\n").sort()).toEqual(["a.txt", "b.txt", "c.txt"]);
  });

  test("shows git's message when another program holds the index lock, keeps the file unstaged and does not retry", async ({ signedIn: page }) => {
    const repo = sandbox.create("index-locked");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    await openWorkingTree(page, repo);
    const lock = join(repo.path, ".git", "index.lock");
    writeFileSync(lock, "");

    await press(entry(page, "unstaged", "a.txt"), "stage-file");

    const message = page.getByTestId("write-message");
    await expect(message).toContainText("index.lock");
    await expect(message).toContainText("Could not stage (unstaged changes):");
    await expect(entry(page, "unstaged", "a.txt")).toBeVisible();
    unlinkSync(lock);
    // Proves that the write is not tried again by itself.
    await page.waitForTimeout(600);
    expect(repo.git("diff", "--cached", "--name-only").trim()).toBe("");
    await expect(message).toBeVisible();
    await page.getByTestId("write-message-dismiss").click();
    await expect(message).toHaveCount(0);
  });

  test("does not say that the repository was changed outside Switchyard after its own write, and does after an outside change", async ({ signedIn: page }) => {
    const repo = sandbox.create("own-write");
    repo.write("a.txt", "x\n");
    repo.write("b.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    await openWorkingTree(page, repo);
    const notice = page.getByTestId("outside-notice");

    await press(entry(page, "unstaged", "a.txt"), "stage-file");
    await expect(entry(page, "staged", "a.txt")).toBeVisible();
    // Proves that the watcher's look at the app's own write brings no notice.
    await page.waitForTimeout(1500);
    await expect(notice).toHaveText("");

    repo.write("b.txt", "outside\n");
    await expect(entry(page, "unstaged", "b.txt")).toBeVisible();
    await expect(notice).toContainText("Changed outside Switchyard");
  });

  test("shows a change that an agent made to another file together with the staged one", async ({ signedIn: page }) => {
    const repo = sandbox.create("outside-during");
    repo.write("a.txt", "x\n");
    repo.write("b.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    await openWorkingTree(page, repo);

    const row = entry(page, "unstaged", "a.txt");
    await row.hover();
    repo.write("b.txt", "edited by an agent\n");
    await row.getByTestId("stage-file").click();

    await expect(entry(page, "staged", "a.txt")).toBeVisible();
    await expect(entry(page, "unstaged", "b.txt")).toBeVisible();
  });
});

test.describe("the file list across refreshes", () => {
  test("keeps the chosen entries when another program changes a third file, and stages both", async ({ signedIn: page }) => {
    const repo = sandbox.create("keep-chosen");
    for (const name of ["a.txt", "b.txt", "c.txt", "d.txt"]) repo.write(name, "x\n");
    commitAll(repo, "Start");
    for (const name of ["a.txt", "b.txt", "c.txt"]) repo.write(name, "y\n");
    await openWorkingTree(page, repo);
    await entry(page, "unstaged", "a.txt").click();
    await entry(page, "unstaged", "b.txt").click({ modifiers: ["ControlOrMeta"] });

    repo.write("d.txt", "edited by an agent\n");
    await expect(entry(page, "unstaged", "d.txt")).toBeVisible();
    await press(entry(page, "unstaged", "a.txt"), "stage-file");

    await expect(entry(page, "staged", "a.txt")).toBeVisible();
    await expect(entry(page, "staged", "b.txt")).toBeVisible();
    expect(repo.git("diff", "--cached", "--name-only").trim().split("\n").sort()).toEqual(["a.txt", "b.txt"]);
  });

  test("starts a new list, with no chosen entries, when another tab is shown", async ({ signedIn: page }) => {
    const first = sandbox.create("tab-list-a");
    const second = sandbox.create("tab-list-b");
    for (const repo of [first, second]) {
      for (const name of ["a.txt", "b.txt"]) repo.write(name, "x\n");
      commitAll(repo, "Start");
      for (const name of ["a.txt", "b.txt"]) repo.write(name, "y\n");
    }
    await openWorkingTree(page, first);
    await openWorkingTree(page, second);
    await page.getByTestId("tab").filter({ hasText: "tab-list-a" }).getByRole("tab").click();
    await entry(page, "unstaged", "a.txt").click();
    await entry(page, "unstaged", "b.txt").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.locator("[data-testid=file-entry].marked")).toHaveCount(2);

    await page.getByTestId("tab").filter({ hasText: "tab-list-b" }).getByRole("tab").click();

    await expect(entry(page, "unstaged", "a.txt")).toBeVisible();
    await expect(page.locator("[data-testid=file-entry].marked")).toHaveCount(0);
  });

  test("reads the lists once for a write, and puts the buttons of a hovered untracked row beside nothing else", async ({ signedIn: page }) => {
    const repo = sandbox.create("one-read");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    repo.write("u.txt", "new\n");
    await openWorkingTree(page, repo);
    const row = entry(page, "unstaged", "u.txt");
    const tag = row.getByTestId("untracked-mark");
    await expect(tag).toBeVisible();

    await row.hover();
    await expect(row.getByTestId("stage-file")).toBeVisible();
    await expect(tag).toBeHidden();
    await expect(row.getByTestId("file-counts")).toBeHidden();
    await page.mouse.move(0, 0);
    await expect(tag).toBeVisible();

    const reads: string[] = [];
    page.on("request", (request) => {
      if (/\/changes(\?|\/diff)/.test(request.url())) reads.push(request.url());
    });
    await press(entry(page, "unstaged", "a.txt"), "stage-file");
    await expect(entry(page, "staged", "a.txt")).toBeVisible();
    // Proves that no second read of the lists follows.
    await page.waitForTimeout(1500);

    // The unstaged and the staged list, once each.
    expect(reads.filter((url) => url.includes("/changes?")).length).toBe(2);
  });
});
