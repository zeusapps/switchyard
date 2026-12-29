import type { Page } from "@playwright/test";
import { rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox, git } from "./repository";
import { selectWorkingTree } from "./writing";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const entry = (page: Page, name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
const unchanged = (page: Page, name: string) => page.getByTestId("file-entry-unchanged").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });
const folder = (page: Page, name: string) => page.getByTestId("file-folder").filter({ has: page.locator(".folder-name").getByText(name, { exact: true }) });
const notes = (page: Page) => page.getByTestId("folder-note");

const SHORT = 7;

async function open(page: Page, repo: Repo) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

async function selectCommit(page: Page, subject: string) {
  const selected = row(page, subject);
  await expect(selected).toBeVisible();
  await expect(page.getByTestId("graph-loading")).toHaveCount(0);
  await selected.click();
  await expect(page.getByTestId("subject")).toHaveText(subject);
}

async function showAllFiles(page: Page) {
  await page.getByTestId("mode-all").click();
  await expect(page.getByTestId("mode-all")).toHaveAttribute("aria-pressed", "true");
}

function commitAll(repo: Repo, message: string) {
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", message);
}

/** A repository whose last commit changes one file in `src/app`, with other folders and files around it. */
function browseRepo(name: string): Repo {
  const repo = sandbox.create(name);
  repo.write("README.md", "# Browse\n");
  repo.write("docs/guide.md", "# Guide\n\nRead me.\n");
  repo.write("src/app/main.ts", "export const main = 1;\n");
  repo.write("src/app/other.ts", "export const other = 2;\n");
  repo.write("src/util.ts", "export const util = 3;\n");
  repo.write("vendor/lib/x.js", "var x = 1;\n");
  commitAll(repo, "Start");
  repo.write("src/app/main.ts", "export const main = 10;\n");
  commitAll(repo, "Change main");
  return repo;
}

test.describe("All files", () => {
  test("shows the files beside a change: the folder of the change is open, the others are closed, and the choice is kept", async ({ signedIn: page }) => {
    await open(page, browseRepo("all-beside"));
    await selectCommit(page, "Change main");

    await showAllFiles(page);

    await expect(entry(page, "main.ts").locator(".badge")).toHaveAttribute("data-status", "modified");
    await expect(unchanged(page, "other.ts")).toBeVisible();
    await expect(unchanged(page, "other.ts").locator(".badge")).toHaveCount(0);
    await expect(unchanged(page, "util.ts")).toBeVisible();
    await expect(unchanged(page, "README.md")).toBeVisible();
    await expect(folder(page, "src")).toHaveAttribute("aria-expanded", "true");
    await expect(folder(page, "app")).toHaveAttribute("aria-expanded", "true");
    await expect(folder(page, "docs")).toHaveAttribute("aria-expanded", "false");
    await expect(folder(page, "vendor")).toHaveAttribute("aria-expanded", "false");
    await expect(unchanged(page, "guide.md")).toHaveCount(0);
    await page.reload();
    await selectCommit(page, "Change main");
    await expect(page.getByTestId("mode-all")).toHaveAttribute("aria-pressed", "true");
    await expect(unchanged(page, "other.ts")).toBeVisible();
  });

  test("reads a closed folder when it is opened, and the rest of the list stays usable meanwhile", async ({ signedIn: page }) => {
    await open(page, browseRepo("all-open-folder"));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((done) => (release = done));
    await page.route((url) => url.pathname.endsWith("/files") && url.searchParams.get("folder") === "docs", async (route) => {
      await gate;
      await route.continue();
    });
    await selectCommit(page, "Change main");
    await showAllFiles(page);
    await expect(unchanged(page, "other.ts")).toBeVisible();
    // The read of `src` is one of its own, and its note must be gone before the note of `docs` is looked for.
    await expect(unchanged(page, "util.ts")).toBeVisible();

    await folder(page, "docs").click();

    await expect(notes(page)).toHaveText("Reading the folder");
    await entry(page, "main.ts").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    release();
    await expect(unchanged(page, "guide.md")).toBeVisible();
    await expect(notes(page)).toHaveCount(0);
    await expect(folder(page, "docs")).toHaveAttribute("aria-expanded", "true");
  });

  test("lists a file in the commit that had it, also when the working folder has lost it, and opens the version of that commit", async ({ signedIn: page }) => {
    const repo = sandbox.create("all-old-commit");
    repo.write("dir/gone.txt", "from the old commit\n");
    repo.write("dir/keep.txt", "one\n");
    commitAll(repo, "Start");
    repo.write("dir/keep.txt", "two\n");
    commitAll(repo, "Touch keep");
    const old = repo.git("rev-parse", "HEAD").trim();
    repo.git("rm", "--quiet", "dir/gone.txt");
    commitAll(repo, "Remove gone");
    await open(page, repo);
    await selectCommit(page, "Touch keep");

    await showAllFiles(page);

    await expect(entry(page, "keep.txt")).toBeVisible();
    await expect(unchanged(page, "gone.txt")).toBeVisible();
    await unchanged(page, "gone.txt").click();
    await expect(page.getByTestId("diff-path")).toHaveText("dir/gone.txt");
    await expect(page.getByTestId("diff-kind")).toHaveText("Unchanged");
    await expect(page.getByTestId("diff-target")).toHaveText(`In commit ${old.slice(0, SHORT)}`);
    await expect(page.getByTestId("diff-line")).toHaveText(["from the old commit"]);
  });

  test("keeps a deleted file in its folder, marked as deleted, beside the files that remain", async ({ signedIn: page }) => {
    const repo = sandbox.create("all-deleted");
    repo.write("dir/gone.txt", "bye\n");
    repo.write("dir/stays.txt", "hi\n");
    commitAll(repo, "Start");
    repo.git("rm", "--quiet", "dir/gone.txt");
    commitAll(repo, "Remove gone");
    await open(page, repo);
    await selectCommit(page, "Remove gone");

    await showAllFiles(page);

    await expect(entry(page, "gone.txt").locator(".badge")).toHaveAttribute("data-status", "deleted");
    await expect(unchanged(page, "stays.txt")).toBeVisible();
    await expect(folder(page, "dir")).toHaveAttribute("aria-expanded", "true");
  });

  test("lists the working folder in the unstaged group without the ignored folder, and only the staged change in the staged group", async ({ signedIn: page }) => {
    const repo = sandbox.create("all-working-folder");
    repo.write(".gitignore", "build/\n");
    repo.write("a.txt", "a\n");
    repo.write("docs/b.txt", "b\n");
    commitAll(repo, "Start");
    repo.write("staged.txt", "staged\n");
    repo.git("add", "staged.txt");
    repo.write("build/out.o", "object\n");
    repo.write("untracked.txt", "new\n");
    await open(page, repo);
    await selectWorkingTree(page);

    await showAllFiles(page);

    await expect(page.getByTestId("file-group")).toHaveText([/Unstaged/, /Staged/]);
    const unstaged = page.locator('[id^="file-row-unstaged:"]');
    const staged = page.locator('[id^="file-row-staged:"]');
    await expect(unchanged(page, "a.txt")).toBeVisible();
    await expect(unchanged(page, ".gitignore")).toBeVisible();
    await expect(entry(page, "untracked.txt")).toBeVisible();
    await expect(folder(page, "docs")).toHaveAttribute("aria-expanded", "false");
    await expect(folder(page, "build")).toHaveCount(0);
    await expect(staged).toHaveCount(1);
    await expect(staged.first()).toContainText("staged.txt");
    await expect(staged.first().locator(".badge")).toHaveAttribute("data-status", "added");
    await expect(unstaged.filter({ hasText: "out.o" })).toHaveCount(0);
  });

  test("shows an untracked junction once, as the folder of changes that git reports below it, and reads nothing behind it until it is opened", async ({ signedIn: page }) => {
    const repo = sandbox.create("all-junction");
    repo.write("a.txt", "a\n");
    commitAll(repo, "Start");
    const outside = sandbox.folder("all-junction-outside");
    writeFileSync(join(outside, "secret.txt"), "TOP SECRET OUTSIDE CONTENT\n");
    const link = join(repo.path, "junc");
    symlinkSync(outside, link, "junction");
    try {
      await open(page, repo);
      await selectWorkingTree(page);

      await showAllFiles(page);

      await expect(unchanged(page, "a.txt")).toBeVisible();
      if (process.platform === "win32") {
        await expect(folder(page, "junc")).toHaveCount(1);
        await expect(unchanged(page, "junc")).toHaveCount(0);
        await expect(entry(page, "junc")).toHaveCount(0);
      } else {
        // Git reports a symbolic link itself as a change: that entry stays beside the folder that opens.
        await expect(folder(page, "junc")).toHaveCount(1);
        await expect(entry(page, "junc")).toHaveCount(1);
      }
      await expect(page.getByText("TOP SECRET OUTSIDE CONTENT")).toHaveCount(0);
      await expect(page.getByTestId("file-entry-unchanged").filter({ hasText: "junc" })).toHaveCount(0);
      await expect(page.getByTestId("file-entry-unchanged").filter({ hasText: "secret.txt" })).toHaveCount(0);
    } finally {
      // Removes only the link, never what it points to (a junction on Windows, a symbolic link elsewhere).
      unlinkSync(link);
    }
  });

  test("shows the working folder group of the uncommitted changes even when it has no changes", async ({ signedIn: page }) => {
    const repo = sandbox.create("all-staged-only");
    repo.write("a.txt", "a\n");
    commitAll(repo, "Start");
    repo.write("only-staged.txt", "s\n");
    repo.git("add", "only-staged.txt");
    await open(page, repo);
    await selectWorkingTree(page);

    await showAllFiles(page);

    await expect(page.getByTestId("file-group").first()).toContainText("Unstaged");
    await expect(page.getByTestId("file-group").first()).toContainText("0 files");
    await expect(unchanged(page, "a.txt")).toBeVisible();
    await expect(unchanged(page, "only-staged.txt")).toBeVisible();
  });

  test("shows the second side of a comparison", async ({ signedIn: page }) => {
    const repo = sandbox.create("all-compare");
    repo.write("base.txt", "base\n");
    repo.write("first-only.txt", "first\n");
    commitAll(repo, "First side");
    repo.git("rm", "--quiet", "first-only.txt");
    repo.write("second-only.txt", "second\n");
    commitAll(repo, "Second side");
    await open(page, repo);
    await row(page, "Second side").click();
    await row(page, "First side").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("comparison-swap")).toBeVisible();

    await showAllFiles(page);

    await expect(unchanged(page, "base.txt")).toBeVisible();
    await expect(entry(page, "second-only.txt").locator(".badge")).toHaveAttribute("data-status", "added");
    await expect(entry(page, "first-only.txt").locator(".badge")).toHaveAttribute("data-status", "deleted");
    await unchanged(page, "base.txt").click();
    await expect(page.getByTestId("diff-target")).toContainText("second side");
  });

  test("expands Expand all only over the folders that are read or have changes, and reads no other folder", async ({ signedIn: page }) => {
    await open(page, browseRepo("all-expand-all"));
    let requests = 0;
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.endsWith("/files")) requests++;
    });
    await selectCommit(page, "Change main");
    await showAllFiles(page);
    await expect(unchanged(page, "other.ts")).toBeVisible();
    await folder(page, "docs").click();
    await expect(unchanged(page, "guide.md")).toBeVisible();

    await page.getByTestId("collapse-all-folders").click();
    await expect(folder(page, "docs")).toHaveAttribute("aria-expanded", "false");
    await expect(folder(page, "src")).toHaveAttribute("aria-expanded", "false");
    const before = requests;
    await page.getByTestId("expand-all-folders").click();

    await expect(folder(page, "docs")).toHaveAttribute("aria-expanded", "true");
    await expect(folder(page, "src")).toHaveAttribute("aria-expanded", "true");
    await expect(unchanged(page, "guide.md")).toBeVisible();
    await expect(folder(page, "vendor")).toHaveAttribute("aria-expanded", "false");
    expect(requests).toBe(before);
  });

  test("shows git's message under a folder that cannot be read, and the rest of the list stays usable", async ({ signedIn: page }) => {
    await open(page, browseRepo("all-failed-folder"));
    await page.route((url) => url.pathname.endsWith("/files") && url.searchParams.get("folder") === "vendor", (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "fatal: could not read the vendor folder" }) }),
    );
    await selectCommit(page, "Change main");
    await showAllFiles(page);
    await expect(unchanged(page, "other.ts")).toBeVisible();
    // The read of `src` is one of its own, and its note must be gone before the note of `vendor` is looked for.
    await expect(unchanged(page, "util.ts")).toBeVisible();

    await folder(page, "vendor").click();

    await expect(notes(page)).toHaveText("fatal: could not read the vendor folder");
    await expect(notes(page)).toHaveAttribute("role", "presentation");
    await expect(notes(page).locator(".note-text")).toHaveAttribute("role", "alert");
    await folder(page, "docs").click();
    await expect(unchanged(page, "guide.md")).toBeVisible();
    await unchanged(page, "util.ts").click();
    await expect(page.getByTestId("diff-path")).toHaveText("src/util.ts");
  });

  test("works from the keyboard: arrows open a folder, Enter opens an unchanged file, Escape returns to the list", async ({ signedIn: page }) => {
    await open(page, browseRepo("all-keyboard"));
    await selectCommit(page, "Change main");
    await showAllFiles(page);
    await expect(unchanged(page, "other.ts")).toBeVisible();
    // The folder of the change is listed before the root is read. Until the root's folders are there, the first row is src, and the key would act on it.
    await expect(folder(page, "docs")).toBeVisible();
    const list = page.getByTestId("file-list");
    await list.focus();
    // The first row is the closed docs folder, and the keyboard is on it.
    await expect(list).toHaveAttribute("aria-activedescendant", "file-row-files:docs");
    await page.keyboard.press("ArrowRight");
    await expect(folder(page, "docs")).toHaveAttribute("aria-expanded", "true");
    await expect(unchanged(page, "guide.md")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(page.getByTestId("diff-path")).toHaveText("docs/guide.md");
    await expect(page.getByTestId("diff-kind")).toHaveText("Unchanged");
    // Enter goes into the diff once it is read: a key pressed before that would act in the list.
    await expect(page.getByTestId("markdown-document")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(list).toBeFocused();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await expect(page.getByTestId("graph")).toBeFocused();
    await list.focus();
    // On a file the left arrow goes to its folder, and on the open folder it closes it.
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(folder(page, "docs")).toHaveAttribute("aria-expanded", "false");
  });

  test("can be chosen from the command panel, and an unchanged file opens from its context menu", async ({ signedIn: page }) => {
    await open(page, browseRepo("all-commands"));
    await selectCommit(page, "Change main");
    await page.getByTestId("file-list").focus();
    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("all files");
    await page.getByRole("combobox").press("Enter");

    await expect(page.getByTestId("mode-all")).toHaveAttribute("aria-pressed", "true");
    await expect(unchanged(page, "other.ts")).toBeVisible();
    await unchanged(page, "other.ts").click({ button: "right" });
    await expect(page.getByRole("menuitem", { name: "Copy file path", exact: true })).toBeVisible();
    await page.getByRole("menuitem", { name: "Open file", exact: true }).click();

    await expect(page.getByTestId("diff-path")).toHaveText("src/app/other.ts");
    await expect(page.getByTestId("diff-line")).toHaveText(["export const other = 2;"]);
  });

  test("keeps the list usable with a folder of 20,000 files", async ({ signedIn: page }) => {
    test.slow(); // 20,000 files: the generated repository and the list take much longer when several workers share the processor
    const repo = sandbox.create("all-20000");
    const stamp = "1790000000 +0000";
    let stream = "";
    let mark = 0;
    const commit = (message: string, files: string[], parent: boolean) => {
      mark++;
      stream += `commit refs/heads/main\nmark :${mark}\nauthor Ada Example <ada@example.test> ${stamp}\ncommitter Ada Example <ada@example.test> ${stamp}\ndata ${Buffer.byteLength(message)}\n${message}\n${parent ? `from :${mark - 1}\n` : ""}`;
      for (const file of files) stream += file;
    };
    const blob = (path: string, text: string) => `M 100644 inline ${path}\ndata ${Buffer.byteLength(text)}\n${text}\n`;
    const big: string[] = [blob("README.md", "one\n")];
    for (let index = 0; index < 20000; index++) big.push(blob(`big/f${String(index).padStart(5, "0")}.txt`, "x\n"));
    commit("Add the big folder", big, false);
    commit("Touch the readme", [blob("README.md", "two\n")], true);
    git(repo.path, ["fast-import", "--quiet"], {}, stream);
    git(repo.path, ["reset", "--quiet", "--hard"]);
    await open(page, repo);
    await selectCommit(page, "Touch the readme");
    await showAllFiles(page);
    await expect(entry(page, "README.md")).toBeVisible();

    await folder(page, "big").click();

    await expect(unchanged(page, "f00000.txt")).toBeVisible();
    await expect.poll(() => page.getByTestId("file-entry-unchanged").count()).toBeLessThan(60);
    await page.getByTestId("file-list").evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
    await expect(unchanged(page, "f19999.txt")).toBeVisible();
    await expect.poll(() => page.getByTestId("file-entry-unchanged").count()).toBeLessThan(60);
    // The window still answers input: the keyboard moves on the list, and a file opens.
    await page.getByTestId("file-list").focus();
    await page.keyboard.press("End");
    await expect(unchanged(page, "f19999.txt")).toBeVisible();
    await page.keyboard.press("Home");
    await expect(page.getByTestId("file-folder").first()).toBeVisible();
    await page.keyboard.press("End");
    await unchanged(page, "f19999.txt").click();
    await expect(page.getByTestId("diff-path")).toHaveText("big/f19999.txt");
  });
});

/** A repository for reading: a TypeScript file, Markdown, a link, an image, binary and large files, and two changed files around an unchanged one. */
function readingRepo(name: string): { repo: Repo; hash: string } {
  const repo = sandbox.create(name);
  const code = Array.from({ length: 40 }, (_, line) => (line === 0 ? 'import { helper } from "./helper";' : `export const value${line} = helper(${line}); // line ${line}`)).join("\n") + "\n";
  repo.write("src/caller.ts", code);
  repo.write("docs/README.md", "# Reading\n\nSome **bold** words and a [link](https://example.test).\n\n- one\n- two\n");
  writeFileSync(join(repo.path, "..", "outside-secret.txt"), "TOP SECRET OUTSIDE CONTENT\n");
  repo.write("pick/a-changed.ts", "export const a = 1;\n");
  repo.write("pick/m-between.ts", "export const between = 1;\n");
  repo.write("pick/z-changed.ts", "export const z = 1;\n");
  repo.write("empty.txt", "");
  writeFileSync(join(repo.path, "data.bin"), Buffer.from([1, 2, 0, 3]));
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=", "base64");
  writeFileSync(join(repo.path, "logo.png"), png);
  writeFileSync(join(repo.path, "big.txt"), Array.from({ length: 5400 }, (_, line) => `${String(line).padStart(5, "0")} ${"x".repeat(1000)}`).join("\n") + "\n");
  commitAll(repo, "Start");
  const link = git(repo.path, ["hash-object", "-w", "--stdin"], {}, "../outside-secret.txt").trim();
  repo.git("update-index", "--add", "--cacheinfo", `120000,${link},link`);
  repo.git("commit", "--quiet", "--message", "Add the link");
  repo.write("pick/a-changed.ts", "export const a = 2;\n");
  repo.write("pick/z-changed.ts", "export const z = 2;\n");
  // Only these two files: the link exists in the index and not on disk, and `add --all` would delete it.
  repo.git("add", "pick/a-changed.ts", "pick/z-changed.ts");
  repo.git("commit", "--quiet", "--message", "Change around");
  return { repo, hash: repo.git("rev-parse", "HEAD").trim() };
}

async function openUnchanged(page: Page, subject: string, name: string) {
  await selectCommit(page, subject);
  await showAllFiles(page);
  const target = unchanged(page, name);
  await expect(target).toBeVisible();
  await target.click();
  await expect(page.getByTestId("diff-kind")).toHaveText("Unchanged");
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`the rows of All files, ${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test("an unchanged file is quieter than a changed one and still readable", async ({ signedIn: page }) => {
      await open(page, browseRepo(`all-quiet-${scheme}`));
      await selectCommit(page, "Change main");
      await showAllFiles(page);
      await expect(unchanged(page, "other.ts")).toBeVisible();

      // Both are readable on the list background (4.5:1), and the unchanged one is clearly the quieter.
      const ratio = (name: string) =>
        page.getByTestId("file-name").getByText(name, { exact: true }).evaluate((element) => {
          const channels = (value: string) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
          const luminance = ([r, g, b]: number[]) => {
            const [lr, lg, lb] = [r, g, b].map((channel) => {
              const unit = channel / 255;
              return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
          };
          const list = element.closest("cdk-virtual-scroll-viewport")!;
          const text = luminance(channels(getComputedStyle(element).color));
          const background = luminance(channels(getComputedStyle(list).backgroundColor));
          return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
        });
      const quiet = await ratio("other.ts");
      const strong = await ratio("main.ts");
      expect(quiet).toBeGreaterThanOrEqual(4.5);
      expect(strong - quiet).toBeGreaterThanOrEqual(3);
    });
  });
}

for (const scheme of ["light", "dark"] as const) {
  for (const layout of ["unified", "sideBySide"] as const) {
    test.describe(`reading an unchanged file, ${scheme} theme, ${layout} layout`, () => {
      test.use({ colorScheme: scheme });

      test("shows the whole file highlighted in one column with line numbers and no marks of a change", async ({ signedIn: page }) => {
        await page.request.put("/api/preferences", { data: { diffLayout: layout } });
        const { repo } = readingRepo(`read-code-${scheme}-${layout}`);
        await open(page, repo);
        await page.reload();
        await selectCommit(page, "Change around");
        await showAllFiles(page);
        await folder(page, "src").click();
        await unchanged(page, "caller.ts").click();

        await expect(page.getByTestId("diff-path")).toHaveText("src/caller.ts");
        await expect(page.getByTestId("diff-kind")).toHaveText("Unchanged");
        await expect(page.getByTestId("diff-target")).toContainText("In commit");
        await expect(page.getByTestId("diff-line").first()).toHaveText('import { helper } from "./helper";');
        await expect(page.getByTestId("diff-side-old")).toHaveCount(0);
        await expect(page.getByTestId("diff-side-new")).toHaveCount(0);
        await expect(page.locator('[data-kind="added"], [data-kind="removed"]')).toHaveCount(0);
        await expect(page.locator(".diff-row .old-number").first()).toBeHidden();
        await expect(page.locator(".diff-row .new-number").first()).toHaveText("1");
        await expect(page.locator(".diff-row .marker").first()).toBeHidden();
        await expect(page.getByTestId("layout-unified")).toHaveCount(0);
        await expect(page.getByTestId("ignore-whitespace")).toHaveCount(0);
        await expect(page.getByTestId("diff-fold")).toHaveCount(0);
        // The highlighter's colors reach the text.
        await expect(page.locator('.token[style*="--token-light"]').first()).toBeVisible();
        const color = await page.locator(".token").first().evaluate((element) => getComputedStyle(element).color);
        expect(color).not.toBe(await page.getByTestId("diff-path").evaluate((element) => getComputedStyle(element).color));
      });
    });
  }
}

test.describe("reading an unchanged file", () => {
  test("follows the remembered Markdown choice and draws no marks of a change", async ({ signedIn: page }) => {
    const { repo } = readingRepo("read-markdown");
    await open(page, repo);
    await selectCommit(page, "Change around");
    await showAllFiles(page);
    await folder(page, "docs").click();

    await unchanged(page, "README.md").click();

    await expect(page.getByTestId("markdown-rendered")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("markdown-document")).toContainText("Some bold words");
    await expect(page.getByTestId("markdown-change-count")).toHaveCount(0);
    await expect(page.locator("[data-change-id]")).toHaveCount(0);
    await page.getByTestId("markdown-source").click();
    await expect(page.getByTestId("diff-line").first()).toHaveText("# Reading");
    await expect(page.getByTestId("markdown-source")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("markdown-rendered").click();
    await expect(page.getByTestId("markdown-document")).toBeVisible();
  });

  test("shows a symbolic link's target as text and reads no file outside the repository", async ({ signedIn: page }) => {
    const { repo } = readingRepo("read-link");
    await open(page, repo);
    await selectCommit(page, "Change around");
    await showAllFiles(page);

    await expect(unchanged(page, "link").getByTestId("entry-type")).toHaveText("link");
    await unchanged(page, "link").click();

    await expect(page.getByTestId("diff-special")).toContainText("Symbolic link");
    await expect(page.getByTestId("link-target")).toHaveText("../outside-secret.txt");
    await expect(page.locator("body")).not.toContainText("TOP SECRET OUTSIDE CONTENT");
  });

  test("describes an empty file, a binary file and an image with one side", async ({ signedIn: page }) => {
    const { repo } = readingRepo("read-special");
    await open(page, repo);
    await selectCommit(page, "Change around");
    await showAllFiles(page);

    await unchanged(page, "empty.txt").click();
    await expect(page.getByTestId("diff-no-lines")).toHaveText("This file is empty.");
    await unchanged(page, "data.bin").click();
    await expect(page.getByTestId("diff-special")).toContainText("Binary file");
    await expect(page.getByTestId("binary-sizes")).toContainText("Size: 4 B");
    await expect(page.getByTestId("preview-before")).toHaveCount(0);
    await unchanged(page, "logo.png").click();
    await expect(page.getByTestId("preview-image-after")).toBeVisible();
    await expect(page.getByTestId("preview-before")).toHaveCount(0);
    expect(await page.getByTestId("preview-image-after").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  });

  test("states the size of a file over the limit and shows it when asked", async ({ signedIn: page }) => {
    const { repo } = readingRepo("read-large");
    await open(page, repo);
    await selectCommit(page, "Change around");
    await showAllFiles(page);

    await unchanged(page, "big.txt").click();

    await expect(page.getByTestId("diff-special")).toContainText("too large");
    await expect(page.getByTestId("diff-special")).toContainText("Size: 5.2 MB");
    await page.getByTestId("show-anyway").click();
    await expect(page.getByTestId("diff-line").first()).toContainText("00000 xxxx");
    await expect(page.getByTestId("diff-kind")).toHaveText("Unchanged");
  });

  test("moves between the changed files and skips the unchanged one in between", async ({ signedIn: page }) => {
    const { repo } = readingRepo("read-next");
    await open(page, repo);
    await selectCommit(page, "Change around");
    await showAllFiles(page);
    await expect(unchanged(page, "m-between.ts")).toBeVisible();
    await unchanged(page, "m-between.ts").click();
    await expect(page.getByTestId("diff-kind")).toHaveText("Unchanged");

    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("pick/z-changed.ts");
    await expect(page.getByTestId("diff-kind")).toHaveText("Modified");

    await unchanged(page, "m-between.ts").click();
    await page.getByTestId("previous-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("pick/a-changed.ts");
    await expect(page.getByTestId("diff-kind")).toHaveText("Modified");

    await unchanged(page, "m-between.ts").click();
    await page.getByTestId("close-diff").click();
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
  });

  test("reads the working folder file again after a refresh, and says when it has a change or is gone", async ({ signedIn: page }) => {
    const repo = sandbox.create("read-refresh");
    repo.write("notes.txt", "first\nsecond\n");
    repo.write("other.txt", "other\n");
    repo.write("more.txt", "more\n");
    commitAll(repo, "Start");
    repo.write("staged-new.txt", "staged\n");
    repo.git("add", "staged-new.txt");
    await open(page, repo);
    await selectWorkingTree(page);
    await showAllFiles(page);
    await unchanged(page, "notes.txt").click();
    await expect(page.getByTestId("diff-line")).toHaveText(["first", "second"]);
    await expect(page.getByTestId("diff-target")).toHaveText("In the working folder");

    repo.write("notes.txt", "first\nsecond\nthird\n");

    await expect(page.getByTestId("now-changed")).toBeVisible();
    await expect(page.getByTestId("now-changed")).toContainText("This file has changes now.");
    await page.getByTestId("close-now-changed").click();
    await expect(page.getByTestId("diff-view")).toHaveCount(0);

    await unchanged(page, "other.txt").click();
    await expect(page.getByTestId("diff-line")).toHaveText(["other"]);
    rmSync(join(repo.path, "other.txt"));

    await expect(page.getByTestId("diff-error")).toContainText("not in this version");
    await page.getByTestId("close-diff").click();
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
  });
});

test.describe("the file list modes", () => {
  test("shows the contents of a folder the user opened after a return from List, and one click collapses it", async ({ signedIn: page }) => {
    await open(page, browseRepo("all-back"));
    await selectCommit(page, "Change main");
    await showAllFiles(page);
    await folder(page, "docs").click();
    await expect(unchanged(page, "guide.md")).toBeVisible();

    await page.getByTestId("mode-path").click();
    await expect(unchanged(page, "guide.md")).toHaveCount(0);
    await page.getByTestId("mode-all").click();

    await expect(folder(page, "docs")).toHaveAttribute("aria-expanded", "true");
    await expect(unchanged(page, "guide.md")).toBeVisible();
    await folder(page, "vendor").click();
    await expect(folder(page, "vendor")).toHaveAttribute("aria-expanded", "true");
    await folder(page, "docs").click();
    await expect(folder(page, "docs")).toHaveAttribute("aria-expanded", "false");
    await expect(unchanged(page, "guide.md")).toHaveCount(0);
  });

  test("keeps List and Tree as they are, with changes only, and returns to them from All files", async ({ signedIn: page }) => {
    await open(page, browseRepo("all-modes"));
    await selectCommit(page, "Change main");
    await showAllFiles(page);
    await expect(unchanged(page, "other.ts")).toBeVisible();

    await page.getByTestId("mode-path").click();
    await expect(page.getByTestId("file-entry")).toHaveCount(1);
    await expect(page.getByTestId("file-entry-unchanged")).toHaveCount(0);
    await page.getByTestId("mode-tree").click();
    await expect(page.getByTestId("file-entry")).toHaveCount(1);
    await expect(page.getByTestId("file-entry-unchanged")).toHaveCount(0);
    await page.getByTestId("mode-all").click();
    await expect(unchanged(page, "other.ts")).toBeVisible();
  });
});
