import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox, git } from "./repository";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const entries = (page: Page) => page.getByTestId("file-entry");
const entry = (page: Page, name: string) => entries(page).filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
const folder = (page: Page, name: string) => page.getByTestId("file-folder").filter({ hasText: name });
const wipRow = (page: Page) => graph(page).locator("app-graph-row.wip");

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

    await page.getByTestId("close-diff").press("Escape");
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

  test("opens the staged and unstaged sides of a partly staged file from their own rows", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-partly-staged");
    repo.write("partly.ts", "export const total = 1;\n");
    commitAll(repo, "Start");
    repo.write("partly.ts", "export const total = 2;\n");
    repo.git("add", "partly.ts");
    repo.write("partly.ts", "export const total = 3;\n");
    await open(page, repo);
    await wipRow(page).click();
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
    await page.locator("button[data-testid^='fold-above-']").first().click();
    await expect.poll(() => firstFold.textContent()).not.toBe(foldedText);
    await page.locator("button[data-testid^='fold-all-']").first().click();
    await expect.poll(() => page.getByTestId("diff-fold").count()).toBe(1);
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
    const viewport = page.getByTestId("diff-viewport");
    await viewport.evaluate((element) => { element.scrollTop = 49 * 26; });
    await expect(page.locator('.unified-line[data-kind="context"] [data-testid="diff-line"][data-old-line="51"]')).toContainText("line50");
    await viewport.evaluate((element) => { element.scrollTop = 74 * 26; });
    await expect(page.locator(".unified-line.removed [data-testid='diff-line']")).toContainText("line75");
    await expect(page.locator(".unified-line.added [data-testid='diff-line']")).toContainText("line75");

    await entry(page, "indent.ts").click();
    await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", "whitespaceOnly");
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
    await page.getByTestId("diff-viewport").evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await expect(page.locator('[data-testid="diff-line"][data-new-line="100000"]')).toBeVisible();
    await expect.poll(() => page.getByTestId("diff-row").count()).toBeLessThan(80);
  });

  test("side-by-side horizontal scrolling reaches the end of both long lines", async ({ signedIn: page }) => {
    const repo = sandbox.create("diff-side-scroll");
    const before = `const before = "${"x".repeat(800)} OLD_TAIL";\n`;
    const after = `const before = "${"x".repeat(800)} NEW_TAIL";\n`;
    repo.write("long.ts", before);
    commitAll(repo, "Start");
    repo.write("long.ts", after);
    commitAll(repo, "Change line tails");
    await open(page, repo);
    await selectCommit(page, "Change line tails");
    await entry(page, "long.ts").click();
    await page.getByTestId("layout-side-by-side").click();

    const rail = page.getByTestId("diff-horizontal");
    await expect.poll(() => rail.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    await rail.evaluate((element) => { element.scrollLeft = element.scrollWidth; element.dispatchEvent(new Event("scroll")); });
    await expect.poll(() => page.locator("[data-testid='diff-side-new'] code").first().evaluate((element) => element.getBoundingClientRect().x)).toBeLessThan(0);
    const oldTail = page.locator("[data-testid='diff-side-old'] .token").filter({ hasText: "OLD_TAIL" });
    const newTail = page.locator("[data-testid='diff-side-new'] .token").filter({ hasText: "NEW_TAIL" });
    await expect(oldTail).toBeVisible();
    await expect(newTail).toBeVisible();
    const visibleAtRight = async (tail: typeof oldTail) => tail.evaluate((element) => {
      const viewport = document.querySelector<HTMLElement>('[data-testid="diff-viewport"]')!;
      const text = element.getBoundingClientRect();
      const side = element.closest<HTMLElement>(".side-line")!.getBoundingClientRect();
      return text.right <= side.right + 1 && text.right > side.left;
    });
    await expect.poll(() => visibleAtRight(oldTail)).toBe(true);
    await expect.poll(() => visibleAtRight(newTail)).toBe(true);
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
