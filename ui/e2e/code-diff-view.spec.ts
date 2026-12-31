import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, focusKeys, scrollList, scrollSettled } from "./app";
import { Repo, Sandbox, git } from "./repository";
import { selectWorkingTree } from "./writing";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const entries = (page: Page) => page.getByTestId("file-entry");
const entry = (page: Page, name: string) => entries(page).filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
const folder = (page: Page, name: string) => page.getByTestId("file-folder").filter({ hasText: name });

/**
 * A click that changes what the diff shows (a layout, also the chosen one, or Whole file) and a new read of the diff put the scroll back to
 * the line that was read, two frames later. A scroll that a test sets before that is lost. The app asks for its frames first, so they have run
 * when these two have.
 */
const scrollPutBack = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

async function open(page: Page, repo: Repo) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

function commitAll(repo: Repo, message: string) {
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", message);
}

function ordinaryRepo(name: string) {
  const repo = sandbox.create(name);
  repo.write("src/a.ts", "export const value = 1;\nkeep();\n");
  repo.write("src/b.ts", "export const label = 'start';\n");
  commitAll(repo, "Start");
  const parent = repo.git("rev-parse", "HEAD").trim();
  repo.write("src/a.ts", "export const amount = 2;\nkeep();\n");
  repo.write("src/b.ts", "export const label = 'finish';\n");
  commitAll(repo, "Change values");
  return { repo, parent };
}

function specialKindsRepo(name: string) {
  const repo = sandbox.create(name);
  writeFileSync(join(repo.path, "binary.bin"), Buffer.from([0, 1, 2, 3]));
  repo.write("script.sh", "echo hello\n");
  repo.write("line-endings.txt", "one\r\ntwo\r\n");
  repo.write("src/value.ts", "export const value = 1;\nexport const label = 'start';\nkeep();\n");
  commitAll(repo, "Start");
  const first = repo.git("rev-parse", "HEAD").trim();
  const oldLink = git(repo.path, ["hash-object", "-w", "--stdin"], {}, "old-target").trim();
  repo.git("update-index", "--add", "--cacheinfo", `120000,${oldLink},link`);
  repo.git("update-index", "--add", "--cacheinfo", `160000,${first},submodule`);
  repo.git("commit", "--quiet", "--message", "Add link entries");
  repo.git("commit", "--quiet", "--allow-empty", "--message", "Advance submodule target");
  const newSubmodule = repo.git("rev-parse", "HEAD").trim();

  writeFileSync(join(repo.path, "binary.bin"), Buffer.from([0, 4, 5, 6, 7]));
  repo.write("line-endings.txt", "one\ntwo\n");
  repo.write("empty-added.txt", "");
  repo.write("src/value.ts", "export const value = 2;\nexport const label = 'finish';\nkeep();\n");
  repo.git("add", "binary.bin", "line-endings.txt", "empty-added.txt", "src/value.ts");
  repo.git("config", "core.filemode", "true");
  repo.git("update-index", "--chmod=+x", "script.sh");
  const newLink = git(repo.path, ["hash-object", "-w", "--stdin"], {}, "new-target").trim();
  repo.git("update-index", "--cacheinfo", `120000,${newLink},link`);
  repo.git("update-index", "--cacheinfo", `160000,${newSubmodule},submodule`);
  repo.git("commit", "--quiet", "--message", "Change special files");
  repo.write("empty-delete-later.txt", "");
  repo.git("add", "empty-delete-later.txt");
  repo.git("commit", "--quiet", "--message", "Add empty file to delete");
  repo.git("rm", "--quiet", "empty-delete-later.txt");
  repo.git("commit", "--quiet", "--message", "Delete empty file");
  return { repo, first, newSubmodule };
}

async function selectCommit(page: Page, subject: string) {
  const selected = row(page, subject);
  await expect(selected).toBeVisible();
  await selected.click();
  await expect(page.getByTestId("subject")).toHaveText(subject);
}

test.describe("the code diff view", () => {
  test("opens files by mouse and Enter, navigates the list, copies the path, switches layout and closes back to the same graph", async ({ signedIn: page }) => {
    const { repo, parent } = ordinaryRepo("diff-open-and-close");
    await open(page, repo);
    await selectCommit(page, "Change values");

    await entry(page, "a.ts").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await expect(page.getByTestId("diff-path")).toHaveText("src/a.ts");
    await expect(page.getByTestId("diff-target")).toContainText(`parent ${parent.slice(0, 7)}`);
    await expect(page.getByTestId("summary")).toBeVisible();
    await expect(page.getByTestId("diff-line").filter({ hasText: "export const amount = 2;" })).toBeVisible();
    await expect(page.locator(".word-added").filter({ hasText: "amount" })).toBeVisible();

    const browserName = page.context().browser()?.browserType().name();
    if (browserName !== "webkit") await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByTestId("copy-path").click();
    if (browserName !== "webkit") await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("src/a.ts");
    const codeLines = page.getByTestId("diff-line");
    const copiedSelection = await codeLines.evaluateAll((elements) => {
      const range = document.createRange();
      const firstText = document.createTreeWalker(elements[0], NodeFilter.SHOW_TEXT).nextNode()!;
      const lastWalker = document.createTreeWalker(elements[1], NodeFilter.SHOW_TEXT);
      let lastText = lastWalker.nextNode()!;
      for (let next = lastWalker.nextNode(); next; next = lastWalker.nextNode()) lastText = next;
      range.setStart(firstText, 0);
      range.setEnd(lastText, lastText.textContent!.length);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
      return selection.toString();
    });
    expect(copiedSelection).toContain("export const value = 1;");
    expect(copiedSelection).toContain("export const amount = 2;");
    expect(copiedSelection).not.toContain("−");
    expect(copiedSelection).not.toContain("+");
    await expect(page.locator(".number").first()).toHaveCSS("user-select", "none");
    if (browserName !== "webkit") {
      await page.keyboard.press(process.platform === "darwin" ? "Meta+C" : "Control+C");
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("export const value = 1;");
    }

    await page.getByTestId("layout-side-by-side").click();
    await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", "sideBySide");
    await expect(page.getByTestId("diff-side-old").first()).toBeVisible();
    await expect(page.getByTestId("diff-side-new").first()).toBeVisible();
    const viewport = page.getByTestId("diff-viewport");
    const bounds = await viewport.boundingBox();
    const [leftBounds, rightBounds] = await Promise.all([page.getByTestId("diff-side-old").first().boundingBox(), page.getByTestId("diff-side-new").first().boundingBox()]);
    expect(bounds && leftBounds && rightBounds).toBeTruthy();
    expect(leftBounds!.x).toBeGreaterThanOrEqual(bounds!.x);
    expect(leftBounds!.x + leftBounds!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width);
    expect(rightBounds!.x + rightBounds!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width);

    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("src/b.ts");
    await expect(entry(page, "b.ts")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("next-file")).toBeDisabled();
    await page.getByTestId("previous-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("src/a.ts");

    // Escape goes back to the file first, and from the file to the commit.
    await page.getByTestId("close-diff").press("Escape");
    await expect(page.getByTestId("file-list")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await expect(row(page, "Change values")).toHaveClass(/selected/);
    await expect(page.getByTestId("subject")).toHaveText("Change values");

    await page.getByTestId("file-list").focus();
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await expect(page.getByTestId("diff-path")).toHaveText("src/a.ts");
    await page.getByTestId("close-diff").click();
    await expect.poll(async () => (await (await page.request.get("/api/preferences")).json()).diffLayout).toBe("sideBySide");
    await page.reload();
    await selectCommit(page, "Change values");
    await entry(page, "a.ts").click();
    await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", "sideBySide");
  });

  test("the diff header shares file status badges and full labels through navigation", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-header-status");
    repo.write("modified.txt", "before\n");
    repo.write("deleted.txt", "remove me\n");
    repo.write("old-name.txt", "rename me\n");
    commitAll(repo, "Start");
    repo.write("modified.txt", "after\n");
    repo.git("rm", "--quiet", "deleted.txt");
    repo.git("mv", "old-name.txt", "renamed.txt");
    repo.write("added.txt", "new file\n");
    commitAll(repo, "Change file statuses");
    await open(page, repo);
    await selectCommit(page, "Change file statuses");

    const names = ["added.txt", "deleted.txt", "modified.txt", "renamed.txt"];
    const statuses = ["added", "deleted", "modified", "renamed"];
    const labels = ["Added", "Deleted", "Modified", "Renamed"];
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await entry(page, names[0]).click();
      for (let index = 0; index < names.length; index++) {
        await expect(page.getByTestId("diff-path")).toHaveText(names[index]);
        const listBadge = entry(page, names[index]).locator(".badge");
        const frame = page.getByTestId("diff-status");
        const headerBadge = frame.locator(".badge");
        const label = page.getByTestId("diff-kind");
        await expect(listBadge).toHaveAttribute("data-status", statuses[index]);
        await expect(headerBadge).toHaveAttribute("data-status", statuses[index]);
        await expect(label).toHaveText(labels[index]);
        const [listColor, headerColor] = await Promise.all([
          listBadge.evaluate((element) => getComputedStyle(element).color),
          headerBadge.evaluate((element) => getComputedStyle(element).color),
        ]);
        expect(headerColor).toBe(listColor);
        const frameStyle = await frame.evaluate((element) => {
          const style = getComputedStyle(element);
          const badge = element.querySelector<HTMLElement>(".badge")!.getBoundingClientRect();
          const text = element.querySelector<HTMLElement>(".kind")!.getBoundingClientRect();
          return {
            background: style.backgroundColor,
            padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
            badgeCenter: badge.top + badge.height / 2,
            labelCenter: text.top + text.height / 2,
          };
        });
        expect(frameStyle.background).not.toBe("rgba(0, 0, 0, 0)");
        expect(frameStyle.padding[0]).toBe(frameStyle.padding[2]);
        expect(frameStyle.padding[1]).toBe(frameStyle.padding[3]);
        expect(Math.abs(frameStyle.badgeCenter - frameStyle.labelCenter)).toBeLessThan(1);
        if (index < names.length - 1) await page.getByTestId("next-file").click();
      }
    }
    const screenshotDir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    if (screenshotDir) await page.screenshot({ path: join(screenshotDir, "d13-file-status-header.png") });

    await page.getByTestId("close-diff").click();
    repo.write("untracked.txt", "outside the commit\n");
    await selectWorkingTree(page);
    await entry(page, "untracked.txt").click();
    await expect(page.getByTestId("diff-status").locator(".badge")).toHaveAttribute("aria-label", "Added, untracked");
    await expect(page.getByTestId("diff-status")).toContainText("untracked");
  });

  test("the diff header keeps the conflicted description beside the shared status badge", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-header-conflict");
    repo.write("conflict.txt", "base\n");
    commitAll(repo, "Base");
    repo.git("switch", "--quiet", "--create", "feature");
    repo.write("conflict.txt", "feature change\n");
    commitAll(repo, "Feature edit");
    repo.git("switch", "--quiet", "main");
    repo.write("conflict.txt", "main change\n");
    commitAll(repo, "Main edit");
    try { repo.merge("feature", "Merge feature"); } catch { /* The merge conflict is the fixture. */ }
    await open(page, repo);
    await selectWorkingTree(page);
    await expect(entry(page, "conflict.txt").getByTestId("conflicted-mark")).toBeVisible();
    await entry(page, "conflict.txt").getByTestId("file-name").click();
    await expect(page.getByTestId("diff-status").locator(".badge")).toHaveAttribute("aria-label", "Modified, conflicted");
    await expect(page.getByTestId("diff-kind")).toHaveText("Modified");
    await expect(page.getByTestId("diff-status")).toContainText("conflicted");
  });

  test("opens the staged and unstaged sides of a partly staged file from their own rows", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-partly-staged");
    repo.write("partly.ts", "export const total = 1;\n");
    commitAll(repo, "Start");
    repo.write("partly.ts", "export const total = 2;\n");
    repo.git("add", "partly.ts");
    repo.write("partly.ts", "export const total = 3;\n");
    await open(page, repo);
    await selectWorkingTree(page);
    await expect(entry(page, "partly.ts")).toHaveCount(2);

    await entry(page, "partly.ts").nth(0).click();
    await expect(page.getByTestId("diff-target")).toHaveText("Working tree against the index");
    await expect(page.getByTestId("diff-line").filter({ hasText: "total = 3" })).toBeVisible();

    await entry(page, "partly.ts").nth(1).click();
    await expect(page.getByTestId("diff-target")).toHaveText("Index against HEAD");
    await expect(page.getByTestId("diff-line").filter({ hasText: "total = 2" })).toBeVisible();
    await expect(entry(page, "partly.ts").nth(1)).toHaveAttribute("aria-selected", "true");
  });

  test("navigating in tree order expands a collapsed folder and reveals the chosen file", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-tree-navigation");
    repo.write("README.md", "before\n");
    repo.write("src/a.ts", "const a = 1;\n");
    repo.write("src/b.ts", "const b = 1;\n");
    commitAll(repo, "Start");
    repo.write("README.md", "after\n");
    repo.write("src/a.ts", "const a = 2;\n");
    repo.write("src/b.ts", "const b = 2;\n");
    commitAll(repo, "Change files");
    await open(page, repo);
    await selectCommit(page, "Change files");
    await page.getByTestId("mode-tree").click();
    await folder(page, "src").click();
    await expect(entry(page, "a.ts")).toHaveCount(0);
    await entry(page, "README.md").click();

    await page.getByTestId("previous-file").click();

    await expect(page.getByTestId("diff-path")).toHaveText("src/b.ts");
    await expect(entry(page, "b.ts")).toBeVisible();
    await expect(entry(page, "b.ts")).toHaveAttribute("aria-selected", "true");
  });

  test("shows folds and whole-file context, and re-reads when whitespace is ignored", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-folds-whitespace");
    const before = Array.from({ length: 100 }, (_, index) => `const line${index} = ${index};`).join("\n") + "\n";
    const after = before.replace("const line50 = 50;", "  const line50 = 50;  ").replace("const line75 = 75;", "const line75 = 76;");
    repo.write("src/long.ts", before);
    repo.write("src/indent.ts", "const spaced = 1;\n");
    commitAll(repo, "Start");
    repo.write("src/long.ts", after);
    repo.write("src/indent.ts", "  const spaced = 1;  \n");
    commitAll(repo, "Indent and change a line");
    await open(page, repo);
    await selectCommit(page, "Indent and change a line");
    await entry(page, "long.ts").click();

    const firstFold = page.getByTestId("diff-fold").first();
    await expect(firstFold).toBeVisible();
    const foldedText = await firstFold.textContent();
    const firstFoldId = (await page.locator("button[data-testid^='fold-above-']").first().getAttribute("data-testid"))!.replace("fold-above-", "");
    await page.locator("button[data-testid^='fold-above-']").first().click();
    await expect.poll(() => firstFold.textContent()).not.toBe(foldedText);
    await page.getByTestId(`fold-all-${firstFoldId}`).click();
    await expect(page.getByTestId(`fold-all-${firstFoldId}`)).toHaveCount(0);
    await page.getByTestId("whole-file").check();
    await expect(page.getByTestId("diff-line").first()).toContainText("line0");
    const reread = page.waitForResponse((response) => {
      const request = new URL(response.url());
      return request.pathname.endsWith("/changes/diff") && request.searchParams.get("ignoreWhitespace") === "true";
    });
    const loading = page.waitForFunction(() => document.querySelector('[data-testid="diff-view"]')?.getAttribute("data-status") === "loading");
    await page.getByTestId("ignore-whitespace").check();
    await loading;
    await reread;
    await expect(page.getByTestId("diff-view")).toHaveAttribute("data-status", "ready");
    await scrollPutBack(page);
    const viewport = page.getByTestId("diff-viewport");
    await viewport.evaluate((element) => { element.scrollTop = 49 * 20; });
    await expect(page.locator('.unified-line[data-kind="context"] [data-testid="diff-line"][data-old-line="51"]')).toContainText("line50");
    await viewport.evaluate((element) => { element.scrollTop = 74 * 20; });
    await expect(page.locator(".unified-line.removed [data-testid='diff-line']")).toContainText("line75");
    await expect(page.locator(".unified-line.added [data-testid='diff-line']")).toContainText("line75");

    await entry(page, "indent.ts").click();
    await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", "whitespaceOnly");
  });

  test("Show more opens the adjacent 20 lines from either edge in both layouts", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-fold-edge-expansion");
    const rows = Array.from({ length: 500 }, (_, index) => `line${index + 1}`);
    const shortRows = Array.from({ length: 100 }, (_, index) => `short${index + 1}`);
    repo.write("fold.txt", rows.join("\n") + "\n");
    repo.write("short.txt", shortRows.join("\n") + "\n");
    commitAll(repo, "Start");
    rows[35] = "changed-upper";
    rows[464] = "changed-lower";
    repo.write("fold.txt", rows.join("\n") + "\n");
    shortRows[20] = "short-upper";
    shortRows[60] = "short-lower";
    repo.write("short.txt", shortRows.join("\n") + "\n");
    commitAll(repo, "Change two distant lines");
    await open(page, repo);
    await selectCommit(page, "Change two distant lines");
    await entry(page, "fold.txt").click();
    for (const layout of ["unified", "sideBySide"] as const) {
      if (layout === "sideBySide") {
        await page.getByTestId("close-diff").click();
        await entry(page, "fold.txt").click();
      }
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
      const gapBelow = page.locator("button[data-testid^='fold-below-']").nth(0);
      await expect(gapBelow).toBeVisible();
      const foldId = (await gapBelow.getAttribute("data-testid"))!.replace("fold-below-", "");
      await gapBelow.click();
      for (let line = 40; line <= 59; line++) {
        await expect(page.locator(`[data-new-line="${line}"]`).first()).toBeVisible();
      }
      await page.getByTestId(`fold-above-${foldId}`).click();
      for (let line = 442; line <= 461; line++) {
        await expect(page.locator(`[data-new-line="${line}"]`).first()).toBeVisible();
      }
      const revealMore = page.getByTestId(`fold-below-${foldId}`);
      // The fold now holds lines 60 to 441. Each click opens the next 20, and the next click waits for them.
      for (let last = 59; last < 441;) {
        await revealMore.click();
        last = Math.min(last + 20, 441);
        await expect(page.locator(`[data-new-line="${last}"]`).first()).toBeVisible();
      }
      await expect(revealMore).toHaveCount(0);
    }

    for (const layout of ["unified", "sideBySide"] as const) {
      await entry(page, "short.txt").click();
      await expect(page.getByTestId("diff-path")).toHaveText("short.txt");
      await expect(page.getByTestId("diff-line").filter({ hasText: "short-upper" }).first()).toBeVisible();
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
      const shortFold = page.locator("button[data-testid^='fold-below-']").nth(0);
      const shortFoldId = (await shortFold.getAttribute("data-testid"))!.replace("fold-below-", "");
      await shortFold.click();
      await expect(page.getByTestId(`fold-below-${shortFoldId}`)).toBeVisible();
      await page.getByTestId(`fold-below-${shortFoldId}`).click();
      await expect(page.getByTestId(`fold-below-${shortFoldId}`)).toHaveCount(0);
      if (layout === "unified") {
        await entry(page, "fold.txt").click();
        await expect(page.getByTestId("diff-path")).toHaveText("fold.txt");
      }
    }
  });

  test("shows git's error while keeping the header and navigation", async ({ openApp }) => {
    const repo = ordinaryRepo("diff-read-error").repo;
    const page = await openApp(async (page) => {
      await page.route(/\/changes\/diff\?/, (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "fatal: bad object deadbeef" }) }));
    });
    await open(page, repo);
    await selectCommit(page, "Change values");
    await entry(page, "a.ts").click();

    await expect(page.getByTestId("diff-error")).toHaveText("fatal: bad object deadbeef");
    await expect(page.getByTestId("diff-path")).toHaveText("src/a.ts");
    await expect(page.getByTestId("next-file")).toBeEnabled();
    await expect(page.getByTestId("close-diff")).toBeVisible();
  });

  test("labels a root commit against the empty tree", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-root-commit");
    repo.write("first.ts", "export const first = true;\n");
    commitAll(repo, "First commit");
    await open(page, repo);
    await selectCommit(page, "First commit");
    await entry(page, "first.ts").click();

    await expect(page.getByTestId("diff-target")).toContainText("against the empty tree");
  });

  test("describes binary, mode, symlink, submodule, line-ending and empty-file changes", async ({ signedIn: page }) => {
    const { repo, first, newSubmodule } = specialKindsRepo("diff-special-kinds");
    await open(page, repo);
    await selectCommit(page, "Change special files");

    const kinds: Array<[string, string, string]> = [
      ["binary.bin", "binary", "Binary file"],
      ["script.sh", "modeOnly", "File mode changed"],
      ["link", "symbolicLink", "Symbolic link target changed"],
      ["submodule", "submodule", "Submodule commit changed"],
      ["line-endings.txt", "lineEndingsOnly", "Only line endings changed"],
      ["empty-added.txt", "emptyAdded", "An empty file was added"],
    ];
    for (const [path, kind, title] of kinds) {
      await entry(page, path).click();
      await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", kind);
      await expect(page.getByTestId("diff-special")).toContainText(title);
      if (kind === "symbolicLink") {
        await expect(page.getByTestId("diff-special")).toContainText("old-target");
        await expect(page.getByTestId("diff-special")).toContainText("new-target");
      }
      if (kind === "submodule") {
        await expect(page.getByTestId("diff-special")).toContainText(first.slice(0, 7));
        await expect(page.getByTestId("diff-special")).toContainText(newSubmodule.slice(0, 7));
      }
    }
    await page.getByTestId("close-diff").click();
    await selectCommit(page, "Delete empty file");
    await entry(page, "empty-delete-later.txt").click();
    await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", "emptyDeleted");
    await expect(page.getByTestId("diff-special")).toContainText("An empty file was deleted");
  });

  test("virtualizes a 100,000-line file and can show its last line", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-100000-lines");
    const before = Array.from({ length: 100_000 }, (_, index) => `const line${index} = ${index};`).join("\n") + "\n";
    const after = before.replace("const line50000 = 50000;", "const line50000 = 50001;");
    repo.write("large.ts", before);
    commitAll(repo, "Start");
    repo.write("large.ts", after);
    commitAll(repo, "Change one line");
    await open(page, repo);
    await selectCommit(page, "Change one line");
    await entry(page, "large.ts").click();
    await page.getByTestId("whole-file").check();

    await expect.poll(() => page.getByTestId("diff-row").count()).toBeLessThan(80);
    await expect.poll(() => page.getByTestId("diff-viewport").evaluate((element) => element.scrollHeight)).toBeGreaterThanOrEqual(100_000 * 20);
    await scrollPutBack(page);
    await page.getByTestId("diff-viewport").evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await expect(page.locator('[data-testid="diff-line"][data-new-line="100000"]')).toBeVisible();
    await expect.poll(() => page.getByTestId("diff-row").count()).toBeLessThan(80);
  });

  test("uses compact 20 pixel rows in both layouts and keeps the horizontal range on the wider side", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-compact-rows");
    const before = Array.from({ length: 120 }, (_, index) => index === 60 ? `const old = "${"x".repeat(800)} OLD_TAIL";` : `const line${index} = ${index};`).join("\n") + "\n";
    repo.write("long.ts", before);
    repo.write("short.ts", "const value = 1;\n");
    commitAll(repo, "Start");
    repo.write("long.ts", before.replace(/const old = .*/, "const newer = 'short';"));
    repo.write("short.ts", "const value = 2;\n");
    commitAll(repo, "Change line tails");
    await open(page, repo);
    await selectCommit(page, "Change line tails");
    await entry(page, "long.ts").click();
    for (const layout of ["unified", "sideBySide"] as const) {
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
      await expect(page.locator(".diff-row").first()).toHaveCSS("height", "20px");
      await expect(page.getByTestId("diff-line").first()).toHaveCSS("line-height", "20px");
      await expect(page.getByTestId("diff-horizontal")).toBeVisible();
    }
    await page.getByTestId("whole-file").check();
    await page.getByTestId("diff-viewport").hover();
    await page.mouse.wheel(0, 40);
    await expect.poll(() => page.getByTestId("diff-viewport").evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("short.ts");
    await expect.poll(() => page.getByTestId("diff-horizontal").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  });

  test("updates the untouched horizontal thumb when the viewport is resized", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-resize-thumb");
    repo.write("long.txt", `before ${"x".repeat(1_600)}\n`);
    commitAll(repo, "Start");
    repo.write("long.txt", `after ${"x".repeat(1_600)}\n`);
    commitAll(repo, "Change line");
    await open(page, repo);
    await selectCommit(page, "Change line");
    await entry(page, "long.txt").click();

    const rail = page.getByTestId("diff-horizontal");
    await expect.poll(() => rail.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    if (process.platform === "darwin") {
      const ratio = async () => rail.evaluate((element) => element.clientWidth / element.scrollWidth);
      const original = await ratio();
      await page.setViewportSize({ width: 1050, height: 900 });
      await expect.poll(ratio).toBeLessThan(original);
      const narrow = await ratio();
      await page.setViewportSize({ width: 1600, height: 900 });
      await expect.poll(ratio).toBeGreaterThan(narrow);
    } else {
      const thumb = page.getByTestId("diff-horizontal-thumb");
      await expect(thumb).toBeVisible();
      const width = async () => (await thumb.boundingBox())!.width;
      const original = await width();
      await page.setViewportSize({ width: 1050, height: 900 });
      await expect.poll(width).toBeLessThan(original);
      const narrow = await width();
      await page.setViewportSize({ width: 1600, height: 900 });
      await expect.poll(width).toBeGreaterThan(narrow);

      const box = await thumb.boundingBox();
      const frame = await rail.boundingBox();
      if (!box || !frame) throw new Error("The resized scrollbar has no bounds.");
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(frame.x + frame.width - box.width / 2, box.y + box.height / 2, { steps: 8 });
      await page.mouse.up();
      await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

      const endThumb = await thumb.boundingBox();
      if (!endThumb) throw new Error("The dragged scrollbar thumb has no bounds.");
      await page.mouse.move(endThumb.x + endThumb.width / 2, endThumb.y + endThumb.height / 2);
      await page.mouse.down();
      await page.mouse.move(frame.x + endThumb.width / 2, endThumb.y + endThumb.height / 2, { steps: 8 });
      await page.mouse.up();
      await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBe(0);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test("separates the side-by-side panes and clips scrolled text to its code columns", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-pane-divider");
    const before = `const before = "${"x".repeat(1_200)} OLD_TAIL";\nkeep();\n`;
    repo.write("long.ts", before);
    commitAll(repo, "Start");
    repo.write("long.ts", before.replace(/const before = .*/, "const after = 'short';"));
    commitAll(repo, "Change line");
    await open(page, repo);
    await selectCommit(page, "Change line");
    await entry(page, "long.ts").click();
    await page.getByTestId("layout-side-by-side").click();
    await page.getByTestId("whole-file").check();

    const rail = page.getByTestId("diff-horizontal");
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await rail.evaluate((element) => { element.scrollLeft = 160; });
      const oldCode = page.locator("[data-testid='diff-side-old'] code[data-old-line='1']");
      const clip = oldCode.locator("xpath=..");
      await expect.poll(() => oldCode.evaluate((element) => element.getBoundingClientRect().left < element.parentElement!.getBoundingClientRect().left)).toBe(true);
      const gutterPoint = await page.locator("[data-testid='diff-side-old'] .number").first().evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
      });
      const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest(".token") !== null, gutterPoint);
      expect(hit).toBe(false);
      await expect(clip).toHaveCSS("overflow", "hidden");

      const pairedRow = oldCode.locator("xpath=ancestor::div[contains(@class,'paired-row')]");
      const divider = await pairedRow.evaluate((element) => {
        const style = getComputedStyle(element, "::after");
        const bounds = element.getBoundingClientRect();
        return {
          x: bounds.left + bounds.width / 2,
          border: style.borderLeftWidth,
          color: style.borderLeftColor,
          top: style.top,
          bottom: style.bottom,
          pointerEvents: style.pointerEvents,
        };
      });
      expect(divider.border).toBe("1px");
      expect(divider.color).not.toBe("rgba(0, 0, 0, 0)");
      expect(divider.top).toBe("0px");
      expect(divider.bottom).toBe("0px");
      expect(divider.pointerEvents).toBe("none");
      await expect.poll(() => pairedRow.evaluate((element, center) => Math.abs(element.getBoundingClientRect().left + element.getBoundingClientRect().width / 2 - center) < 1, divider.x)).toBe(true);

      const screenshotDir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
      if (screenshotDir) await page.screenshot({ path: join(screenshotDir, `d16-pane-divider-${theme}.png`) });

      await page.getByTestId("layout-unified").click();
      await rail.evaluate((element) => { element.scrollLeft = 160; });
      const unifiedCode = page.locator(".unified-line code[data-old-line='1']");
      await expect.poll(() => unifiedCode.evaluate((element) => element.getBoundingClientRect().left < element.parentElement!.getBoundingClientRect().left)).toBe(true);
      const unifiedGutterPoint = await page.locator(".unified-line .old-number").first().evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
      });
      const unifiedHit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest(".token") !== null, unifiedGutterPoint);
      expect(unifiedHit).toBe(false);
      await expect(unifiedCode.locator("xpath=..")).toHaveCSS("overflow", "hidden");
      await page.getByTestId("layout-side-by-side").click();
    }
  });

  test("horizontal range reaches the widest CJK line despite longer mixed and ASCII lines", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-unicode-width");
    const wideBefore = `const cjk = "${"漢".repeat(150)} CJK_OLD";`;
    const wideAfter = `const cjk = "${"漢".repeat(150)} CJK_TAIL";`;
    const asciiBefore = `const ascii = "${"W".repeat(200)}é ASCII_OLD";`;
    const asciiAfter = `const ascii = "${"W".repeat(200)}é ASCII_TAIL";`;
    const before = Array.from({ length: 100 }, (_, index) => index === 20 ? wideBefore : index === 70 ? asciiBefore : `line${index}`).join("\n") + "\n";
    repo.write("unicode.txt", before);
    commitAll(repo, "Start");
    repo.write("unicode.txt", before.replace(wideBefore, wideAfter).replace(asciiBefore, asciiAfter));
    commitAll(repo, "Change wide lines");
    await open(page, repo);
    await selectCommit(page, "Change wide lines");
    await entry(page, "unicode.txt").click();
    const rail = page.getByTestId("diff-horizontal");
    const tail = page.locator(".token").filter({ hasText: "CJK_TAIL" }).last();
    const reachesTail = () => tail.evaluate((element) => {
      const text = element.getBoundingClientRect();
      const side = element.closest<HTMLElement>(".side-line");
      const clip = side ?? document.querySelector<HTMLElement>('[data-testid="diff-viewport"]')!;
      const bounds = clip.getBoundingClientRect();
      return text.left >= bounds.left - 1 && text.right <= bounds.right + 1;
    });
    const wholeFile = page.getByTestId("whole-file");
    const viewport = page.getByTestId("diff-viewport");
    // The range grows after a resize, once the view has measured its new width, and a position set before that is clamped to the old
    // maximum. So each poll goes to the end again before it reads.
    const goToEnd = () => rail.evaluate((element) => { element.scrollLeft = element.scrollWidth; return element.scrollLeft >= element.scrollWidth - element.clientWidth - 1; });
    const assertTailAtMaximum = async () => {
      await expect.poll(async () => { await goToEnd(); return reachesTail(); }).toBe(true);
    };
    for (const layout of ["unified", "sideBySide"] as const) {
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
      for (const markers of [false, true]) {
        if (markers) await wholeFile.check();
        else await wholeFile.uncheck();
        if (markers) await expect(page.getByTestId("diff-overview")).toBeVisible();
        else await expect(page.getByTestId("diff-overview")).toHaveCount(0);

        await assertTailAtMaximum();
        await page.setViewportSize({ width: 1100, height: 900 });
        await assertTailAtMaximum();

        if (markers) {
          const top = await viewport.evaluate((element) => element.scrollTop);
          const horizontal = await rail.evaluate((element) => element.scrollLeft);
          await viewport.hover();
          await page.mouse.wheel(0, 80);
          await expect.poll(() => viewport.evaluate((element) => element.scrollTop)).toBeGreaterThan(top);
          await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBe(horizontal);
          await expect.poll(reachesTail).toBe(true);
          await assertTailAtMaximum();
        }

        await page.setViewportSize({ width: 1440, height: 900 });
        await assertTailAtMaximum();
      }
    }
  });

  test("whole-file overview marks distant additions, removals and paired replacements in both layouts and themes", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-overview-markers");
    const before = Array.from({ length: 1_000 }, (_, index) => `line${index}`).join("\n") + "\n";
    repo.write("overview.txt", before);
    commitAll(repo, "Start");
    const lines = before.trimEnd().split("\n");
    lines[10] = "replacement";
    lines.splice(500, 1);
    lines.splice(800, 0, "distant addition");
    repo.write("overview.txt", lines.join("\n") + "\n");
    commitAll(repo, "Change distant regions");
    await open(page, repo);
    await selectCommit(page, "Change distant regions");
    await entry(page, "overview.txt").click();
    await page.getByTestId("whole-file").check();
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      for (const layout of ["unified", "sideBySide"] as const) {
        await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
        const markers = page.locator("[data-testid='diff-overview'] .overview-marker");
        await expect(markers.filter({ has: page.locator('[data-kind="replacement"]') })).toHaveCount(0);
        await expect(page.locator(".overview-marker[data-kind='replacement']").first()).toBeVisible();
        await expect(page.locator(".overview-marker[data-kind='removed']").first()).toBeVisible();
        await expect(page.locator(".overview-marker[data-kind='added']").first()).toBeVisible();
        const tops = await page.locator(".overview-marker").evaluateAll((els) => els.map((el) => Number.parseFloat((el as HTMLElement).style.top)));
        expect(Math.max(...tops)).toBeGreaterThan(50);
        const bounds = await page.getByTestId("diff-viewport").evaluate((viewport) => {
          const viewportBounds = viewport.getBoundingClientRect();
          const strip = document.querySelector<HTMLElement>("[data-testid='diff-overview']")!;
          const stripBounds = strip.getBoundingClientRect();
          const markers = [...strip.querySelectorAll<HTMLElement>(".overview-marker")].map((marker) => ({
            top: Number.parseFloat(marker.style.top),
            height: Number.parseFloat(marker.style.height),
          }));
          return {
            viewportRight: viewportBounds.right,
            stripLeft: stripBounds.left,
            stripWidth: stripBounds.width,
            pointerEvents: getComputedStyle(strip).pointerEvents,
            markers,
          };
        });
        expect(bounds.stripLeft).toBeGreaterThanOrEqual(bounds.viewportRight - 1);
        expect(bounds.stripWidth).toBeGreaterThan(7);
        expect(bounds.pointerEvents).toBe("none");
        expect(bounds.markers.every((marker, index) => index === 0 || bounds.markers[index - 1].top + bounds.markers[index - 1].height <= marker.top + 0.1)).toBe(true);
        if (theme === "dark" && layout === "sideBySide") {
          const strip = page.getByTestId("diff-overview");
          const viewport = page.getByTestId("diff-viewport");
          const startTop = await viewport.evaluate((element) => element.scrollTop);
          const markerTop = await strip.locator(".overview-marker").first().evaluate((element) => element.getBoundingClientRect().top);
          await viewport.hover();
          await page.mouse.wheel(0, 900);
          await expect.poll(() => viewport.evaluate((element) => element.scrollTop)).toBeGreaterThan(startTop);
          expect(await strip.locator(".overview-marker").first().evaluate((element) => element.getBoundingClientRect().top)).toBe(markerTop);
          const screenshotDir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
          if (screenshotDir) await page.screenshot({ path: join(screenshotDir, "d13-whole-file-strip.png") });
        }
      }
    }
  });

  test("marks beside the scrollbar follow the rows shown when more context is shown, in both layouts and themes", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-overview-context");
    const before = Array.from({ length: 300 }, (_, index) => `line${index}`).join("\n") + "\n";
    repo.write("context.txt", before);
    repo.write("small.txt", "one\ntwo\n");
    commitAll(repo, "Start");
    const lines = before.trimEnd().split("\n");
    lines[20] = "replaced";
    lines.splice(280, 1);
    repo.write("context.txt", lines.join("\n") + "\n");
    repo.write("small.txt", "one\nTWO\n");
    commitAll(repo, "Change two places");
    await open(page, repo);
    await selectCommit(page, "Change two places");
    await entry(page, "context.txt").click();
    const screenshotDir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    const overview = page.getByTestId("diff-overview");
    const tops = () => page.locator("[data-testid='diff-overview'] .overview-marker").evaluateAll((els) => els.map((el) => Number.parseFloat((el as HTMLElement).style.top)));
    for (const layout of ["unified", "sideBySide"] as const) {
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
      // Open the file again for the closed view: everything fits, so there is no strip.
      await entry(page, "small.txt").click();
      await expect(page.getByTestId("diff-path")).toHaveText("small.txt");
      await entry(page, "context.txt").click();
      await expect(page.getByTestId("diff-path")).toHaveText("context.txt");
      const folds = page.getByTestId("diff-fold");
      await expect(folds).toHaveCount(3);
      await expect(overview).toHaveCount(0);
      const middle = folds.nth(1);
      // Show more until the rows no longer fit.
      await middle.locator("button[data-testid^='fold-below-']").click();
      for (let step = 0; step < 3; step++) await middle.locator("button[data-testid^='fold-above-']").click();
      await expect(overview).toBeVisible();
      const early = await tops();
      expect(early).toHaveLength(2);
      expect(early[0]).toBeLessThan(early[1]);
      // Among the rows shown, not among the 300 lines: the first change is near the top, the second one near the bottom.
      expect(early[0]).toBeLessThan(12);
      expect(early[1]).toBeGreaterThan(55);
      // The run partly shown, in both themes, for the pictures.
      await middle.scrollIntoViewIfNeeded();
      for (const theme of ["light", "dark"] as const) {
        await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
        if (screenshotDir) await page.screenshot({ path: join(screenshotDir, `dev-012-context-marks-${layout === "unified" ? "unified" : "side-by-side"}-${theme}.png`) });
      }
      await middle.locator("button[data-testid^='fold-all-']").click();
      await expect.poll(async () => (await tops())[1]).toBeGreaterThan(early[1]);
    }

    // Switch files: nothing of the first file remains.
    await entry(page, "small.txt").click();
    await expect(page.getByTestId("diff-path")).toHaveText("small.txt");
    await expect(overview).toHaveCount(0);
    await entry(page, "context.txt").click();
    await expect(page.getByTestId("diff-path")).toHaveText("context.txt");
    await page.getByTestId("whole-file").check();
    await expect(overview).toBeVisible();
    expect(await tops()).toHaveLength(2);
    // Whole file follows the same rule: a file whose rows fit has no strip. Whole file stays on for the next file.
    await entry(page, "small.txt").click();
    await expect(page.getByTestId("diff-path")).toHaveText("small.txt");
    await expect(page.getByTestId("whole-file")).toBeChecked();
    // Two frames, so that the view has rendered with Whole file on before the absence is read.
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(overview).toHaveCount(0);
  });

  test("a run of hidden lines offers only the directions that exist, in buttons that fit the row", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-fold-ends");
    const before = Array.from({ length: 30 }, (_, index) => `line${index + 1}`).join("\n") + "\n";
    repo.write("ends.txt", before);
    commitAll(repo, "Start");
    repo.write("ends.txt", before.replace("line8\n", "changed8\n"));
    commitAll(repo, "Change line 8");
    await open(page, repo);
    await selectCommit(page, "Change line 8");
    await entry(page, "ends.txt").click();
    const screenshotDir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    for (const layout of ["unified", "sideBySide"] as const) {
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
      const folds = page.getByTestId("diff-fold");
      await expect(folds).toHaveCount(2);
      const [first, last] = [folds.nth(0), folds.nth(1)];
      await expect(first).toContainText("4 unchanged lines hidden");
      await expect(first.getByRole("button", { name: /^Show more above/ })).toBeVisible();
      await expect(first.getByRole("button", { name: /^Show all/ })).toBeVisible();
      await expect(first.getByRole("button", { name: /^Show more below/ })).toHaveCount(0);
      await expect(last).toContainText("19 unchanged lines hidden");
      await expect(last.getByRole("button", { name: /^Show more below/ })).toBeVisible();
      await expect(last.getByRole("button", { name: /^Show all/ })).toBeVisible();
      await expect(last.getByRole("button", { name: /^Show more above/ })).toHaveCount(0);
      for (const fold of [first, last]) {
        const fit = await fold.evaluate((element) => {
          const row = element.closest<HTMLElement>(".diff-row")!.getBoundingClientRect();
          const text = element.querySelector<HTMLElement>(".fold-count")!.getBoundingClientRect();
          return [...element.querySelectorAll("button")].map((button) => {
            const box = button.getBoundingClientRect();
            return { inside: box.top >= row.top && box.bottom <= row.bottom, bordered: getComputedStyle(button).borderTopWidth, beside: box.left >= text.right, height: box.height };
          });
        });
        for (const button of fit) {
          expect(button.inside).toBe(true);
          expect(button.bordered).toBe("1px");
          expect(button.beside).toBe(true);
          expect(button.height).toBeLessThanOrEqual(18.5);
        }
      }
      if (screenshotDir && layout === "unified") {
        await page.getByTestId("diff-fold").nth(1).scrollIntoViewIfNeeded();
        await page.screenshot({ path: join(screenshotDir, "dev-012-run-at-end.png") });
      }
    }
    // The focus ring of a button sits inside the button, so the row never cuts it, and the focus goes to the diff body when its row goes.
    const focusIsInBody = () => page.evaluate(() => document.activeElement?.closest("[data-testid='diff-viewport']") !== null);
    const first = page.getByTestId("diff-fold").first().getByRole("button", { name: /^Show more above/ });
    await first.focus();
    await page.keyboard.press(focusKeys.previous);
    await page.keyboard.press(focusKeys.next);
    const ring = await first.evaluate((element) => {
      const row = element.closest<HTMLElement>(".diff-row")!.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { offset: Number.parseFloat(style.outlineOffset), width: Number.parseFloat(style.outlineWidth), inside: box.top >= row.top && box.bottom <= row.bottom };
    });
    expect(ring.offset).toBeLessThanOrEqual(-ring.width);
    expect(ring.inside).toBe(true);
    // Show more that empties the run (4 hidden lines, 20 shown), then Show all.
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("diff-fold")).toHaveCount(1);
    await expect.poll(focusIsInBody).toBe(true);
    await page.getByTestId("diff-fold").getByRole("button", { name: /^Show all/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("diff-fold")).toHaveCount(0);
    await expect.poll(focusIsInBody).toBe(true);
  });

  test("after Show all in a later run the focus goes to the next control and Tab continues from there", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-fold-focus");
    const before = Array.from({ length: 640 }, (_, index) => `line${index + 1}`).join("\n") + "\n";
    repo.write("long.txt", before);
    commitAll(repo, "Start");
    const lines = before.trimEnd().split("\n");
    for (let index = 20; index < 640; index += 40) lines[index] = `changed${index + 1}`;
    repo.write("long.txt", lines.join("\n") + "\n");
    commitAll(repo, "Change every 40th line");
    await open(page, repo);
    await selectCommit(page, "Change every 40th line");
    await entry(page, "long.txt").click();
    const viewport = page.getByTestId("diff-viewport");
    await expect(page.getByTestId("diff-fold").first()).toBeVisible();
    for (const layout of ["unified", "sideBySide"] as const) {
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
      await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", layout);
      await scrollPutBack(page);
      await viewport.evaluate((element) => { element.scrollTop = 1200; });
      await expect.poll(() => viewport.evaluate((element) => element.scrollTop)).toBe(1200);
      // Two frames, so that the virtual list has redrawn at the new scroll position before a fold is chosen.
      await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      const fold = page.getByTestId("diff-fold").nth(2);
      await expect(fold).toBeVisible();
      const id = ((await fold.getByRole("button", { name: /^Show all/ }).getAttribute("data-testid")) ?? "").replace("fold-all-", "");
      const all = page.getByTestId(`fold-all-${id}`);
      // The button is drawn and the scroll has settled after the layout switch before the focus is set.
      await expect(all).toBeVisible();
      await expect.poll(() => viewport.evaluate((element) => element.scrollTop)).toBe(1200);
      await all.focus();
      const top = await viewport.evaluate((element) => element.scrollTop);
      await page.keyboard.press("Enter");
      await expect(page.getByTestId(`fold-all-${id}`)).toHaveCount(0);
      // Two frames, so that the virtual list has redrawn after Show all before the test acts on a fold.
      await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      // The focus is on a button of a row after the vanished run, and Tab goes on from there without moving the view.
      const place = () => page.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        const row = active?.closest<HTMLElement>(".diff-row");
        return { testid: active?.dataset["testid"] ?? null, inRow: row !== null && row !== undefined, top: row?.getBoundingClientRect().top ?? null, scroll: document.querySelector("[data-testid='diff-viewport']")!.scrollTop };
      });
      // The landing is settled when two reads 100 ms apart agree; the focus may still move once after the first row holds it.
      let last: Awaited<ReturnType<typeof place>> | undefined;
      await expect.poll(async () => {
        const again = await place();
        const settled = again.inRow && again.testid === last?.testid && again.top === last?.top;
        last = again;
        return settled;
      }, { intervals: [100] }).toBe(true);
      const landed = last!;
      // Next run's button when it is drawn (always in unified); otherwise a row at the run's place, never a control above it.
      const branch = landed.testid?.startsWith("fold-") ? "button" : "row";
      test.info().annotations.push({ type: `branch-${layout}`, description: branch });
      if (layout === "unified") expect(branch).toBe("button");
      if (branch === "button") expect(Number(landed.testid!.split("-").pop())).toBeGreaterThan(Number(id));
      else expect(landed.testid).toBe("diff-row");
      expect(landed.scroll).toBe(top);
      await page.keyboard.press("Tab");
      const next = await place();
      // Tab may bring the next button into view, but never moves the view back up to the first run of the file.
      expect(next.scroll).toBeGreaterThanOrEqual(top - 1);
      expect(next.testid ?? "").not.toBe(landed.testid);
      await page.getByTestId("layout-unified").click();
    }
  });

  test("after Show all on the last run of a file the focus stays in the list and Tab does not move the view up", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-fold-last");
    const before = Array.from({ length: 640 }, (_, index) => `line${index + 1}`).join("\n") + "\n";
    repo.write("long.txt", before);
    commitAll(repo, "Start");
    const lines = before.trimEnd().split("\n");
    for (let index = 20; index < 640; index += 40) lines[index] = `changed${index + 1}`;
    repo.write("long.txt", lines.join("\n") + "\n");
    commitAll(repo, "Change every 40th line");
    await open(page, repo);
    await selectCommit(page, "Change every 40th line");
    await entry(page, "long.txt").click();
    const viewport = page.getByTestId("diff-viewport");
    await expect(page.getByTestId("diff-fold").first()).toBeVisible();
    for (const layout of ["unified", "sideBySide"] as const) {
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
      await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", layout);
      await scrollPutBack(page);
      // To the end, with the end of the file drawn, so that the last fold is the one of the last run.
      await scrollList(viewport, 1_000_000);
      const all = page.getByTestId("diff-fold").last().getByRole("button", { name: /^Show all/ });
      await expect(all).toBeVisible();
      await expect.poll(() => viewport.evaluate((element) => element.scrollTop + element.clientHeight >= element.scrollHeight - 1)).toBe(true);
      await all.focus();
      const top = await viewport.evaluate((element) => element.scrollTop);
      const gone = await all.getAttribute("data-testid");
      await page.keyboard.press("Enter");
      await expect(page.getByTestId(gone!)).toHaveCount(0);
      // Two frames, so that the virtual list has redrawn after Show all before the test acts on a fold.
      await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      const place = () => page.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        return { inRow: active?.closest(".diff-row") != null, tag: active?.tagName ?? "", scroll: document.querySelector("[data-testid='diff-viewport']")!.scrollTop };
      });
      await expect.poll(async () => (await place()).inRow).toBe(true);
      const landed = await place();
      expect(landed.tag).toBe("DIV");
      expect(landed.scroll).toBe(top);
      await page.keyboard.press("Tab");
      // Tab leaves the list forward; it never goes to a run row above and never scrolls up.
      await expect.poll(async () => (await place()).scroll).toBeGreaterThanOrEqual(top - 1);
      const next = await place();
      expect(next.inRow).toBe(false);
      await page.getByTestId("layout-unified").click();
    }
  });

  // A run whose next button is not drawn (the long middle run) and the last run of the file, in both layouts.
  for (const scenario of ["long run", "last run"] as const) {
    for (const layout of ["unified", "sideBySide"] as const) {
      test(`the arrow and page keys keep scrolling after Show all lands the focus on a row (${scenario}, ${layout})`, async ({ signedIn: page }) => {
        const repo = sandbox.create(`diff-fold-keys-${scenario.replace(" ", "-")}-${layout}`);
        const before = Array.from({ length: 700 }, (_, index) => `line${index + 1}`).join("\n") + "\n";
        repo.write("long.txt", before);
        commitAll(repo, "Start");
        const lines = before.trimEnd().split("\n");
        lines[24] = "changed25";
        lines[424] = "changed425";
        repo.write("long.txt", lines.join("\n") + "\n");
        commitAll(repo, "Change two lines");
        await open(page, repo);
        await selectCommit(page, "Change two lines");
        await entry(page, "long.txt").click();
        const viewport = page.getByTestId("diff-viewport");
        await expect(page.getByTestId("diff-fold").first()).toBeVisible();
        await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
        await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", layout);
        await scrollPutBack(page);
        const last = scenario === "last run";
        await viewport.evaluate((element, toEnd) => { element.scrollTop = toEnd ? element.scrollHeight : 0; }, last);
        const all = (last ? page.getByTestId("diff-fold").last() : page.getByTestId("diff-fold").nth(1)).getByRole("button", { name: /^Show all/ });
        await expect(all).toBeVisible();
        const testid = await all.getAttribute("data-testid");
        await all.focus();
        const start = await viewport.evaluate((element) => element.scrollTop);
        await page.keyboard.press("Enter");
        await expect(page.getByTestId(testid!)).toHaveCount(0);
        await expect.poll(() => page.evaluate(() => document.activeElement?.closest(".diff-row") != null)).toBe(true);
        // The keys scroll the diff on every press, as they do with the focus in the diff body.
        // The first key does not depend on the engine's default scrolling from a row (WebKit on a Mac skips it): the product scrolls by hand and prevents the default.
        await page.evaluate(() => {
          (window as unknown as { __keyPrevented: boolean[] }).__keyPrevented = [];
          document.addEventListener("keydown", (event) => (window as unknown as { __keyPrevented: boolean[] }).__keyPrevented.push(event.defaultPrevented), { once: true });
        });
        let previous = start;
        for (const key of ["ArrowDown", "ArrowDown", "PageDown", "PageDown"]) {
          await page.keyboard.press(key);
          await expect.poll(() => viewport.evaluate((element) => element.scrollTop), { message: `${key}` }).toBeGreaterThan(previous);
          previous = await scrollSettled(viewport);
          if (key === "ArrowDown" && previous - start <= 41) {
            expect(await page.evaluate(() => (window as unknown as { __keyPrevented: boolean[] }).__keyPrevented)).toEqual([true]);
            expect(previous - start).toBeGreaterThanOrEqual(39);
          }
        }
      });
    }
  }

  test("the shared horizontal thumb and wheel use the wider side while vertical scroll stays independent", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-side-scroll");
    const longLine = `const before = "${"x".repeat(800)} OLD_TAIL";`;
    const before = Array.from({ length: 100 }, (_, index) => index === 40 ? longLine : `const line${index} = ${index};`).join("\n") + "\n";
    const after = before.replace(longLine, "const after = 'short';");
    repo.write("long.ts", before);
    commitAll(repo, "Start");
    repo.write("long.ts", after);
    commitAll(repo, "Change line tails");
    await open(page, repo);
    await selectCommit(page, "Change line tails");
    await entry(page, "long.ts").click();
    const rail = page.getByTestId("diff-horizontal");
    await expect.poll(() => rail.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    await rail.evaluate((element) => { element.scrollLeft = 0; });
    await page.getByTestId("diff-viewport").hover();
    await page.mouse.wheel(100, 0);
    await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBe(100);

    await page.getByTestId("layout-side-by-side").click();
    await page.getByTestId("whole-file").check();
    await rail.evaluate((element) => { element.scrollLeft = 0; });
    const oldSide = page.getByTestId("diff-side-old").first();
    const newSide = page.getByTestId("diff-side-new").first();
    await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBe(0);
    const oldCode = page.locator("[data-testid='diff-side-old'] code").first();
    // WebKit can update the rail before Angular applies the scroll position to its translated code rows.
    const codeTranslation = () => oldCode.evaluate((element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).m41);
    await expect.poll(codeTranslation).toBe(0);
    const oldCodeStart = await oldCode.evaluate((element) => element.getBoundingClientRect().x);
    await oldSide.hover();
    await page.mouse.wheel(100, 0);
    await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBe(100);
    await expect.poll(codeTranslation).toBe(-100);
    await expect.poll(() => oldCode.evaluate((element) => element.getBoundingClientRect().x)).toBe(oldCodeStart - 100);
    await newSide.hover();
    await page.mouse.wheel(100, 0);
    await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBe(200);
    const beforeDiagonal = await rail.evaluate((element) => element.scrollLeft);
    const beforeDiagonalTop = await page.getByTestId("diff-viewport").evaluate((element) => element.scrollTop);
    await oldSide.hover();
    await page.mouse.wheel(100, 30);
    await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBe(beforeDiagonal + 100);
    await expect.poll(() => page.getByTestId("diff-viewport").evaluate((element) => element.scrollTop)).toBeGreaterThan(beforeDiagonalTop);
    const oldTail = page.locator("[data-testid='diff-side-old'] .token").filter({ hasText: "OLD_TAIL" });
    const oldTailRow = oldTail.locator("xpath=ancestor::div[contains(@class,'side-line')]");
    // Put the old tail row in the viewport with real vertical input. The right-edge wheel
    // check must target visible code, not the toolbar above the virtual viewport.
    await page.getByTestId("diff-viewport").hover();
    await page.mouse.wheel(0, 500);
    await expect(oldTailRow).toBeInViewport();
    const visibleAtRight = async (tail: typeof oldTail) => tail.evaluate((element) => {
      const viewport = document.querySelector<HTMLElement>('[data-testid="diff-viewport"]')!;
      const text = element.getBoundingClientRect();
      const side = element.closest<HTMLElement>(".side-line")!.getBoundingClientRect();
      const view = viewport.getBoundingClientRect();
      return text.right <= side.right + 1 && text.right > side.left && text.top >= view.top && text.bottom <= view.bottom;
    });
    const beforeTop = await page.getByTestId("diff-viewport").evaluate((element) => element.scrollTop);
    if (process.platform === "darwin") {
      await expect(page.getByTestId("diff-horizontal-thumb")).toHaveCount(0);
    } else {
      const thumb = page.getByTestId("diff-horizontal-thumb");
      await expect(thumb).toBeVisible();
      const box = await thumb.boundingBox();
      const frame = await rail.boundingBox();
      if (!box || !frame) throw new Error("The horizontal scroll thumb has no bounds.");
      const beforeDrag = await rail.evaluate((element) => element.scrollLeft);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(frame.x + frame.width / 2 + box.width / 2, box.y + box.height / 2, { steps: 8 });
      await page.mouse.up();
      await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBeGreaterThan(beforeDrag);
      await expect.poll(() => rail.evaluate((element) => element.scrollLeft < element.scrollWidth - element.clientWidth)).toBe(true);
    }
    const beforeRightWheel = await rail.evaluate((element) => element.scrollLeft);
    await oldTailRow.hover();
    await page.mouse.wheel(8000, 0);
    await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBeGreaterThan(beforeRightWheel);
    await expect(oldTailRow).toBeInViewport();
    await expect.poll(() => visibleAtRight(oldTail)).toBe(true);
    const horizontalAtVerticalTest = await rail.evaluate((element) => element.scrollLeft);
    await page.getByTestId("diff-viewport").hover();
    await page.mouse.wheel(0, 40);
    await expect.poll(() => page.getByTestId("diff-viewport").evaluate((element) => element.scrollTop)).toBeGreaterThan(beforeTop);
    await expect(rail).toHaveJSProperty("scrollLeft", horizontalAtVerticalTest);
  });

  test("offers to load a diff over five megabytes, then shows it when requested", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-over-size-limit");
    const before = "a".repeat(5_300_000);
    repo.write("generated.txt", before);
    commitAll(repo, "Start");
    repo.write("generated.txt", `b${before.slice(1)}`);
    commitAll(repo, "Change generated file");
    await open(page, repo);
    await selectCommit(page, "Change generated file");
    await entry(page, "generated.txt").click();

    await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", "tooLarge");
    await expect(page.getByTestId("diff-special")).toContainText("5.1 MB");
    await page.getByTestId("show-anyway").click();

    await expect(page.getByTestId("diff-view")).toHaveAttribute("data-status", "ready");
    await expect(page.getByTestId("diff-special")).toHaveCount(0);
    await expect(page.getByTestId("diff-line").first()).toBeVisible();
    await expect(page.getByTestId("highlight-skipped")).toBeVisible();
  });

  test("writes D4 light and dark screenshots for both layouts and the special kinds when opted in", async ({ signedIn: page }) => {
    test.setTimeout(180_000);
    const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    test.skip(!folder, "Set SWITCHYARD_SCREENSHOT_DIR to write review screenshots.");
    const { repo } = specialKindsRepo("diff-screenshots");
    await open(page, repo);
    mkdirSync(folder!, { recursive: true });
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await selectCommit(page, "Change special files");
      for (const layout of ["unified", "sideBySide"] as const) {
        await entry(page, "value.ts").click();
        await expect(page.getByTestId("diff-view")).toHaveAttribute("data-status", "ready");
        await expect(page.locator('[data-testid="diff-line"] .token[style*="--token-light"]').first()).toBeVisible();
        await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
        await page.screenshot({ path: join(folder!, `dev-d4-${theme}-${layout}.png`) });
      }
      for (const [path, kind] of [["binary.bin", "binary"], ["script.sh", "mode"], ["link", "symlink"], ["submodule", "submodule"], ["line-endings.txt", "line-endings"], ["empty-added.txt", "empty-added"]] as const) {
        await entry(page, path).click();
        const actualKind = ({ mode: "modeOnly", symlink: "symbolicLink", "line-endings": "lineEndingsOnly", "empty-added": "emptyAdded", binary: "binary", submodule: "submodule" } as const)[kind];
        await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", actualKind);
        await page.screenshot({ path: join(folder!, `dev-d4-${theme}-${kind}.png`) });
      }
      await page.getByTestId("close-diff").click();
      await selectCommit(page, "Delete empty file");
      await entry(page, "empty-delete-later.txt").click();
      await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", "emptyDeleted");
      await page.screenshot({ path: join(folder!, `dev-d4-${theme}-empty-deleted.png`) });
      await page.getByTestId("close-diff").click();
    }
  });
});
