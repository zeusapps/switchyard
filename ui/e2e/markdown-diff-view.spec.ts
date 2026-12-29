import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Page, Request } from "@playwright/test";
import { test, expect, scrollSettled } from "./app";
import { Repo, Sandbox } from "./repository";
import { selectWorkingTree } from "./writing";

const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const entry = (page: Page, name: string) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(name, { exact: true }) });

async function open(page: Page, repo: Repo) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

function commitAll(repo: Repo, message: string) {
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", message);
}

function markdownRepo(name: string) {
  const repo = sandbox.create(name);
  repo.write("README.md", [
    "# Release notes", "", "Stable words and Ship on Monday morning.", "", "A second section.", "",
    "> Keep this quotation", "", "| Item | State | Notes | Owner | Status | Date | Priority | Review |", "| --- | --- | --- | --- | --- | --- | --- | --- |", "| engine | ready | stable | team | active | today | normal | checked |", "| bridge | old | unchanged | team | active | today | normal | pending |", "| obsolete | remove | removed row | team | closed | yesterday | low | done |", "",
    "- [ ] Parent", "  - [ ] Child", "  - [ ] Removed child", "", "```html", "<b>literal</b>", "<script>window.__oldMarkdownRan = true</script>", "[unsafe](javascript:alert(1))", "![local](file:///untrusted/local-image.png)", "  const oldIndented = true;", "```", "",
    "Last paragraph to remove.", "", "<script>window.__oldMarkdownRan = true</script>", "[old unsafe](javascript:alert(1))", "![local](file:///untrusted/local-image.png)", "",
  ].join("\n"));
  repo.write("middle.ts", "export const value = 1;\n");
  commitAll(repo, "Start documents");
  repo.write("README.md", [
    "# Release notes", "", "Stable words and Ship on Friday morning.", "", "A second section.", "",
    "> Keep this quotation", "", "| Item | State | Notes | Owner | Status | Date | Priority | Review |", "| --- | --- | --- | --- | --- | --- | --- | --- |", "| engine | ready | stable | team | active | today | normal | checked |", "| bridge | new | unchanged | team | active | today | normal | pending |", "",
    "- [ ] Parent", "  - [x] Child", "", "```html", "<b>literal</b>", "<img src=x onerror=alert(1)>", "<iframe src=\"https://example.invalid/frame\"></iframe>", `const longLine = ${"x".repeat(180)};`, "  const newIndented = true;", "```", "", "<script>window.__markdownRan = true</script>", "[unsafe](javascript:alert(1))", "![remote](https://example.invalid/a.png)", "",
  ].join("\n"));
  repo.write("middle.ts", "export const value = 2;\n");
  commitAll(repo, "Update documents");
  return repo;
}

function navigationRepo(name: string) {
  const repo = sandbox.create(name);
  repo.write("README.md", ["The draft plan says launch on Monday morning.", "", ...Array.from({ length: 80 }, (_, i) => `Unchanged context ${i + 1}.`), "", "This final paragraph is removed.", ""].join("\n"));
  commitAll(repo, "Start navigation document");
  repo.write("README.md", ["The final plan says launch on Friday evening.", "", ...Array.from({ length: 80 }, (_, i) => `Unchanged context ${i + 1}.`), ""].join("\n"));
  repo.write("second.md", "Before.\n");
  commitAll(repo, "Change navigation document");
  return repo;
}

function whitespaceStructureRepo(name: string) {
  const repo = sandbox.create(name);
  repo.write("README.md", "An ordinary paragraph.\n\n    indented words\n");
  commitAll(repo, "Start indentation example");
  repo.write("README.md", "An ordinary paragraph.\n\nindented words\n");
  commitAll(repo, "Change Markdown indentation");
  return repo;
}

function whitespaceOnlyRepo(name: string) {
  const repo = sandbox.create(name);
  repo.write("README.md", "A paragraph with the same words.\n");
  commitAll(repo, "Start whitespace-only document");
  repo.write("README.md", "A paragraph   with the same words.\n");
  commitAll(repo, "Add Markdown whitespace");
  return repo;
}

/** Starts to watch for the save of a view choice, so a reload cannot overtake the request that stores it. */
function choiceSaved(page: Page, key: string) {
  return page.waitForResponse((response) => response.request().method() === "PUT" && response.url().endsWith("/api/preferences") && response.request().postData()?.includes(`"${key}"`) === true);
}

async function selectChange(page: Page, subject = "Update documents") {
  const selected = row(page, subject);
  await expect(selected).toBeVisible();
  await selected.click();
}

test.describe("rendered Markdown diffs", () => {
  test("opens rendered by default, keeps the shared header and file navigation through Source and restart", async ({ signedIn: page }) => {
    const repo = markdownRepo("markdown-first-open");
    await open(page, repo);
    await selectChange(page);
    await entry(page, "README.md").click();

    await expect(page.getByTestId("diff-view")).toBeVisible();
    await expect(page.getByTestId("diff-path")).toHaveText("README.md");
    await expect(page.getByTestId("markdown-rendered")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("markdown-document")).toBeVisible();
    await expect(page.getByTestId("diff-status")).toBeVisible();
    await expect(page.getByTestId("previous-file")).toBeDisabled();
    await expect(page.getByTestId("next-file")).toBeEnabled();
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("middle.ts");
    await expect(page.getByTestId("markdown-source")).toHaveCount(0);
    await page.getByTestId("previous-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("README.md");

    const sourceSaved = choiceSaved(page, "markdownView");
    await page.getByTestId("markdown-source").click();
    await expect(page.getByTestId("diff-viewport")).toBeVisible();
    await expect(page.getByTestId("diff-line").filter({ hasText: "# Release notes" })).toBeVisible();
    const layoutSaved = choiceSaved(page, "diffLayout");
    await page.getByTestId("layout-side-by-side").click();
    const whitespaceSaved = choiceSaved(page, "ignoreWhitespace");
    await page.getByTestId("ignore-whitespace").check();
    await Promise.all([sourceSaved, layoutSaved, whitespaceSaved]);
    await page.getByTestId("close-diff").click();
    await page.reload();
    await selectChange(page);
    await entry(page, "README.md").click();
    await expect(page.getByTestId("markdown-source")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", "sideBySide");
    await expect(page.getByTestId("ignore-whitespace")).toBeChecked();
    const renderedSaved = choiceSaved(page, "markdownView");
    await page.getByTestId("markdown-rendered").click();
    await renderedSaved;
    await page.getByTestId("close-diff").click();
    await page.reload();
    await selectChange(page);
    await entry(page, "README.md").click();
    await expect(page.getByTestId("markdown-rendered")).toHaveAttribute("aria-pressed", "true");
  });

  test("renders changed passages and structured blocks in both themes without exposing generated labels to copy", async ({ signedIn: page, browserName }) => {
    const repo = markdownRepo("markdown-structures");
    await open(page, repo);
    await selectChange(page);
    await entry(page, "README.md").click();
    if (browserName !== "webkit") await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    const codeVersions = page.getByTestId("markdown-document").locator(".markdown-code-version");
    await expect(codeVersions).toHaveCount(2);
    expect(await codeVersions.nth(0).locator("code").textContent()).toBe([
      "<b>literal</b>", "<script>window.__oldMarkdownRan = true</script>", "[unsafe](javascript:alert(1))", "![local](file:///untrusted/local-image.png)", "  const oldIndented = true;",
    ].join("\n"));
    expect(await codeVersions.nth(1).locator("code").textContent()).toBe([
      "<b>literal</b>", "<img src=x onerror=alert(1)>", "<iframe src=\"https://example.invalid/frame\"></iframe>", `const longLine = ${"x".repeat(180)};`, "  const newIndented = true;",
    ].join("\n"));
    await expect(codeVersions.locator("pre .markdown-change-label")).toHaveCount(0);

    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      const document = page.getByTestId("markdown-document");
      await expect(document).toContainText("Removed child");
      await expect(document).toContainText("Last paragraph to remove.");
      await expect(document).toContainText("Removed");
      await expect(document).toContainText("bridge");
      await expect(document).toContainText("new");
      await expect(document.locator(".markdown-inline-removed").filter({ hasText: "Monday" }).first()).toContainText("Monday");
      await expect(document.locator(".markdown-inline-added").filter({ hasText: "Friday" }).first()).toContainText("Friday");
      const sentenceText = await document.locator(".markdown-changed").filter({ hasText: "Ship on" }).first().textContent();
      expect(sentenceText?.match(/Ship on/g)).toHaveLength(1);
      expect(sentenceText?.match(/morning/g)).toHaveLength(1);
      await expect(document.getByRole("row").filter({ hasText: "bridge" }).locator(".markdown-inline-removed").filter({ hasText: "old" }).first()).toContainText("old");
      await expect(document.getByRole("row").filter({ hasText: "bridge" }).locator(".markdown-inline-added").filter({ hasText: "new" }).first()).toContainText("new");
      await expect(document.getByRole("row").filter({ hasText: "obsolete" })).toHaveClass(/markdown-removed/);
      await expect(document).toContainText("<b>literal</b>");
      await expect(document.locator(".markdown-inline-removed").filter({ hasText: "Monday" })).toHaveCSS("text-decoration-line", "line-through");
      const addedBackground = await document.locator(".markdown-inline-added").filter({ hasText: "Friday" }).evaluate((element) => getComputedStyle(element).backgroundColor);
      expect(addedBackground).not.toBe("transparent");
      expect(addedBackground).not.toBe("rgba(0, 0, 0, 0)");
      const gap = await page.evaluate(() => {
        const removed = document.querySelector<HTMLElement>('.markdown-inline-removed')!;
        const added = document.querySelector<HTMLElement>('.markdown-inline-added')!;
        return added.getBoundingClientRect().left - removed.getBoundingClientRect().right;
      });
      expect(gap).toBeGreaterThanOrEqual(1);
      const paragraphText = await document.locator(".markdown-changed").filter({ hasText: "Ship on" }).first().innerText();
      expect(paragraphText.match(/morning/g)).toHaveLength(1);
      await expect(document.locator("script, img, iframe, object")).toHaveCount(0);
      const taskCheckboxes = document.locator('input[type="checkbox"]');
      expect(await taskCheckboxes.count()).toBeGreaterThan(0);
      for (const checkbox of await taskCheckboxes.all()) await expect(checkbox).toBeDisabled();
      const selectedText = await document.evaluate((element) => {
        const range = document.createRange();
        const paragraph = [...element.querySelectorAll<HTMLElement>(".markdown-passage.markdown-changed")].find((item) => item.textContent?.includes("Ship on"))!;
        range.selectNodeContents(paragraph);
        const selection = window.getSelection()!;
        selection.removeAllRanges();
        selection.addRange(range);
        return selection.toString();
      });
      expect(selectedText).toContain("morning");
      expect(selectedText).not.toMatch(/\b(?:Added|Changed|Removed)\b/);
      if (browserName !== "webkit") {
        await page.keyboard.press(process.platform === "darwin" ? "Meta+C" : "Control+C");
        await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(selectedText);
      }
      const screenshotDir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
      if (screenshotDir) {
        mkdirSync(screenshotDir, { recursive: true });
        await page.screenshot({ path: join(screenshotDir, `markdown-${theme}-normal.png`) });
      }
      await page.setViewportSize({ width: 720, height: 900 });
      const overflow = await document.evaluate((element) => {
        const table = element.querySelector<HTMLElement>(".markdown-table-wrap");
        const code = element.querySelector<HTMLElement>(".markdown-code");
        return { table: table !== null && table.scrollWidth > table.clientWidth, code: code !== null && code.scrollWidth > code.clientWidth };
      });
      expect(overflow.table).toBe(true);
      expect(overflow.code).toBe(true);
      if (screenshotDir) {
        await page.screenshot({ path: join(screenshotDir, `markdown-${theme}-narrow.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    }
  });

  test("shows the old fenced code before its replacement and keeps a following deletion after both", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-fenced-replacement-order");
    const old = [
      "# Release notes", "", "Stable words and Ship on Monday morning.", "",
      "| Item | State | Notes |", "| --- | --- | --- |", "| engine | ready | stable |", "| bridge | old | unchanged |", "| obsolete | remove | deleted |", "",
      "- [ ] Parent", "  - [ ] Child", "  - [ ] Removed child", "", "```html", "<b>literal</b>", "<script>alert(1)</script>", "```", "", "Last paragraph to remove.", "",
    ].join("\n");
    repo.write("README.md", old);
    commitAll(repo, "Start fenced replacement example");
    const fresh = [
      "# Release notes", "", "Stable words and Ship on Friday morning.", "",
      "| Item | State | Notes |", "| --- | --- | --- |", "| engine | ready | stable |", "| bridge | new | unchanged |", "",
      "- [ ] Parent", "  - [x] Child", "", "```html", "<b>literal</b>", "<img src=x onerror=alert(1)>", "```", "",
    ].join("\n");
    repo.write("README.md", fresh);
    commitAll(repo, "Replace fenced code and remove final paragraph");

    await open(page, repo);
    await selectChange(page, "Replace fenced code and remove final paragraph");
    await entry(page, "README.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document).toBeVisible();
    const text = await document.innerText();
    const oldCode = text.indexOf("<script>alert(1)</script>");
    const newCode = text.indexOf("<img src=x onerror=alert(1)>");
    const removedParagraph = text.indexOf("Last paragraph to remove.");
    expect(oldCode).toBeGreaterThanOrEqual(0);
    expect(newCode).toBeGreaterThan(oldCode);
    expect(removedParagraph).toBeGreaterThan(newCode);
  });

  test("aligns code with same-level text in a wide document and keeps long lines scrollable", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-wide-code-alignment");
    repo.write("seed.txt", "Seed the repository.\n");
    commitAll(repo, "Seed wide Markdown repository");
    repo.write("guide.md", [
      "# Review report", "", "This report and the following code use the same reading column.", "", "## Summary", "", "A concise summary of the proposed change.", "", "- First finding", "- Next step", "", "```text", "first code line", `const longLine = ${"x".repeat(220)};`, "```", "",
    ].join("\n"));
    commitAll(repo, "Add wide guide");

    await open(page, repo);
    await selectChange(page, "Add wide guide");
    await entry(page, "guide.md").click();
    await page.setViewportSize({ width: 1800, height: 900 });
    const document = page.getByTestId("markdown-document");
    await expect(document).toBeVisible();
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const edges = await document.evaluate((article) => {
      const style = getComputedStyle(article);
      const passage = (selector: string) => {
        const content = article.querySelector<HTMLElement>(selector);
        const element = content?.closest<HTMLElement>(".markdown-passage") ?? content;
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return { left: rect.left, right: rect.right };
      };
      const paragraph = [...article.querySelectorAll<HTMLElement>(".markdown-passage")]
        .find((element) => element.textContent?.includes("This report and the following code use the same reading column."));
      const paragraphRect = paragraph?.getBoundingClientRect();
      const code = article.querySelector<HTMLElement>(".markdown-code");
      const addedPassages = [...article.querySelectorAll<HTMLElement>(".markdown-passage.markdown-added")];
      const wholeBlocks = addedPassages.filter((element) => !element.classList.contains("markdown-code"));
      const probe = (token: string) => {
        const colorProbe = article.ownerDocument.createElement("span");
        colorProbe.style.backgroundColor = `var(${token})`;
        article.append(colorProbe);
        const color = getComputedStyle(colorProbe).backgroundColor;
        colorProbe.remove();
        return color;
      };
      const wholeBlockStyles = wholeBlocks.map((element) => {
        const computed = getComputedStyle(element);
        return { background: computed.backgroundColor, railWidth: parseFloat(computed.borderInlineStartWidth) };
      });
      const inlineMarks = [...article.querySelectorAll<HTMLElement>(".markdown-passage.markdown-added .markdown-inline-added")].map((element) => {
        const computed = getComputedStyle(element);
        return { background: computed.backgroundColor, decoration: computed.textDecorationLine, shadow: computed.boxShadow };
      });
      const codeBackground = code ? getComputedStyle(code).backgroundColor : null;
      const statusName = article.querySelector<HTMLElement>(".markdown-passage.markdown-added .markdown-status-name");
      const statusBox = statusName?.getBoundingClientRect();
      const sign = article.querySelector<HTMLElement>(".markdown-passage.markdown-added > app-markdown-change-label .markdown-sign");
      return {
        contentWidth: article.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        heading: passage("h1"),
        paragraph: paragraphRect ? { left: paragraphRect.left, right: paragraphRect.right } : null,
        code: passage(".markdown-code"),
        overflowsLocally: code !== null && code.scrollWidth > code.clientWidth,
        wholeBlockStyles,
        inlineMarks,
        codeBackground,
        addedFill: probe("--diff-added"),
        statusNameText: statusName?.textContent ?? null,
        statusNameDrawn: statusBox ? statusBox.width > 2 || statusBox.height > 2 : null,
        signText: sign?.textContent ?? null,
      };
      });
      expect(edges.contentWidth).toBeGreaterThan(900);
      expect(edges.heading).not.toBeNull();
      expect(edges.paragraph).not.toBeNull();
      expect(edges.code).not.toBeNull();
      expect(Math.abs(edges.heading!.left - edges.paragraph!.left)).toBeLessThanOrEqual(2);
      expect(Math.abs(edges.heading!.right - edges.paragraph!.right)).toBeLessThanOrEqual(2);
      expect(Math.abs(edges.paragraph!.left - edges.code!.left)).toBeLessThanOrEqual(2);
      expect(Math.abs(edges.paragraph!.right - edges.code!.right)).toBeLessThanOrEqual(2);
      expect(edges.overflowsLocally).toBe(true);
      // A whole added passage takes the code view's single soft fill, with no rail and no second tint on its words.
      expect(edges.wholeBlockStyles.length).toBeGreaterThan(0);
      expect(edges.wholeBlockStyles.every((style) => style.background === edges.addedFill && style.railWidth === 0)).toBe(true);
      expect(edges.inlineMarks.every((mark) => mark.background === "rgba(0, 0, 0, 0)" && mark.decoration === "none" && mark.shadow === "none")).toBe(true);
      expect(edges.codeBackground).not.toBe("rgba(0, 0, 0, 0)");
      expect(edges.signText).toBe("+");
      expect(edges.statusNameText).toBe("Added");
      expect(edges.statusNameDrawn).toBe(false);
    }
  });

  test("keeps Markdown source literal and switches to source between Markdown documents", async ({ signedIn: page }) => {
    const repo = markdownRepo("markdown-source-navigation");
    repo.write("second.md", "# Before\n\nplain text\n");
    commitAll(repo, "Add second guide");
    repo.write("README.md", "# After\n\n<script>window.__markdownRan = true</script>\n\n![remote](https://example.invalid/a.png)\n");
    repo.write("middle.ts", "export const value = 3;\n");
    repo.write("second.md", "# After\n\nplain text changed\n");
    commitAll(repo, "Edit guides");
    await open(page, repo);
    await selectChange(page, "Edit guides");
    await entry(page, "README.md").click();
    await expect(page.getByTestId("markdown-document")).toBeVisible();
    await page.getByTestId("markdown-source").click();
    await expect(page.getByTestId("diff-line").filter({ hasText: "<script>window.__markdownRan = true</script>" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as Window & { __markdownRan?: boolean }).__markdownRan)).toBeUndefined();
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("middle.ts");
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("second.md");
    await expect(page.getByTestId("diff-viewport")).toBeVisible();
  });

  test("moves one stop per changed passage and follows a deletion through both source layouts", async ({ signedIn: page }) => {
    const repo = navigationRepo("markdown-change-navigation");
    await open(page, repo);
    await selectChange(page, "Change navigation document");
    await entry(page, "README.md").click();
    const count = page.getByTestId("markdown-change-count");
    const previous = page.getByTestId("markdown-previous-change");
    const next = page.getByTestId("markdown-next-change");
    await expect(count).toHaveText("1 of 2");
    await expect(previous).toBeDisabled();
    const activePassage = page.locator('[data-testid="markdown-passage"].markdown-active');
    await expect(activePassage).toHaveAttribute("aria-current", "location");
    await expect(activePassage).toBeInViewport();
    await expect(activePassage.locator(".markdown-inline-removed").filter({ hasText: "draft" }).first()).toContainText("draft");
    await expect(activePassage.locator(".markdown-inline-removed").filter({ hasText: "Monday" }).first()).toContainText("Monday");
    await expect(activePassage.locator(".markdown-inline-removed").filter({ hasText: "morning" }).first()).toContainText("morning");
    await expect(activePassage.locator(".markdown-inline-added").filter({ hasText: "final" }).first()).toContainText("final");
    await expect(activePassage.locator(".markdown-inline-added").filter({ hasText: "Friday" }).first()).toContainText("Friday");
    await expect(activePassage.locator(".markdown-inline-added").filter({ hasText: "evening" }).first()).toContainText("evening");

    await next.focus();
    await page.keyboard.press("Enter");
    await expect(count).toHaveText("2 of 2");
    await expect(next).toBeDisabled();
    await expect(activePassage).toBeInViewport();
    await expect(page.getByTestId("markdown-document")).toContainText("This final paragraph is removed.");
    await expect(page.getByTestId("markdown-document").locator(".markdown-removed")).toContainText("Removed");
    await previous.click();
    await expect(count).toHaveText("1 of 2");

    await page.getByTestId("markdown-document").evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await expect(count).toHaveText("2 of 2");
    await expect(activePassage).toBeInViewport();

    await page.getByTestId("markdown-source").click();
    await expect(page.getByTestId("layout-unified")).toHaveAttribute("aria-pressed", "true");
    const removedSourceLine = page.getByTestId("diff-line").filter({ hasText: "This final paragraph is removed." });
    await expect(removedSourceLine).toBeInViewport();
    await expect(page.getByTestId("diff-fold").first()).toBeVisible();
    await page.getByTestId("markdown-rendered").click();
    await expect(activePassage).toContainText("This final paragraph is removed.");
    await expect(activePassage).toBeInViewport();

    await page.getByTestId("markdown-source").click();
    await expect(removedSourceLine).toBeInViewport();
    await page.getByTestId("layout-side-by-side").click();
    await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", "sideBySide");
    await expect(page.getByTestId("diff-side-old").filter({ hasText: "This final paragraph is removed." })).toBeInViewport();
    await page.getByTestId("markdown-rendered").click();
    await expect(activePassage).toContainText("This final paragraph is removed.");
    await expect(activePassage).toBeInViewport();

    await page.getByTestId("markdown-source").click();
    await page.getByTestId("diff-fold").first().getByRole("button", { name: "Show all" }).click();
    const sourceViewport = page.getByTestId("diff-viewport");
    // The unfolded lines must be laid out before a scroll position of 800 can be kept.
    await expect.poll(() => sourceViewport.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeGreaterThanOrEqual(800);
    await sourceViewport.evaluate((element) => { element.scrollTop = 800; });
    await expect(page.getByTestId("diff-line").filter({ hasText: "Unchanged context 40." }).first()).toBeInViewport();

    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("second.md");
    await expect(page.getByTestId("markdown-source")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("markdown-rendered").click();
    await expect(count).toHaveText("1 of 1");
    await expect(previous).toBeDisabled();
    await expect(next).toBeDisabled();
  });

  test("keeps structural whitespace meaningful in Rendered while honoring the saved source filter", async ({ signedIn: page }) => {
    const repo = whitespaceStructureRepo("markdown-significant-whitespace");
    await open(page, repo);
    await selectChange(page, "Change Markdown indentation");
    await entry(page, "README.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document.locator("pre")).toContainText("indented words");
    await page.getByTestId("markdown-source").click();
    const ignore = page.getByTestId("ignore-whitespace");
    await expect(ignore).not.toBeChecked();
    await ignore.check();
    await expect(page.getByTestId("diff-special")).toContainText("Whitespace-only changes are hidden");
    await page.getByTestId("markdown-rendered").click();
    await expect(page.getByTestId("markdown-document").locator("pre")).toContainText("indented words");
    await page.getByTestId("markdown-source").click();
    await expect(ignore).toBeChecked();
  });

  test("renders the original whitespace-only Markdown change after Source filters it", async ({ signedIn: page }) => {
    const repo = whitespaceOnlyRepo("markdown-whitespace-only-toggle");
    await open(page, repo);
    await selectChange(page, "Add Markdown whitespace");
    await entry(page, "README.md").click();
    await page.getByTestId("markdown-source").click();
    const ignore = page.getByTestId("ignore-whitespace");
    await ignore.check();
    await expect(page.getByTestId("diff-special")).toContainText("Whitespace-only changes are hidden");
    await expect(page.getByTestId("markdown-rendered")).toBeVisible();
    await page.getByTestId("markdown-rendered").click();
    await expect(page.getByTestId("markdown-document")).toContainText("A paragraph with the same words.");
    await expect(page.getByTestId("markdown-change-count")).toHaveText("1 of 1");
    await page.getByTestId("markdown-source").click();
    await expect(ignore).toBeChecked();
    await expect(page.getByTestId("diff-special")).toContainText("Whitespace-only changes are hidden");
    await page.getByTestId("markdown-rendered").click();
    await expect(page.getByTestId("markdown-change-count")).toHaveText("1 of 1");
    await expect(page.locator('[data-testid="markdown-passage"].markdown-active')).toBeInViewport();
  });

  test("keeps links and images inert on both sides and does not issue document requests", async ({ signedIn: page }) => {
    const repo = markdownRepo("markdown-inert-content");
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await open(page, repo);
    await selectChange(page);
    await entry(page, "README.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document).toBeVisible();
    await expect(document.locator("script, img, iframe, object, embed")).toHaveCount(0);
    await expect(document.locator("a[href], [src], [onerror], [onclick]")).toHaveCount(0);
    await expect(document).toContainText("javascript:alert(1)");
    await expect(document).toContainText("[Image: local]");
    await expect(document).toContainText("[Image: remote]");
    await expect(document).toContainText("example.invalid/frame");
    expect(await page.evaluate(() => (window as Window & { __oldMarkdownRan?: boolean }).__oldMarkdownRan)).toBeUndefined();
    expect(await page.evaluate(() => (window as Window & { __markdownRan?: boolean }).__markdownRan)).toBeUndefined();
    expect(requests.some((url) => /example\.invalid|untrusted\/local-image|data:image/i.test(url))).toBe(false);
    expect(repo.git("status", "--porcelain")).toBe("");
  });

  test("renders a root commit and a stash's untracked Markdown from their own Git versions", async ({ signedIn: page }) => {
    const root = sandbox.create("markdown-root-commit");
    root.write("README.md", "# First document\n\nRoot passage.\n");
    commitAll(root, "First document");
    await open(page, root);
    await selectChange(page, "First document");
    await entry(page, "README.md").click();
    await expect(page.getByTestId("markdown-document")).toContainText("Root passage.");
    const rootAdded = page.getByTestId("markdown-document").locator(".markdown-added");
    expect(await rootAdded.count()).toBeGreaterThan(0);
    await expect(rootAdded.last()).toContainText("Added");
    await expect(rootAdded.last()).toContainText("Root passage.");
    await page.getByTestId("close-diff").click();

    root.write("scratch.md", "# Saved untracked guide\n\nStashed passage.\n");
    root.git("stash", "push", "--include-untracked", "--message", "Save Markdown guide");
    await expect(graph(page).locator('app-graph-row[data-kind="stash"]')).toBeVisible();
    await graph(page).locator('app-graph-row[data-kind="stash"]').click();
    await entry(page, "scratch.md").click();
    await expect(page.getByTestId("diff-target")).toContainText(/stash/i);
    await expect(page.getByTestId("markdown-document")).toContainText("Stashed passage.");
    const stashedAdded = page.getByTestId("markdown-document").locator(".markdown-added");
    expect(await stashedAdded.count()).toBeGreaterThan(0);
    await expect(stashedAdded.last()).toContainText("Added");
  });

  test("separates staged and unstaged Markdown versions and keeps the selected passage through refresh", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-working-tree-versions");
    repo.write("README.md", "Base paragraph.\n\nLater stable paragraph.\n");
    commitAll(repo, "Start working tree document");
    repo.write("README.md", "Staged paragraph.\n\nLater stable paragraph.\n");
    repo.git("add", "README.md");
    repo.write("README.md", "Staged paragraph.\n\nLater outside paragraph.\n");
    await open(page, repo);
    await selectWorkingTree(page);
    await expect(entry(page, "README.md")).toHaveCount(2);

    await entry(page, "README.md").nth(0).click();
    await expect(page.getByTestId("diff-target")).toHaveText("Working tree against the index");
    await expect(page.getByTestId("markdown-document").locator(".markdown-inline-added")).toContainText("outside");
    await expect(page.getByTestId("markdown-document").locator(".markdown-inline-removed")).toContainText("stable");
    await expect(page.getByTestId("markdown-document")).not.toContainText("Base paragraph.");
    await expect(page.getByTestId("close-diff")).toHaveCount(1);

    await page.getByTestId("close-diff").click();
    await entry(page, "README.md").nth(1).click();
    await expect(page.getByTestId("diff-target")).toHaveText("Index against HEAD");
    await expect(page.getByTestId("markdown-document")).toContainText("Staged paragraph.");
    await expect(page.getByTestId("markdown-document")).not.toContainText("outside");

    await page.getByTestId("close-diff").click();
    await entry(page, "README.md").nth(0).click();
    await expect(page.getByTestId("markdown-document").locator(".markdown-inline-added")).toContainText("outside");
    repo.write("README.md", "Staged paragraph.\n\nLater refreshed paragraph.\n");
    await expect(page.getByTestId("markdown-document").locator(".markdown-inline-added")).toContainText("refreshed");
    await expect(page.getByTestId("diff-path")).toHaveText("README.md");

    repo.git("checkout", "--", "README.md");
    await expect(page.getByRole("heading", { name: "This file has no changes any more." })).toBeVisible();
    await expect(page.getByTestId("markdown-document")).toHaveCount(0);
  });

  test("updates additions and removals when a Markdown comparison is swapped and since-split is selected", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-comparison-directions");
    repo.write("README.md", "Shared base passage.\n\nFeature side starts here.\n\nMain side starts here.\n");
    commitAll(repo, "Shared base");
    repo.git("branch", "feature/review");
    repo.git("switch", "--quiet", "feature/review");
    repo.write("README.md", "Shared base passage.\n\nFeature side passage.\n\nMain side starts here.\n");
    commitAll(repo, "Feature Markdown change");
    repo.git("switch", "--quiet", "main");
    repo.write("README.md", "Shared base passage.\n\nFeature side starts here.\n\nMain side passage.\n");
    commitAll(repo, "Main Markdown change");
    await open(page, repo);

    await row(page, "Main Markdown change").click();
    await row(page, "Feature Markdown change").click({ modifiers: ["ControlOrMeta"] });
    await entry(page, "README.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document).toContainText("Shared base passage.");
    await expect(document.locator(".markdown-inline-removed").filter({ hasText: "starts here" }).first()).toContainText("starts here");
    await expect(document.locator(".markdown-inline-added").filter({ hasText: "passage" }).first()).toContainText("passage");
    await page.getByTestId("comparison-swap").click();
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await entry(page, "README.md").click();
    const swapped = page.getByTestId("markdown-document");
    await expect(swapped.locator(".markdown-inline-removed").filter({ hasText: "passage" }).first()).toContainText("passage");
    await expect(swapped.locator(".markdown-inline-added").filter({ hasText: "starts here" }).first()).toContainText("starts here");
    await page.getByTestId("comparison-since-split").check();
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await entry(page, "README.md").click();
    const sinceSplit = page.getByTestId("markdown-document");
    await expect(sinceSplit).toContainText("Shared base passage.");
    await expect(sinceSplit.locator(".markdown-inline-removed").filter({ hasText: "starts here" }).first()).toContainText("starts here");
    await expect(sinceSplit.locator(".markdown-inline-added").filter({ hasText: "passage" }).first()).toContainText("passage");
    await expect(sinceSplit).not.toContainText("Feature side passage.");
  });

  test("opens a merged Markdown change and Escape returns to the selected graph row", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-merge-and-escape");
    repo.write("README.md", "Feature paragraph starts here.\n\nMain paragraph starts here.\n");
    commitAll(repo, "Start merge document");
    repo.git("branch", "feature/review");
    repo.git("switch", "--quiet", "feature/review");
    repo.write("README.md", "Feature paragraph updated.\n\nMain paragraph starts here.\n");
    commitAll(repo, "Update feature Markdown");
    repo.git("switch", "--quiet", "main");
    repo.write("README.md", "Feature paragraph starts here.\n\nMain paragraph updated.\n");
    commitAll(repo, "Update main Markdown");
    repo.git("merge", "--no-ff", "--quiet", "feature/review", "--message", "Merge feature Markdown");
    await open(page, repo);

    const merge = row(page, "Merge feature Markdown");
    await merge.click();
    await entry(page, "README.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document.locator(".markdown-inline-removed")).toContainText("starts here");
    await expect(document.locator(".markdown-inline-added")).toContainText("updated");
    const featureParagraph = await document.locator(".markdown-changed").filter({ hasText: "Feature paragraph" }).first().textContent();
    expect(featureParagraph?.match(/Feature paragraph/g)).toHaveLength(1);
    const graphScrollTop = await graph(page).evaluate((element) => element.scrollTop);
    // Escape goes back to the file first, and from the file to the commit.
    await page.getByTestId("close-diff").press("Escape");
    await expect(page.getByTestId("file-list")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("diff-view")).toHaveCount(0);
    await expect(merge).toHaveClass(/selected/);
    await expect(page.getByTestId("subject")).toHaveText("Merge feature Markdown");
    await expect(graph(page)).toHaveJSProperty("scrollTop", graphScrollTop);
  });

  test("does not invent rendered passages or change stops for a content-free Markdown rename", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-rename-only");
    repo.write("old-name.md", "Unchanged document.\n");
    commitAll(repo, "Start rename-only document");
    repo.git("mv", "old-name.md", "new-name.md");
    commitAll(repo, "Rename Markdown document");
    await open(page, repo);
    await selectChange(page, "Rename Markdown document");
    await entry(page, "new-name.md").click();
    await expect(page.getByTestId("diff-status")).toContainText("Renamed");
    await expect(page.getByTestId("markdown-rendered")).toHaveCount(0);
    await expect(page.getByTestId("markdown-document")).toHaveCount(0);
    await expect(page.getByText("No content changes.")).toBeVisible();
  });

  test("falls back with a reason over the preview budget without changing the saved choice", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-preview-budget");
    const paragraph = "A representative **OpenSpec** review *paragraph* with `inline code` and ordinary words to measure output nodes.\n\n";
    const body = paragraph.repeat(4_000);
    repo.write("README.md", body);
    repo.write("next.md", "Before.\n");
    commitAll(repo, "Start preview budget documents");
    repo.write("README.md", body.replace("ordinary words", "changed words"));
    repo.write("next.md", "After.\n");
    commitAll(repo, "Update preview budget documents");
    await open(page, repo);
    await selectChange(page, "Update preview budget documents");
    await entry(page, "README.md").click();

    await expect(page.getByTestId("markdown-source-fallback")).toBeVisible();
    await expect(page.getByTestId("markdown-source-fallback")).toContainText("10,000 node limit");
    await expect(page.getByTestId("markdown-source")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("diff-viewport")).toBeVisible();
    await expect(page.getByTestId("markdown-document")).toHaveCount(0);
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("next.md");
    await expect(page.getByTestId("markdown-rendered")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("markdown-document")).toContainText("After.");
  });

  test("keeps the existing large diff confirmation ahead of Markdown preview and offers source", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-large-diff-gate");
    const oldSide = "before line with an unchanged run\n".repeat(180_000);
    repo.write("README.md", oldSide);
    commitAll(repo, "Start large Markdown file");
    repo.write("README.md", oldSide.replaceAll("unchanged run", "changed run"));
    commitAll(repo, "Edit large Markdown file");
    await open(page, repo);
    await selectChange(page, "Edit large Markdown file");
    await entry(page, "README.md").click();
    await expect(page.getByTestId("diff-special")).toBeVisible();
    await expect(page.getByTestId("show-anyway")).toBeVisible();
    await expect(page.getByTestId("markdown-document")).toHaveCount(0);
    await expect(page.getByTestId("markdown-fallback")).toHaveCount(0);
    await page.getByTestId("show-anyway").click();
    await expect(page.getByTestId("diff-viewport")).toBeVisible();
    await expect(page.getByTestId("diff-line").filter({ hasText: "changed run" }).first()).toBeVisible();
  });

  test("accepts theme input while a real worker preview reply is pending", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-worker-input-responsiveness");
    const oldText = `# Pending preview\n\n${"word ".repeat(185_000)}old-end\n`;
    repo.write("README.md", oldText);
    commitAll(repo, "Start worker responsiveness fixture");
    repo.write("README.md", oldText.replace("old-end", "new-end"));
    commitAll(repo, "Change worker responsiveness fixture");
    await page.evaluate(() => {
      type WorkerProbe = Window & { markdownWorkerResponse: Promise<void>; releaseMarkdownWorkerResponse?: () => void };
      let notifyResponse!: () => void;
      (window as WorkerProbe).markdownWorkerResponse = new Promise((resolve) => { notifyResponse = resolve; });
      const addEventListener = Worker.prototype.addEventListener;
      let held = false;
      Worker.prototype.addEventListener = function(type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
        if (type !== "message" || typeof listener !== "function") return addEventListener.call(this, type, listener, options);
        const worker = this;
        return addEventListener.call(this, type, ((event: MessageEvent<{ type?: string }>) => {
          if (!held && event.data.type === "done") {
            held = true;
            notifyResponse();
            (window as WorkerProbe).releaseMarkdownWorkerResponse = () => listener.call(worker, event);
            return;
          }
          listener.call(worker, event);
        }) as EventListener, options);
      };
    });
    await open(page, repo);
    await selectChange(page, "Change worker responsiveness fixture");
    await entry(page, "README.md").click();
    await page.evaluate(() => (window as Window & { markdownWorkerResponse: Promise<void> }).markdownWorkerResponse);
    await expect(page.getByTestId("markdown-rendering")).toBeVisible();
    await page.getByRole("button", { name: "Dark" }).click();
    await expect(page.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => (window as Window & { releaseMarkdownWorkerResponse?: () => void }).releaseMarkdownWorkerResponse?.());
    await expect(page.getByTestId("markdown-document")).toContainText("Pending preview");
  });

  test("measures a generated review document and a near-byte-limit preview while the interface stays responsive", async ({ signedIn: page }) => {
    test.slow(); // a large generated document: slower when several workers share the processor
    const repo = sandbox.create("markdown-preview-measurement");
    const representative = ["# Generated OpenSpec review", ...Array.from({ length: 60 }, (_, i) => `Requirement ${i + 1}: the reader can inspect a changed paragraph with clear context.`)].join("\n\n") + "\n";
    const largeParagraph = `# Near preview byte limit\n\n${"word ".repeat(185_000)}old-end\n`;
    repo.write("representative.md", "# Generated OpenSpec review\n\nDraft requirement text.\n");
    repo.write("near-limit.md", largeParagraph);
    commitAll(repo, "Start preview measurement fixtures");
    repo.write("representative.md", representative.replace("Requirement 30:", "Requirement 30 (updated):"));
    repo.write("near-limit.md", largeParagraph.replace("old-end", "new-end"));
    commitAll(repo, "Update preview measurement fixtures");
    await open(page, repo);
    await selectChange(page, "Update preview measurement fixtures");

    await page.evaluate(() => {
      const workerStarts = new Map<number, number>();
      const metrics: Array<{ roundTripMs: number; responseAt: number }> = [];
      (window as Window & { markdownWorkerMetrics: typeof metrics }).markdownWorkerMetrics = metrics;
      const postMessage = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function(message: unknown, transfer?: Transferable[]) {
        const request = message as { type?: string; id?: number };
        if (request?.type === "render" && request.id !== undefined) workerStarts.set(request.id, performance.now());
        postMessage.call(this, message, transfer);
      };
      const addEventListener = Worker.prototype.addEventListener;
      Worker.prototype.addEventListener = function(type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
        if (type !== "message" || typeof listener !== "function") return addEventListener.call(this, type, listener, options);
        const worker = this;
        return addEventListener.call(this, type, ((event: MessageEvent<{ id?: number; type?: string }>) => {
          const started = event.data.id === undefined ? undefined : workerStarts.get(event.data.id);
          if (started !== undefined && event.data.type !== undefined) {
            workerStarts.delete(event.data.id!);
            metrics.push({ roundTripMs: performance.now() - started, responseAt: performance.now() });
          }
          listener.call(worker, event);
        }) as EventListener, options);
      };
    });

    const measurements: Array<{ name: string; run: number; bytesPerSide: number; workerRoundTripMs: number; domReadyAfterWorkerMs: number; totalReadyMs: number }> = [];
    for (const [name, path] of [["representative", "representative.md"], ["near-limit", "near-limit.md"]] as const) {
      for (let run = 1; run <= 5; run++) {
        const metricIndex = await page.evaluate(() => (window as Window & { markdownWorkerMetrics: unknown[] }).markdownWorkerMetrics.length);
        await page.evaluate(() => performance.mark("markdown-preview-start"));
        await entry(page, path).click();
        await expect(page.getByTestId("markdown-document")).toBeVisible();
        const timing = await page.evaluate((startIndex) => {
          performance.mark("markdown-preview-ready");
          const metric = (window as Window & { markdownWorkerMetrics: Array<{ roundTripMs: number; responseAt: number }> }).markdownWorkerMetrics[startIndex];
          return {
            totalReadyMs: performance.measure("markdown-preview", "markdown-preview-start", "markdown-preview-ready").duration,
            workerRoundTripMs: metric.roundTripMs,
            domReadyAfterWorkerMs: performance.now() - metric.responseAt,
          };
        }, metricIndex);
        const bytesPerSide = new TextEncoder().encode(name === "representative" ? representative : largeParagraph).byteLength;
        const rounded = Object.fromEntries(Object.entries(timing).map(([key, value]) => [key, Math.round(value * 10) / 10])) as typeof timing;
        measurements.push({ name, run, bytesPerSide, ...rounded });
        await page.getByTestId("close-diff").click();
      }
    }
    console.log(`MARKDOWN_PREVIEW_MEASUREMENTS ${JSON.stringify(measurements)}`);
  });

  test("falls back from a 100,000-line preview and keeps the full source virtualized and scrollable", async ({ signedIn: page }) => {
    test.slow(); // a 100,000-line diff: slower when several workers share the processor
    const repo = sandbox.create("markdown-100k-source");
    const oldLines = Array.from({ length: 100_000 }, (_, i) => `l${String(i + 1).padStart(6, "0")}`).join("\n") + "\n";
    repo.write("README.md", oldLines);
    commitAll(repo, "Start 100,000-line Markdown source");
    repo.write("README.md", oldLines.replace("l050000", "changed 050000"));
    commitAll(repo, "Change one line in large Markdown source");
    await open(page, repo);
    await selectChange(page, "Change one line in large Markdown source");
    await entry(page, "README.md").click();
    await expect(page.getByTestId("markdown-source-fallback")).toContainText("10,000 line per side limit");
    await page.getByTestId("whole-file").check();
    const viewport = page.getByTestId("diff-viewport");
    await expect(viewport).toBeVisible();
    // The change that was in view stays in view; the start of the file is a scroll away.
    await expect(viewport).toContainText("changed 050000");
    await viewport.evaluate((element) => { element.scrollTop = 0; });
    await expect(viewport).toContainText("l000001");
    await page.getByRole("button", { name: "Dark" }).click();
    await expect(page.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
    await viewport.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await expect(viewport).toContainText("l100000");
  });

  test("discards a delayed diff after switching files and keeps the next Markdown preview usable", async ({ openApp }) => {
    const repo = sandbox.create("markdown-stale-diff-response");
    repo.write("README.md", "Before README.\n");
    repo.write("middle.ts", "export const value = 1;\n");
    repo.write("second.md", "Before guide.\n");
    commitAll(repo, "Start stale-response fixtures");
    repo.write("README.md", "After README.\n");
    repo.write("middle.ts", "export const value = 2;\n");
    repo.write("second.md", "After guide.\n");
    commitAll(repo, "Update stale-response fixtures");
    const page = await openApp(async (candidate) => {
      await candidate.route(/\/changes\/diff\?/, async (route) => {
        const request = new URL(route.request().url());
        if (request.searchParams.get("path") === "README.md") await new Promise((resolve) => setTimeout(resolve, 900));
        await route.continue();
      });
    });
    await open(page, repo);
    await selectChange(page, "Update stale-response fixtures");
    const isReadme = (request: Request) => request.url().includes("/changes/diff?") && new URL(request.url()).searchParams.get("path") === "README.md";
    const readmeEnded = Promise.race(["requestfinished" as const, "requestfailed" as const].map((event) => page.waitForEvent(event as "requestfinished", isReadme)));
    await entry(page, "README.md").click();
    await expect(page.getByTestId("diff-loading")).toBeVisible();
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("middle.ts");
    await expect(page.getByTestId("diff-line").filter({ hasText: "export const value = 2" })).toBeVisible();
    // The held answer has arrived, or the page gave the request up: either way nothing more comes for README.md.
    await readmeEnded;
    await expect(page.getByTestId("diff-path")).toHaveText("middle.ts");
    await expect(page.getByTestId("markdown-document")).toHaveCount(0);
  });

  test("discards a queued worker result after switching files and renders the next Markdown file", async ({ openApp }) => {
    const repo = sandbox.create("markdown-stale-worker-result");
    repo.write("README.md", "Before README.\n");
    repo.write("middle.ts", "export const value = 1;\n");
    repo.write("second.md", "Before guide.\n");
    commitAll(repo, "Start stale-worker fixtures");
    repo.write("README.md", "After README.\n");
    repo.write("middle.ts", "export const value = 2;\n");
    repo.write("second.md", "After guide.\n");
    commitAll(repo, "Update stale-worker fixtures");
    const page = await openApp(async (candidate) => {
      await candidate.addInitScript(() => {
        const original = Worker.prototype.postMessage;
        let notifyQueued!: () => void;
        (window as Window & { markdownRenderQueued: Promise<void> }).markdownRenderQueued = new Promise((resolve) => { notifyQueued = resolve; });
        Worker.prototype.postMessage = function(message: unknown, transfer?: Transferable[]) {
          const request = message as { type?: string };
          if (request?.type === "render") {
            notifyQueued();
            setTimeout(() => original.call(this, message, transfer), 900);
          } else original.call(this, message, transfer);
        };
      });
    });
    await open(page, repo);
    await selectChange(page, "Update stale-worker fixtures");
    await entry(page, "README.md").click();
    await page.evaluate(() => (window as Window & { markdownRenderQueued: Promise<void> }).markdownRenderQueued);
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("middle.ts");
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("second.md");
    // The worker answers in the order it is asked, and README.md was held back first: its late turn is over once this shows.
    await expect(page.getByTestId("markdown-document")).toContainText("After guide.");
    await expect(page.getByTestId("diff-path")).toHaveText("second.md");
    await expect(page.getByTestId("markdown-document")).toContainText("After guide.");
  });

  test("shows the Git diff error and still renders the next eligible Markdown file", async ({ openApp }) => {
    const repo = sandbox.create("markdown-preview-read-error");
    repo.write("README.md", "Before README.\n");
    repo.write("middle.ts", "export const value = 1;\n");
    repo.write("second.md", "Before guide.\n");
    commitAll(repo, "Start diff-error fixtures");
    repo.write("README.md", "After README.\n");
    repo.write("middle.ts", "export const value = 2;\n");
    repo.write("second.md", "After guide.\n");
    commitAll(repo, "Update diff-error fixtures");
    const page = await openApp(async (candidate) => {
      await candidate.route(/\/changes\/diff\?/, async (route) => {
        if (new URL(route.request().url()).searchParams.get("path") === "README.md") {
          await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "fatal: unable to read Markdown diff" }) });
        } else await route.continue();
      });
    });
    await open(page, repo);
    await selectChange(page, "Update diff-error fixtures");
    await entry(page, "README.md").click();
    await expect(page.getByTestId("diff-error")).toContainText("fatal: unable to read Markdown diff");
    await page.getByTestId("next-file").click();
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("second.md");
    await expect(page.getByTestId("markdown-document")).toContainText("After guide.");
  });
  test("colours additions and removals with the code view's fills, compact signs and a current status, in both themes", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-change-colours");
    repo.write("README.md", ["# Guide", "", "The first paragraph keeps most words and changes Monday only.", "", "A paragraph that will be deleted entirely.", "", "Middle words stay.", "", "Closing words.", ""].join("\n"));
    commitAll(repo, "Start colour fixtures");
    repo.write("README.md", ["# Guide", "", "The first paragraph keeps most words and changes Friday only.", "", "Middle words stay.", "", "A brand new paragraph that was added later.", "", "Closing words.", ""].join("\n"));
    repo.write("brand-new.md", ["# New document", "", "Every passage here is added.", "", "- first added item", "- second added item", ""].join("\n"));
    commitAll(repo, "Change colour fixtures");
    await open(page, repo);
    await selectChange(page, "Change colour fixtures");
    await entry(page, "README.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document).toBeVisible();
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const styles = await document.evaluate((article) => {
        const token = (name: string) => {
          const probe = article.ownerDocument.createElement("span");
          probe.style.backgroundColor = `var(${name})`;
          article.append(probe);
          const color = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return color;
        };
        const passage = (text: string) => [...article.querySelectorAll<HTMLElement>(".markdown-passage")].find((element) => element.textContent?.includes(text) && !element.querySelector(".markdown-passage"))!;
        const edited = passage("first paragraph");
        const removed = passage("deleted entirely");
        const added = passage("brand new paragraph");
        const word = (selector: string) => getComputedStyle(edited.querySelector<HTMLElement>(selector)!);
        const unchanged = passage("Closing words");
        return {
          addedFill: token("--diff-added"), removedFill: token("--diff-removed"), wordAdded: token("--diff-word-added"), wordRemoved: token("--diff-word-removed"),
          editedBackground: getComputedStyle(edited).backgroundColor, unchangedBackground: getComputedStyle(unchanged).backgroundColor,
          removedBackground: getComputedStyle(removed).backgroundColor, addedBackground: getComputedStyle(added).backgroundColor,
          removedWordBackground: word(".markdown-inline-removed").backgroundColor, addedWordBackground: word(".markdown-inline-added").backgroundColor,
          removedWordShadow: word(".markdown-inline-removed").boxShadow, addedWordShadow: word(".markdown-inline-added").boxShadow,
          unchangedWordInEdited: [...edited.querySelectorAll<HTMLElement>(".markdown-inline-mark:not(.markdown-inline-added):not(.markdown-inline-removed)")].map((element) => getComputedStyle(element).backgroundColor),
          wholeWordsInAdded: [...added.querySelectorAll<HTMLElement>(".markdown-inline-mark")].map((element) => getComputedStyle(element).backgroundColor),
          rails: [edited, removed, added].map((element) => parseFloat(getComputedStyle(element).borderInlineStartWidth)),
          signs: [removed, added].map((element) => element.querySelector(".markdown-sign")?.textContent ?? null),
          visibleStatusWords: [...article.querySelectorAll<HTMLElement>(".markdown-status-name")].every((element) => element.getBoundingClientRect().width <= 2),
        };
      });
      expect(styles.addedBackground).toBe(styles.addedFill);
      expect(styles.removedBackground).toBe(styles.removedFill);
      expect(styles.editedBackground).toBe("rgba(0, 0, 0, 0)");
      expect(styles.unchangedBackground).toBe("rgba(0, 0, 0, 0)");
      expect(styles.removedWordBackground).toBe(styles.wordRemoved);
      expect(styles.addedWordBackground).toBe(styles.wordAdded);
      expect(styles.removedWordShadow).toBe("none");
      expect(styles.addedWordShadow).toBe("none");
      expect(styles.unchangedWordInEdited.every((color) => color === "rgba(0, 0, 0, 0)")).toBe(true);
      expect(styles.wholeWordsInAdded.every((color) => color === "rgba(0, 0, 0, 0)")).toBe(true);
      expect(styles.rails).toEqual([0, 0, 0]);
      expect(styles.signs).toEqual(["−", "+"]);
      expect(styles.visibleStatusWords).toBe(true);
      // The current change's type sits beside the count, and the status names stay out of copied text.
      await expect(page.getByTestId("markdown-change-status")).toHaveText("Changed");
      await page.getByTestId("markdown-next-change").click();
      await expect(page.getByTestId("markdown-change-status")).toHaveText(/Removed|Added/);
      await page.getByTestId("markdown-previous-change").click();
      const copied = await document.evaluate((article) => {
        const range = article.ownerDocument.createRange();
        range.selectNodeContents(article);
        const selection = window.getSelection()!;
        selection.removeAllRanges();
        selection.addRange(range);
        return selection.toString();
      });
      expect(copied).toContain("A brand new paragraph that was added later.");
      expect(copied).not.toMatch(/\b(?:Added|Changed|Removed)\b|[+−]\s/);
      const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
      if (dir) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: join(dir, `colours-${theme}.png`) }); }
    }
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("brand-new.md");
    await expect(page.getByTestId("markdown-change-status")).toHaveText("Added");
    // An entirely added document: every passage uses the one fill, each marked once.
    const fills = await document.evaluate((article) => [...article.querySelectorAll<HTMLElement>("h1.markdown-passage, .markdown-passage.markdown-added")].map((element) => getComputedStyle(element).backgroundColor));
    expect(new Set(fills.filter((color) => color !== "rgba(0, 0, 0, 0)")).size).toBe(1);
    await expect(document.locator(".markdown-passage.markdown-removed")).toHaveCount(0);
  });

  test("fits an eight-column report table to the pane and scrolls locally only when columns cannot fit", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-eight-column-table");
    const row = (id: string, change: string) => `| ${id} | Description of the requirement that says the viewer ${change} and keeps explaining a long sentence in the cell | docs/architecture/very-long-directory-name/another-long-folder/${id}-notes-and-details.md | [link text that is long enough to wrap](docs/a.md) | Done | 2026-12-14 | High | Reviewed by the team |`;
    const header = ["| ID | Description | Path | Link | State | Date | Priority | Review |", "| --- | --- | --- | --- | --- | --- | --- | --- |"];
    repo.write("report.md", ["# Report", "", ...header, row("R1", "wraps"), row("R2", "stays"), ""].join("\n"));
    commitAll(repo, "Start report");
    repo.write("report.md", ["# Report", "", ...header, row("R1", "wraps text"), row("R2", "stays"), row("R3", "is new"), ""].join("\n"));
    commitAll(repo, "Update report");
    await open(page, repo);
    await selectChange(page, "Update report");
    await entry(page, "report.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document.locator("table")).toHaveCount(1);
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await page.setViewportSize({ width: 1800, height: 900 });
      const wide = await document.evaluate((article) => {
        const wrap = article.querySelector<HTMLElement>(".markdown-table-wrap")!;
        const paragraph = article.querySelector<HTMLElement>("h1")!.closest<HTMLElement>(".markdown-passage")!.getBoundingClientRect();
        const rect = wrap.getBoundingClientRect();
        return { overflows: wrap.scrollWidth > wrap.clientWidth + 1, left: Math.abs(rect.left - paragraph.left), right: Math.abs(rect.right - paragraph.right), cellWidths: [...wrap.querySelectorAll("thead th")].map((cell) => cell.getBoundingClientRect().width), articleOverflow: article.scrollWidth > article.clientWidth };
      });
      expect(wide.overflows).toBe(false);
      expect(wide.left).toBeLessThanOrEqual(2);
      expect(wide.right).toBeLessThanOrEqual(2);
      expect(wide.articleOverflow).toBe(false);
      expect(Math.min(...wide.cellWidths)).toBeGreaterThanOrEqual(30);
      // No ordinary word is split across lines; only the long path may break.
      const splitWords = () => document.evaluate((article) => {
        const words: string[] = [];
        for (const cell of article.querySelectorAll<HTMLElement>("tbody td")) {
          const column = [...cell.closest("tr")!.querySelectorAll("td")].indexOf(cell);
          if (column === 2) continue;
          const walker = article.ownerDocument.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            for (const match of (node.textContent ?? "").matchAll(/(?<![./_])[\p{L}\p{N}:-]+/gu)) {
              const range = article.ownerDocument.createRange();
              range.setStart(node, match.index!);
              range.setEnd(node, match.index! + match[0].length);
              if (new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1) words.push(match[0]);
            }
          }
        }
        return words;
      });
      expect(await splitWords()).toEqual([]);
      await page.setViewportSize({ width: 1440, height: 900 });
      expect(await splitWords()).toEqual([]);
      // On every platform the table is wider than its pane only when its columns cannot fit: its width never exceeds the larger of the room it has and its own min-content width.
      const fit = await document.evaluate((article) => {
        const wrap = article.querySelector<HTMLElement>(".markdown-table-wrap")!, table = wrap.querySelector("table")!;
        const style = getComputedStyle(wrap), room = wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        const width = table.getBoundingClientRect().width, inline = table.style.width;
        table.style.setProperty("width", "min-content", "important");
        const minimum = table.getBoundingClientRect().width;
        if (inline) table.style.width = inline; else table.style.removeProperty("width");
        return { width, room, minimum, articleOverflow: article.scrollWidth > article.clientWidth + 1, scroll: wrap.scrollWidth - wrap.clientWidth };
      });
      expect(fit.width, JSON.stringify(fit)).toBeLessThanOrEqual(Math.max(fit.room, fit.minimum) + 1);
      expect(fit.articleOverflow).toBe(false);
      // The Windows font is the daily one and gives this table an exact fit at 1440 px (a pane of about 780 px), so it never scrolls locally there; the macOS font is wider, and the rule above covers it.
      if (process.platform === "win32") expect(fit.scroll).toBeLessThanOrEqual(1);
      const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
      if (dir) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: join(dir, `table-1440-${theme}.png`) }); }
      await page.setViewportSize({ width: 1800, height: 900 });
      if (dir) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: join(dir, `table-wide-${theme}.png`) }); }
      await page.setViewportSize({ width: 720, height: 900 });
      // The window resize reaches the layout asynchronously on WebKit, so the measure waits for the resized layout.
      await expect.poll(() => document.evaluate((article) => {
        const wrap = article.querySelector<HTMLElement>(".markdown-table-wrap")!;
        return { localScroll: wrap.scrollWidth > wrap.clientWidth, articleOverflow: article.scrollWidth > article.clientWidth };
      })).toEqual({ localScroll: true, articleOverflow: false });
      if (dir) await page.screenshot({ path: join(dir, `table-narrow-${theme}.png`) });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test("aligns list markers, task boxes and item text in one column per level for every change state", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-list-alignment");
    const long = "a long sentence that keeps going so that it wraps onto a second and a third line inside a narrow reading column";
    repo.write("list.md", ["# Plan", "", "- Alpha item stays", `- Beta item with ${long}`, "- Gamma item removed later", "  - Nested kept item", `  - Nested removed item with ${long}`, "- [ ] Task one", "- [ ] Task two stays", "- [ ] Task gone", "", "1. First step", "2. Second step to change", "3. Third step", ""].join("\n"));
    commitAll(repo, "Start list fixtures");
    repo.write("list.md", ["# Plan", "", "- Alpha item stays", `- Beta item with edited ${long}`, `- Fresh addition with ${long}`, "  - Nested kept item", `  - Nested added item with ${long}`, "- [x] Task one", "- [ ] Task two stays", "- [ ] Task newly added", "", "1. First step", "2. Second step changed", "3. Third step", "4. Fourth step added", ""].join("\n"));
    commitAll(repo, "Update list fixtures");
    await open(page, repo);
    await selectChange(page, "Update list fixtures");
    await entry(page, "list.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document.locator("li").first()).toBeVisible();
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      for (const width of [1440, 700]) {
        await page.setViewportSize({ width, height: 900 });
        const measured = await document.evaluate((article) => [...article.querySelectorAll<HTMLElement>("li.markdown-passage")].map((item) => {
          const depth = [...article.querySelectorAll("li")].filter((other) => other !== item && other.contains(item)).length;
          const walker = article.ownerDocument.createTreeWalker(item, NodeFilter.SHOW_TEXT);
          let textRect: DOMRect | null = null;
          for (let node = walker.nextNode(); node && !textRect; node = walker.nextNode()) {
            const parent = node.parentElement;
            if (!node.textContent?.trim() || parent?.closest("app-markdown-change-label, .markdown-task-state, .markdown-item-number") || parent?.closest("li") !== item) continue;
            const range = article.ownerDocument.createRange();
            range.selectNodeContents(node);
            textRect = range.getClientRects()[0];
          }
          const boxes = item.querySelectorAll<HTMLInputElement>(":scope > .markdown-task-state input");
          const box = boxes.item(boxes.length - 1) as HTMLInputElement | null;
          const boxRect = box?.getBoundingClientRect();
          const itemRect = item.getBoundingClientRect();
          // A bullet is drawn by ::before; an ordered number is a real text span in the same column.
          const numberSpan = item.querySelector<HTMLElement>(":scope > .markdown-item-number");
          const before = numberSpan ? getComputedStyle(numberSpan) : getComputedStyle(item, "::before");
          return {
            depth, list: [...article.querySelectorAll("ul, ol")].indexOf(item.closest("ul, ol")!), left: itemRect.left, textLeft: textRect?.left ?? null, textTop: textRect?.top ?? null, textBottom: textRect?.bottom ?? null,
            task: box !== null, boxLeft: boxRect ? boxRect.left - itemRect.left : null, boxMiddle: boxRect ? boxRect.top + boxRect.height / 2 : null, boxRight: boxRect?.right ?? null,
            numberRight: numberSpan ? numberSpan.getBoundingClientRect().right : null, numberMiddle: numberSpan ? numberSpan.getBoundingClientRect().top + numberSpan.getBoundingClientRect().height / 2 : null,
            markerLeft: box ? null : before.left, markerTop: box ? null : before.top, markerContent: box ? null : numberSpan ? (numberSpan.textContent || "none") : before.content,
            parentTextLeft: item.parentElement?.closest("li")?.getBoundingClientRect().left ?? null,
          };
        }));
        expect(measured.length).toBeGreaterThanOrEqual(12);
        expect(measured.every((entry) => entry.textLeft !== null)).toBe(true);
        for (const list of new Set(measured.map((entry) => entry.list))) {
          for (const depth of [0, 1]) {
            const level = measured.filter((entry) => entry.list === list && entry.depth === depth);
            if (level.length < 2) continue;
            const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
            // One marker column and one text indent per list and level, whether an item is unchanged, added, removed, changed or a task.
            expect(spread(level.map((entry) => entry.left))).toBeLessThanOrEqual(1);
            expect(spread(level.map((entry) => entry.textLeft! - entry.left))).toBeLessThanOrEqual(1);
          }
        }
        const plain = measured.filter((entry) => !entry.task);
        expect(plain.length).toBeGreaterThanOrEqual(8);
        for (const list of new Set(plain.map((entry) => entry.list))) {
          expect(new Set(plain.filter((entry) => entry.list === list).map((entry) => entry.markerLeft)).size).toBe(1);
        }
        for (const entry of plain) {
          expect(parseFloat(entry.markerLeft!)).toBeGreaterThanOrEqual(14);
          expect(entry.markerTop).toBe("2px");
          expect(entry.markerContent).not.toBe("none");
          // An ordered number ends before the text and sits on its first line.
          if (entry.numberRight !== null) {
            expect(entry.numberRight).toBeLessThanOrEqual(entry.textLeft! + 0.5);
            expect(entry.numberMiddle!).toBeGreaterThan(entry.textTop!);
            expect(entry.numberMiddle!).toBeLessThan(entry.textBottom!);
          }
        }
        const tasks = measured.filter((entry) => entry.task);
        expect(tasks.length).toBeGreaterThanOrEqual(3);
        // Every item, in every change state, shows its marker at the same x as its siblings in the same list and level.
        expect(measured.every((entry) => entry.task || entry.markerContent !== "none")).toBe(true);
        for (const list of new Set(measured.map((entry) => entry.list))) {
          for (const depth of [0, 1]) {
            const xs = measured.filter((entry) => entry.list === list && entry.depth === depth).map((entry) => entry.task ? entry.left + entry.boxLeft! : entry.left + parseFloat(entry.markerLeft!));
            if (xs.length > 1) expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(1.5);
          }
        }
        for (const entry of tasks) {
          expect(entry.boxLeft! + 0).toBeGreaterThanOrEqual(12);
          expect(entry.boxRight!).toBeLessThanOrEqual(entry.textLeft! + 1);
          expect(entry.boxMiddle!).toBeGreaterThan(entry.textTop!);
          expect(entry.boxMiddle!).toBeLessThan(entry.textBottom!);
        }
        for (const entry of measured.filter((candidate) => candidate.depth === 1 && candidate.parentTextLeft !== null)) {
          expect(entry.left).toBeGreaterThan(entry.parentTextLeft!);
        }
      }
      const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
      if (dir) { mkdirSync(dir, { recursive: true }); await page.setViewportSize({ width: 1000, height: 900 }); await page.screenshot({ path: join(dir, `list-${theme}.png`) }); }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test("shows a heavily rewritten paragraph as old then new at one stop and keeps a light edit inline", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-rewrite-readability");
    repo.write("spec.md", [
      "The system SHALL provide the user with a list of the items in the queue of the day and the owner of each.", "",
      "Ship on Monday morning with the careful team and review on Tuesday evening after lunch.", "",
    ].join("\n"));
    commitAll(repo, "Start rewrite fixtures");
    repo.write("spec.md", [
      "A reviewer MAY open the report of any file in a folder, so the notes of every run stay with the log of it.", "",
      "Ship on Friday morning with the careful team and review on Wednesday evening after lunch.", "",
    ].join("\n"));
    commitAll(repo, "Update rewrite fixtures");
    await open(page, repo);
    await selectChange(page, "Update rewrite fixtures");
    await entry(page, "spec.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(page.getByTestId("markdown-change-count")).toHaveText("1 of 2");
    const heavy = document.locator('[data-testid="markdown-passage"]').filter({ hasText: "reviewer MAY" }).first();
    await expect(heavy.locator(".markdown-inline-removed")).toHaveCount(1);
    await expect(heavy.locator(".markdown-inline-added")).toHaveCount(1);
    await expect(heavy.locator(".markdown-inline-removed")).toContainText("The system SHALL provide the user with a list of the items in the queue of the day and the owner of each.");
    await expect(heavy.locator(".markdown-inline-added")).toContainText("A reviewer MAY open the report of any file in a folder, so the notes of every run stay with the log of it.");
    const light = document.locator('[data-testid="markdown-passage"]').filter({ hasText: "careful team" }).first();
    await expect(light.locator(".markdown-inline-removed")).toHaveCount(2);
    await expect(light.locator(".markdown-inline-added")).toHaveCount(2);
    expect(((await light.innerText()).match(/careful team/g) ?? []).length).toBe(1);
    await page.getByTestId("markdown-next-change").click();
    await expect(page.getByTestId("markdown-change-count")).toHaveText("2 of 2");
  });

  test("keeps the overview beside the rendered scrollbar on the real geometry through resize, wrapping, refresh and file changes", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-overview");
    const paragraph = (index: number) => `Paragraph ${index} has enough ordinary words to wrap onto several lines when the reading column is narrow, because the overview must follow real text flow and not guess from source line numbers.`;
    const body = (edited: boolean) => ["# Overview", "", ...Array.from({ length: 24 }, (_, index) => `${edited && (index === 2 || index === 20) ? "Edited " : ""}${paragraph(index)}\n`)].join("\n");
    repo.write("long.md", body(false));
    repo.write("other.md", "Before other.\n\nTail.\n");
    commitAll(repo, "Start overview fixtures");
    repo.write("long.md", body(true));
    repo.write("other.md", "After other.\n\nTail.\n");
    commitAll(repo, "Update overview fixtures");
    await open(page, repo);
    await selectChange(page, "Update overview fixtures");
    await entry(page, "long.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document.locator("[data-change-id]").first()).toBeVisible();
    const geometry = () => page.evaluate(() => {
      const article = window.document.querySelector<HTMLElement>('[data-testid="markdown-document"]');
      if (!article) return { markers: [], expected: [], scrollHeight: 0, sideBySide: false };
      const origin = article.getBoundingClientRect().top - article.scrollTop;
      const stops = new Map<string, { top: number; bottom: number }>();
      article.querySelectorAll<HTMLElement>("[data-change-id]").forEach((element) => {
        const rect = element.getBoundingClientRect();
        const span = stops.get(element.dataset["changeId"]!);
        if (span) { span.top = Math.min(span.top, rect.top - origin); span.bottom = Math.max(span.bottom, rect.bottom - origin); } else stops.set(element.dataset["changeId"]!, { top: rect.top - origin, bottom: rect.bottom - origin });
      });
      const overview = window.document.querySelector<HTMLElement>('[data-testid="markdown-overview"]');
      const markers = [...(overview?.querySelectorAll<HTMLElement>(".overview-marker") ?? [])].map((marker) => ({ top: parseFloat(marker.style.top), height: parseFloat(marker.style.height) }));
      const expected = [...stops.values()].map((span) => ({ top: span.top / article.scrollHeight * 100, height: (span.bottom - span.top) / article.scrollHeight * 100 }));
      const strip = overview?.getBoundingClientRect();
      const box = article.getBoundingClientRect();
      return { markers, expected, scrollHeight: article.scrollHeight, sideBySide: strip ? Math.abs(strip.top - box.top) <= 1 && Math.abs(strip.bottom - box.bottom) <= 1 && strip.left >= box.right - 1 : false };
    });
    const agrees = async () => {
      const found = await geometry();
      return found.markers.length === found.expected.length && found.markers.length > 0 && found.sideBySide
        && found.markers.every((marker, index) => Math.abs(marker.top - found.expected[index].top) < 0.3 && Math.abs(marker.height - found.expected[index].height) < 0.3);
    };
    await expect.poll(agrees).toBe(true);
    const wide = await geometry();
    expect(wide.markers).toHaveLength(2);
    expect(wide.markers[0].top).toBeLessThan(wide.markers[1].top);
    await page.setViewportSize({ width: 720, height: 900 });
    await expect.poll(async () => (await geometry()).scrollHeight).toBeGreaterThan(wide.scrollHeight);
    await expect.poll(agrees).toBe(true);
    const narrow = await geometry();
    expect(Math.abs(narrow.markers[1].top - wide.markers[1].top)).toBeGreaterThan(0);
    // Navigation and manual scrolling keep working beside the overview.
    await page.getByTestId("markdown-next-change").click();
    await expect(page.getByTestId("markdown-change-count")).toHaveText("2 of 2");
    await document.evaluate((article) => { article.scrollTop = 0; });
    await expect(page.getByTestId("markdown-change-count")).toHaveText("1 of 2");
    // A refresh with a new change rebuilds the marks from the new layout.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("other.md");
    await expect(page.getByTestId("markdown-change-count")).toHaveText("1 of 1");
    await expect.poll(async () => (await geometry()).markers.length).toBe(1);
    await expect.poll(agrees).toBe(true);
    await page.getByTestId("previous-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("long.md");
    await expect.poll(async () => (await geometry()).markers.length).toBe(2);
    await expect.poll(agrees).toBe(true);
    await page.getByTestId("markdown-source").click();
    await expect(page.getByTestId("markdown-overview")).toHaveCount(0);
    await page.getByTestId("markdown-rendered").click();
    await expect.poll(agrees).toBe(true);
    const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    if (dir) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: join(dir, "overview.png") }); }
  });
  test("pairs corresponding list items next to unrelated edits and keeps relabelled items under one marker", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-list-pairing");
    repo.write("mixed.md", ["# Mixed", "", "- Alpha stays", "- Beta changes today", "- [ ] Task one", ""].join("\n"));
    repo.write("relabel.md", ["# Relabel", "", "- Foo", "  - child a", "  - child b", "", "- [ ] Alpha", "  - [ ] nested task", "  - nested plain", "", "Ship the release candidate to every staging cluster tonight.", ""].join("\n"));
    commitAll(repo, "Start pairing fixtures");
    repo.write("mixed.md", ["# Mixed", "", "- Alpha stays", "- Beta changed today", "- Gamma is added", "- [x] Task one", ""].join("\n"));
    repo.write("relabel.md", ["# Relabel", "", "- Bar", "  - child a", "  - child b", "", "- [ ] Omega", "  - [x] nested task", "  - nested plain", "", "Rotate vendor credentials quarterly, then archive stale tokens safely.", ""].join("\n"));
    commitAll(repo, "Update pairing fixtures");
    await open(page, repo);
    await selectChange(page, "Update pairing fixtures");
    const document = page.getByTestId("markdown-document");
    const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    await entry(page, "mixed.md").click();
    await expect(document.locator("li")).toHaveCount(4);
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      // Beta is edited inline under one marker, the task shows its state change, and only Gamma is added.
      await expect(document.locator("li.markdown-passage")).toHaveCount(4);
      await expect(document.locator("li").filter({ hasText: "Beta" }).locator(".markdown-inline-removed")).toHaveText("changes");
      await expect(document.locator("li").filter({ hasText: "Beta" }).locator(".markdown-inline-added")).toHaveText("changed");
      await expect(document.locator("li.markdown-added")).toHaveCount(1);
      await expect(document.locator("li.markdown-removed")).toHaveCount(0);
      await expect(document.locator("li").filter({ hasText: "Task one" }).locator('input[type="checkbox"]')).toHaveCount(2);
      await expect(page.getByTestId("markdown-change-count")).toHaveText("1 of 3");
      if (dir) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: join(dir, `mixed-${theme}.png`) }); }
    }
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("relabel.md");
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      // Nested children appear once, each relabelled item reads old then new on one line under one marker, and the nested task keeps its state change.
      for (const text of ["child a", "child b", "nested plain"]) await expect(document.locator("li:not(:has(li))").filter({ hasText: text })).toHaveCount(1);
      const foo = document.locator("li").filter({ has: page.locator(".markdown-inline-removed", { hasText: "Foo" }) }).first();
      await expect(foo.locator(".markdown-inline-added").first()).toHaveText("Bar");
      await expect(document.locator("li:not(:has(li))", { hasText: "nested task" }).locator('input[type="checkbox"]')).toHaveCount(2);
      const markers = await document.evaluate((article) => [...article.querySelectorAll<HTMLElement>("li.markdown-passage")].filter((item) => !item.querySelector(":scope > .markdown-task-state")).map((item) => item.querySelector(":scope > .markdown-item-number") ? "number" : getComputedStyle(item, "::before").content));
      expect(markers.every((content) => content !== "none")).toBe(true);
      // A rewrite sharing under 30% of its words is still one stop: old text, then new text.
      const rewrite = document.locator('[data-testid="markdown-passage"]').filter({ hasText: "Rotate vendor" }).first();
      await expect(rewrite.locator(".markdown-inline-removed")).toHaveCount(1);
      await expect(rewrite.locator(".markdown-inline-added")).toHaveCount(1);
      await expect(page.getByTestId("markdown-change-count")).toHaveText(/^1 of \d+$/);
      if (dir) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: join(dir, `relabel-${theme}.png`) }); }
    }
    const stops = Number((await page.getByTestId("markdown-change-count").textContent())!.split(" of ")[1]);
    expect(stops).toBeLessThanOrEqual(4);
  });

  test("never splits prose tokens such as Node.js, snake_case and and/or, and keeps signs on the first line", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-prose-tokens");
    const prose = Array.from({ length: 12 }, () => "Use Node.js with snake_case names and/or and/or v1.25 before the build").join(" ");
    repo.write("prose.md", ["# Prose", "", `${prose} one.`, "", "```text", "removed code line", "second removed line", "```", "", "Closing paragraph.", ""].join("\n"));
    commitAll(repo, "Start prose fixtures");
    repo.write("prose.md", ["# Prose", "", `${prose} two.`, "", "```text", "added code line", "```", "", "Closing paragraph.", ""].join("\n"));
    commitAll(repo, "Update prose fixtures");
    await open(page, repo);
    await selectChange(page, "Update prose fixtures");
    await entry(page, "prose.md").click();
    const document = page.getByTestId("markdown-document");
    await expect(document).toContainText("snake_case");
    for (const width of [1440, 1100, 900, 720]) {
      await page.setViewportSize({ width, height: 900 });
      const split = await document.evaluate((article) => {
        const found: string[] = [];
        const walker = article.ownerDocument.createTreeWalker(article.querySelector("p, .markdown-passage")!.closest(".markdown-passage")!, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (const match of (node.textContent ?? "").matchAll(/Node\.js|snake_case|and\/or|v1\.25/g)) {
            const range = article.ownerDocument.createRange();
            range.setStart(node, match.index!);
            range.setEnd(node, match.index! + match[0].length);
            if (new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1) found.push(match[0]);
          }
        }
        return found;
      });
      expect(split).toEqual([]);
      // No wrapped count at the narrow width, and the count, status and buttons stay readable.
      const lines = await page.getByTestId("markdown-change-count").evaluate((element) => { const range = element.ownerDocument.createRange(); range.selectNodeContents(element); return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size; });
      expect(lines).toBe(1);
      const status = await page.getByTestId("markdown-change-status").evaluate((element) => { const range = element.ownerDocument.createRange(); range.selectNodeContents(element); return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size; });
      expect(status).toBe(1);
      if (width === 720 && process.env["SWITCHYARD_SCREENSHOT_DIR"]) { mkdirSync(process.env["SWITCHYARD_SCREENSHOT_DIR"], { recursive: true }); await page.screenshot({ path: join(process.env["SWITCHYARD_SCREENSHOT_DIR"], "narrow-count.png") }); }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    // Whole old and new code uses fill and sign only, with no strikethrough, and each sign sits on the first line of its passage.
    const checks = await document.evaluate((article) => {
      const lineOf = (element: Element) => { const range = article.ownerDocument.createRange(); range.selectNodeContents(element); return range.getClientRects()[0]; };
      const versions = [...article.querySelectorAll<HTMLElement>(".markdown-code-version")];
      return versions.map((version) => {
        const sign = version.querySelector<HTMLElement>(".markdown-sign")!.getBoundingClientRect();
        const first = lineOf(version.querySelector("code")!);
        const words = [...version.querySelectorAll<HTMLElement>(".markdown-inline-mark")].map((element) => getComputedStyle(element).textDecorationLine);
        return { signMiddle: sign.top + sign.height / 2, lineTop: first.top, lineBottom: first.bottom, words };
      });
    });
    expect(checks.length).toBe(2);
    for (const entryCheck of checks) {
      expect(entryCheck.words.every((decoration) => decoration === "none")).toBe(true);
      expect(entryCheck.signMiddle).toBeGreaterThan(entryCheck.lineTop - 3);
      expect(entryCheck.signMiddle).toBeLessThan(entryCheck.lineBottom + 3);
    }
  });

  test("centers every plus and minus sign on the first text line of its passage, for every kind of passage", async ({ signedIn: page, browserName }) => {
    const set = (tag: string) => [
      `# ${tag} heading one`, "", `## ${tag} heading two`, "", `### ${tag} heading three`, "", `#### ${tag} heading four`, "",
      `A ${tag} paragraph with enough words to wrap onto a second line when the pane is narrow, because the sign must stay on the first line only and never follow the wrap.`, "",
      `> A ${tag} quoted paragraph.`, ">", `> A second ${tag} quoted paragraph.`, "",
      `- ${tag} bullet`, `  - ${tag} nested bullet`, `- ${tag} loose item first paragraph`, "", `  ${tag} loose item second paragraph`, "",
      `1. ${tag} numbered`, `2. ${tag} second numbered`, "",
      `- [ ] ${tag} task`, `- [x] ${tag} done task`, "",
      "```text", `${tag} code line one`, `${tag} code line two`, "```", "",
      `| ${tag} A | ${tag} B |`, "| --- | --- |", `| ${tag} cell | ${tag} cell |`, "",
      `[${tag}-ref]: https://example.invalid/${tag} "${tag}"`, "",
    ];
    const repo = sandbox.create("markdown-sign-geometry");
    // Kept structures that gain or lose one nested item, one paragraph in an item or one quoted paragraph.
    const kept = (tag: string | null) => [
      "## Kept heading", "", "Kept paragraph text.", "", "```text", "kept code line", "```", "",
      "- Kept item", "  - kept child", ...(tag ? [`  - ${tag} nested child`] : []), "", ...(tag ? [`  ${tag} paragraph inside the item`, ""] : []),
      "> Kept quote", ">", ...(tag ? [`> ${tag} quoted paragraph`] : []), "",
      "- [ ] Kept task", ...(tag ? [`  - [ ] ${tag} nested task`] : []), "",
    ];
    // Whole removed passages and whole added passages are kept in separate files, so no removed passage pairs with an added one.
    repo.write("signs-a.md", ["Anchor one.", "", ...set("removed"), "Anchor two.", "", ...kept("removed"), "| Kept A | Kept B |", "| --- | --- |", "| kept | kept |", "| removed row | row |", ""].join("\n"));
    repo.write("signs-b.md", ["Anchor one.", "", "Anchor two.", "", ...kept(null), "| Kept A | Kept B |", "| --- | --- |", "| kept | kept |", ""].join("\n"));
    commitAll(repo, "Start sign fixtures");
    repo.write("signs-a.md", ["Anchor one.", "", "Anchor two.", "", ...kept(null), "| Kept A | Kept B |", "| --- | --- |", "| kept | kept |", ""].join("\n"));
    repo.write("signs-b.md", ["Anchor one.", "", ...set("added"), "Anchor two.", "", ...kept("added"), "| Kept A | Kept B |", "| --- | --- |", "| kept | kept |", "| added row | row |", ""].join("\n"));
    commitAll(repo, "Update sign fixtures");
    await open(page, repo);
    await selectChange(page, "Update sign fixtures");
    const document = page.getByTestId("markdown-document");
    const showFile = async (name: string, text: string) => { await entry(page, name).click(); await expect(document).toContainText(text); };
    const measure = () => document.evaluate((article) => {
      const doc = article.ownerDocument;
      const firstLine = (scope: Element) => {
        const walker = doc.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const parent = node.parentElement!;
          if (!node.textContent?.trim() || parent.closest(".markdown-change-label, .markdown-task-state, .markdown-item-number")) continue;
          const range = doc.createRange();
          range.selectNodeContents(node);
          const rect = range.getClientRects()[0];
          if (rect && rect.height > 0) return rect;
        }
        return null;
      };
      const found: { kind: string; sign: string; delta: number; gap: number; x: number; inside: boolean; visible: boolean }[] = [];
      const edges: { kind: string; signed: boolean; left: number }[] = [];
      const kindOf = (passage: HTMLElement) => {
        const tag = passage.tagName.toLowerCase();
        return passage.classList.contains("markdown-code") ? "code"
          : passage.classList.contains("markdown-task-copy") ? "task-copy"
            : tag === "li" ? `li${passage.classList.contains("markdown-ordered-item") ? "-ordered" : ""}${passage.classList.contains("markdown-task-item") ? "-task" : ""}${passage.parentElement?.closest("li") ? "-nested" : ""}`
              : tag === "section" && passage.dataset["level"] ? `h${passage.dataset["level"]}`
                : tag === "div" ? "table" : passage.closest("li") ? `${tag}-in-item` : passage.closest("blockquote") ? `${tag}-in-quote` : tag;
      };
      for (const label of article.querySelectorAll<HTMLElement>("app-markdown-change-label")) {
        const glyph = label.querySelector<HTMLElement>(".markdown-sign");
        if (!glyph) continue;
        const scope = label.closest<HTMLElement>(".markdown-code-version, .markdown-passage")!;
        const passage = label.closest<HTMLElement>(".markdown-passage")!;
        glyph.scrollIntoView({ block: "center" });
        const line = firstLine(scope);
        if (!line) continue;
        const box = glyph.getBoundingClientRect();
        const slot = label.querySelector<HTMLElement>(".markdown-sign-line")!.getBoundingClientRect();
        const kind = scope.classList.contains("markdown-code-version") ? "code-version" : kindOf(passage);
        // The fill: code lines carry it, an item's text belongs to the item, anything else is the passage itself.
        const owner = passage.classList.contains("markdown-task-copy") ? passage.closest<HTMLElement>("li")! : passage;
        const fill = (scope.querySelector(".markdown-code-source") ?? owner).getBoundingClientRect();
        // An item's marker column starts at the gutter; everything else starts with its text.
        const edge = owner.tagName === "LI" ? owner.getBoundingClientRect().left + parseFloat(getComputedStyle(owner).getPropertyValue("--gutter")) : line.left;
        found.push({ kind, sign: glyph.textContent!, delta: box.top + box.height / 2 - (line.top + line.height / 2), gap: edge - box.right, x: slot.left, inside: slot.left >= fill.left - 0.5 && slot.right <= fill.right + 0.5, visible: !!doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest(".markdown-sign-line") });
      }
      // A table row's sign is drawn by its first cell.
      for (const cell of article.querySelectorAll<HTMLElement>("[data-row-sign]")) {
        const style = getComputedStyle(cell, "::before");
        const line = firstLine(cell);
        if (!line) continue;
        const rect = cell.getBoundingClientRect();
        const left = rect.left + parseFloat(getComputedStyle(cell).borderLeftWidth) + parseFloat(style.left);
        const top = rect.top + parseFloat(getComputedStyle(cell).borderTopWidth) + parseFloat(style.top);
        found.push({ kind: `row-${cell.tagName.toLowerCase()}`, sign: cell.dataset["rowSign"]!, delta: top + parseFloat(style.height) / 2 - (line.top + line.height / 2), gap: line.left - (left + parseFloat(style.width)), x: left, inside: left >= rect.left && left + parseFloat(style.width) <= rect.right, visible: true });
      }
      // The text edge of top-level passages, changed or not.
      for (const passage of article.querySelectorAll<HTMLElement>(".markdown-passage")) {
        const cell = passage.classList.contains("markdown-table-cell") && passage.parentElement?.parentElement?.firstElementChild === passage.parentElement;
        if (passage.closest("li, blockquote") && !cell) continue;
        if (passage.tagName === "UL" || passage.tagName === "OL" || passage.tagName === "TR" || passage.tagName === "DIV" || (passage.classList.contains("markdown-table-cell") && !cell)) continue;
        const line = firstLine(passage);
        if (!line) continue;
        const signed = !!passage.querySelector(":scope > app-markdown-change-label .markdown-sign, :scope .markdown-code-version .markdown-sign") || passage.hasAttribute("data-row-sign");
        edges.push({ kind: cell ? "cell-first" : kindOf(passage), signed, left: line.left });
      }
      return { found, edges };
    });
    const kinds = new Set<string>();
    for (const [name, text] of [["signs-a.md", "removed heading four"], ["signs-b.md", "added heading four"]]) {
      await showFile(name, text);
      for (const width of [1440, 720]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(async () => (await measure()).found.length).toBeGreaterThan(15);
        const { found: signs, edges } = await measure();
        for (const item of signs) {
          kinds.add(item.kind);
          expect(Math.abs(item.delta), `${name} ${item.kind} ${item.sign} at ${width}`).toBeLessThanOrEqual(1.5);
          expect(item.gap, `${name} ${item.kind} ${item.sign} gap at ${width}`).toBeGreaterThanOrEqual(4);
          expect(item.inside, `${name} ${item.kind} ${item.sign} inside its fill at ${width}`).toBe(true);
          expect(item.visible, `${name} ${item.kind} ${item.sign} is not covered at ${width}`).toBe(true);
        }
        // Signs of all top-level passages share one column.
        const topLevel = signs.filter((item) => /^(h[1-4]|section|li|li-ordered|li-task|code|row-td|row-th)$/.test(item.kind));
        expect(topLevel.length).toBeGreaterThan(8);
        for (const item of topLevel) expect(Math.abs(item.x - topLevel[0].x), `${name} ${item.kind} column at ${width}`).toBeLessThanOrEqual(1);
        // The text edge is the same for changed and unchanged passages of a kind, and shared by prose, headings, code and tables.
        expect(edges.some((edge) => edge.signed) && edges.some((edge) => !edge.signed)).toBe(true);
        for (const kind of new Set(edges.map((edge) => edge.kind))) {
          const lefts = edges.filter((edge) => edge.kind === kind).map((edge) => edge.left);
          expect(Math.max(...lefts) - Math.min(...lefts), `${name} text edge of ${kind} at ${width}`).toBeLessThanOrEqual(1);
        }
        const shared = edges.filter((edge) => /^(h[1-4]|section|code|cell-first)$/.test(edge.kind)).map((edge) => edge.left);
        expect(Math.max(...shared) - Math.min(...shared), `${name} shared text edge at ${width}`).toBeLessThanOrEqual(1.5);
      }
    }
    for (const expected of ["h1", "h2", "h3", "h4", "section", "section-in-quote", "li", "li-ordered", "li-task", "li-nested", "li-task-nested", "section-in-item", "code", "row-td", "row-th"]) expect(kinds, expected).toContain(expected);
    await page.setViewportSize({ width: 1440, height: 900 });
    const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    if (dir) {
      mkdirSync(dir, { recursive: true });
      for (const theme of ["light", "dark"] as const) {
        await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        for (const [name, text, label] of [["signs-a.md", "removed heading four", "removed"], ["signs-b.md", "added heading four", "added"]]) {
          await showFile(name, text);
          for (const [part, share] of [["top", 0], ["middle", 0.45], ["end", 1]] as const) {
            await document.evaluate((article, ratio) => { article.scrollTop = article.scrollHeight * ratio; }, share);
            await page.screenshot({ path: join(dir, `signs-${label}-${part}-${theme}.png`) });
          }
          await page.setViewportSize({ width: 720, height: 900 });
          for (const [part, share] of [["top", 0], ["middle", 0.45]] as const) {
            await document.evaluate((article, ratio) => { article.scrollTop = article.scrollHeight * ratio; }, share);
            await page.screenshot({ path: join(dir, `signs-${label}-narrow-${part}-${theme}.png`) });
          }
          await page.setViewportSize({ width: 1440, height: 900 });
          // A 2x capture of a heading, a list item and a code block (Chromium only: it needs a device scale factor).
          if (browserName === "chromium") {
            const session = await page.context().newCDPSession(page);
            await session.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
            for (const [part, selector] of [["heading", "[data-level='2']"], ["item", "li.markdown-passage"], ["item-paragraph", "li > app-markdown-block-view > section.markdown-passage"], ["code", ".markdown-code"], ["row", "tr.markdown-table-row"]] as const) {
              await document.evaluate((article, query) => article.querySelector(query)?.scrollIntoView({ block: "center" }), selector);
              const box = await document.locator(selector).first().boundingBox();
              if (box) await page.screenshot({ path: join(dir, `signs-${label}-zoom-${part}-${theme}.png`), clip: { x: Math.max(0, box.x - 4), y: Math.max(0, box.y - 4), width: Math.min(520, box.width + 8), height: Math.min(120, box.height + 8) } });
            }
            await session.send("Emulation.clearDeviceMetricsOverride");
            await session.detach();
          }
        }
      }
    }
  });

  test("moves through every change in both directions, however many fit in one view, and keeps the selection when scrolling settles", async ({ signedIn: page }) => {
    test.slow(); // about 20 stops, each checked until the scroll has settled
    const filler = (from: number, count: number) => Array.from({ length: count }, (_, i) => `Unchanged filler ${from + i}.\n`);
    const change = (n: number, word: string) => [`Change ${n} says ${word}.`, ""];
    const build = (word: string) => [
      ...change(1, word), ...change(2, word), ...change(3, word), ...filler(0, 40),
      ...change(4, word), ...change(5, word), ...change(6, word), ...change(7, word), ...filler(100, 40),
      ...change(8, word), ...change(9, word),
    ].join("\n");
    const repo = sandbox.create("markdown-change-stops");
    repo.write("stops.md", build("old"));
    repo.write("tiny.md", ["Short one.", "", "Short two.", "", "Short three.", "", "Short four.", "", "Short five.", ""].join("\n"));
    commitAll(repo, "Start stop fixtures");
    repo.write("stops.md", build("new"));
    repo.write("tiny.md", ["Short one!", "", "Short two!", "", "Short three!", "", "Short four!", "", "Short five!", ""].join("\n"));
    commitAll(repo, "Update stop fixtures");
    await open(page, repo);
    await selectChange(page, "Update stop fixtures");
    await entry(page, "stops.md").click();
    const document = page.getByTestId("markdown-document");
    const count = page.getByTestId("markdown-change-count");
    const next = page.getByTestId("markdown-next-change");
    const previous = page.getByTestId("markdown-previous-change");
    const active = page.locator('[data-testid="markdown-passage"][aria-current="location"]');
    await expect(count).toHaveText("1 of 9");
    const settle = () => scrollSettled(document);
    const expectStop = async (n: number) => {
      await expect(count).toHaveText(`${n} of 9`);
      await expect(active).toHaveCount(1);
      await expect(active).toContainText(`Change ${n} says`);
      await expect(active).toBeInViewport();
      await settle();
      await expect(count).toHaveText(`${n} of 9`);
      await expect(active).toContainText(`Change ${n} says`);
      await expect(page.getByTestId("markdown-change-status")).toHaveText("Changed");
      await expect(document.locator('[aria-current="location"]')).toHaveCount(1);
    };
    await expectStop(1);
    for (let n = 2; n <= 9; n++) { await next.click(); await expectStop(n); }
    await expect(next).toBeDisabled();
    for (let n = 8; n >= 1; n--) { await previous.click(); await expectStop(n); }
    await expect(previous).toBeDisabled();

    // Rapid presses by mouse and by keyboard land on the right stop and stay there.
    for (let i = 0; i < 5; i++) await next.click({ delay: 0 });
    await expectStop(6);
    await next.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
    await expectStop(9);
    await previous.focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press("Space");
    await expectStop(5);

    // A document that does not scroll at all.
    await entry(page, "tiny.md").click();
    await expect(page.getByTestId("diff-path")).toHaveText("tiny.md");
    await expect(count).toHaveText("1 of 5");
    expect(await document.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true);
    for (let n = 2; n <= 5; n++) { await next.click(); await expect(count).toHaveText(`${n} of 5`); await expect(active).toContainText(["Short one", "Short two", "Short three", "Short four", "Short five"][n - 1]); }
    for (let n = 4; n >= 1; n--) { await previous.click(); await expect(count).toHaveText(`${n} of 5`); await expect(active).toContainText(["Short one", "Short two", "Short three", "Short four", "Short five"][n - 1]); }
  });

  test("changes the current passage only after it has scrolled out of view, and never makes the document jump", async ({ signedIn: page }) => {
    const filler = (from: number, count: number) => Array.from({ length: count }, (_, i) => `Unchanged filler ${from + i}.\n`);
    const build = (word: string) => [`Change 1 says ${word}.\n`, ...filler(0, 60), `Change 2 says ${word}.\n`, `Change 3 says ${word}.\n`, ...filler(100, 60), `Change 4 says ${word}.\n`].join("\n");
    const repo = sandbox.create("markdown-scroll-away");
    repo.write("away.md", build("old"));
    commitAll(repo, "Start scroll fixtures");
    repo.write("away.md", build("new"));
    commitAll(repo, "Update scroll fixtures");
    await open(page, repo);
    await selectChange(page, "Update scroll fixtures");
    await entry(page, "away.md").click();
    const document = page.getByTestId("markdown-document");
    const count = page.getByTestId("markdown-change-count");
    const active = page.locator('[data-testid="markdown-passage"][aria-current="location"]');
    await expect(count).toHaveText("1 of 4");
    const top = () => document.evaluate((element) => element.scrollTop);
    const settle = () => scrollSettled(document);
    await settle();
    // Scrolling a little keeps the first change while part of it is still in view.
    await document.hover();
    await page.mouse.wheel(0, 10);
    await expect.poll(top).toBeGreaterThan(0);
    await settle();
    await expect(count).toHaveText("1 of 4");
    // Scrolling by wheel to the middle moves to the first change that is now in view, and the document stays where the wheel put it.
    await expect.poll(async () => { await page.mouse.wheel(0, 300); return count.textContent(); }).toBe("2 of 4");
    const resting = await settle();
    await expect(count).toHaveText("2 of 4");
    await expect(active).toContainText("Change 2 says");
    expect(await top()).toBe(resting);
    await page.getByTestId("markdown-next-change").click();
    await expect(count).toHaveText("3 of 4");
    await expect(active).toContainText("Change 3 says");
    await expect(active).toBeInViewport();
    await settle();
    await expect(count).toHaveText("3 of 4");
    // The scrollbar and the keyboard work the same way, and scrolling back up picks the last change in view.
    await document.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await expect(count).toHaveText("4 of 4");
    await expect(page.getByTestId("markdown-change-status")).toHaveText("Changed");
    await document.evaluate((element) => { element.scrollTop = 0; });
    await expect(count).toHaveText("1 of 4");
    await document.focus();
    await page.keyboard.press("End");
    await expect(count).toHaveText("4 of 4");
    await page.keyboard.press("Home");
    await expect(count).toHaveText("1 of 4");
    await expect(active).toContainText("Change 1 says");
    await expect(document.locator('[aria-current="location"]')).toHaveCount(1);
  });

  test("keeps a change taller than the view, a changed item with changed children and changed table cells as single stops", async ({ signedIn: page }) => {
    const build = (word: string) => [
      `First change ${word}.`, "",
      "```text", ...Array.from({ length: 70 }, (_, i) => `tall block line ${i + 1} ${i === 3 || i === 66 ? word : "same"}`), "```", "",
      "- Parent item " + word, `  - child one ${word}`, `  - child two ${word}`, "",
      "| Name | State |", "| --- | --- |", `| alpha ${word} | beta ${word} |`, "| fixed | fixed |", "",
      `Last change ${word}.`, "",
    ].join("\n");
    const repo = sandbox.create("markdown-tall-and-nested");
    repo.write("tall.md", build("old"));
    commitAll(repo, "Start tall fixtures");
    repo.write("tall.md", build("new"));
    commitAll(repo, "Update tall fixtures");
    await open(page, repo);
    await selectChange(page, "Update tall fixtures");
    await entry(page, "tall.md").click();
    const document = page.getByTestId("markdown-document");
    const count = page.getByTestId("markdown-change-count");
    const next = page.getByTestId("markdown-next-change");
    const previous = page.getByTestId("markdown-previous-change");
    const total = Number((await count.textContent())!.split(" of ")[1]);
    expect(total).toBeGreaterThanOrEqual(5);
    const settle = () => scrollSettled(document);
    // Every stop is visited once, forward and back, and its outlined passage stays in view and selected once scrolling settles.
    for (let n = 1; n <= total; n++) {
      if (n > 1) await next.click();
      await expect(count).toHaveText(`${n} of ${total}`);
      await expect(document.locator('[aria-current="location"]').first()).toBeInViewport();
      await settle();
      await expect(count).toHaveText(`${n} of ${total}`);
      await expect(document.locator('[aria-current="location"]')).not.toHaveCount(0);
    }
    for (let n = total - 1; n >= 1; n--) { await previous.click(); await expect(count).toHaveText(`${n} of ${total}`); await settle(); await expect(count).toHaveText(`${n} of ${total}`); }
    // Inside the tall block, scrolling by a few lines keeps it current for as long as any part of it is in view.
    await next.click();
    await expect(count).toHaveText(`2 of ${total}`);
    await expect(document.locator(".markdown-code.markdown-active, .markdown-active .markdown-code").first()).toBeVisible();
    await settle();
    await document.hover();
    for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 120); await settle(); await expect(count).toHaveText(`2 of ${total}`); }
  });
  /** What a reader selecting and copying the whole rendered document gets. */
  async function copiedText(page: Page): Promise<string> {
    return page.getByTestId("markdown-document").evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
      return selection.toString();
    });
  }
  async function shot(page: Page, name: string) {
    const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    if (dir) { mkdirSync(dir, { recursive: true }); await page.evaluate(() => window.getSelection()?.removeAllRanges()); await page.screenshot({ path: join(dir, `${name}.png`) }); }
  }
  /**
   * The generated note: two labeled parts of real lines that start at one left edge, inside the pane and inside the outline of its
   * change, never wrapped (a wide one scrolls inside itself and takes the keyboard focus), and not copied.
   */
  async function expectNoteFits(page: Page) {
    const document = page.getByTestId("markdown-document");
    // After a resize or a file switch WebKit lays the page out over several frames: measure once the notes' sizes have stopped changing.
    await document.evaluate((article) => new Promise<void>((done) => {
      let last = "", steady = 0;
      const tick = () => {
        const key = JSON.stringify([...article.querySelectorAll<HTMLElement>('[data-testid="markdown-source-note"]')].map((note) => { const box = note.getBoundingClientRect(); return [box.width, box.height]; }));
        steady = key === last ? steady + 1 : 0;
        last = key;
        if (steady >= 5) done(); else requestAnimationFrame(tick);
      };
      tick();
    }));
    for (const note of await document.getByTestId("markdown-source-note").all()) {
      const fit = await note.evaluate((element) => {
        const pane = element.closest<HTMLElement>('[data-testid="markdown-document"]')!, box = element.getBoundingClientRect(), paneBox = pane.getBoundingClientRect();
        const style = getComputedStyle(element);
        const lefts = [...element.querySelectorAll<HTMLElement>(".markdown-note-label, .markdown-note-lines")].map((part) => Math.round(part.getBoundingClientRect().left));
        const lines = [...element.querySelectorAll<HTMLElement>(".markdown-note-lines")].map((part) => getComputedStyle(part).whiteSpace);
        const passage = element.closest<HTMLElement>("[data-change-id]");
        const outer = passage?.getBoundingClientRect();
        const before = element.previousElementSibling?.getBoundingClientRect();
        return {
          inside: box.left >= paneBox.left && box.right <= paneBox.right + 1, userSelect: style.getPropertyValue("-webkit-user-select"), lines, tabindex: element.getAttribute("tabindex"),
          sameEdge: new Set(lefts).size === 1, outerBox: outer ? [outer.top, outer.bottom, outer.left, outer.right] : null, noteBox: [box.top, box.bottom, box.left, box.right], inOutline: !outer || box.top >= outer.top - 1 && box.bottom <= outer.bottom + 1 && box.left >= outer.left - 1 && box.right <= outer.right + 1,
          gap: before ? box.top - before.bottom : 99, scrolls: element.scrollWidth > element.clientWidth,
        };
      });
      expect(fit.inside).toBe(true);
      expect(fit.userSelect).toBe("none");
      expect(fit.lines.every((value) => value === "pre")).toBe(true);
      expect(fit.tabindex).toBe("0");
      expect(fit.sameEdge).toBe(true);
      expect(fit.inOutline, JSON.stringify(fit)).toBe(true);
      expect(fit.gap).toBeGreaterThanOrEqual(2);
      if (fit.scrolls) { await note.focus(); await expect(note).toBeFocused(); }
    }
    expect(await document.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  }
  const numbers = (page: Page) => page.getByTestId("markdown-document").locator(".markdown-item-number").allTextContents();

  test("keeps a renumbered list to its real changes, and marks and explains a list whose numbers are the only change", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-renumbered");
    repo.write("insert.md", ["# Steps", "", "1. first thing", "2. second thing", "3. third thing", "", "Closing words.", ""].join("\n"));
    repo.write("numbers.md", ["# Order", "", "1. alpha", "1. beta", "1. gamma", ""].join("\n"));
    repo.write("digits.md", ["# Digits", "", "9. nine", "   continued here", "", "10. ten", "", "- bullet stays", ""].join("\n"));
    repo.write("remove.md", ["# Remove", "", "1. keep one", "2. drop two", "3. keep three", ""].join("\n"));
    commitAll(repo, "Start numbered lists");
    repo.write("insert.md", ["# Steps", "", "1. zeroth thing", "2. first thing", "3. second thing", "4. third thing", "", "Closing words.", ""].join("\n"));
    repo.write("numbers.md", ["# Order", "", "1. alpha", "2. beta", "3. gamma", ""].join("\n"));
    repo.write("digits.md", ["# Digits", "", "10. nine", "    continued here", "", "11. ten", "", "- bullet stays", ""].join("\n"));
    repo.write("remove.md", ["# Remove", "", "1. keep one", "2. keep three", ""].join("\n"));
    commitAll(repo, "Renumber lists");
    await open(page, repo);
    await selectChange(page, "Renumber lists");
    const document = page.getByTestId("markdown-document");
    const count = page.getByTestId("markdown-change-count");
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await entry(page, "insert.md").click();
      // Only the inserted item is a change; the three items after it show their new numbers, unmarked and without a note.
      await expect(count).toHaveText("1 of 1");
      await expect(document.locator("li.markdown-added")).toHaveCount(1);
      await expect(document.locator("li.markdown-changed")).toHaveCount(0);
      await expect(document.getByTestId("markdown-source-note")).toHaveCount(0);
      await expect(document.locator(".markdown-source-excerpt")).toHaveCount(0);
      await expect.poll(() => numbers(page)).toEqual(["1.", "2.", "3.", "4."]);
      await shot(page, `renumbered-insert-${theme}`);

      await entry(page, "remove.md").click();
      // A removed item shows the number it had and takes none of the new list's, so the item after it shows its new number.
      await expect(count).toHaveText("1 of 1");
      await expect(document.locator("li.markdown-removed")).toHaveCount(1);
      await expect.poll(() => numbers(page)).toEqual(["1.", "2.", "2."]);
      await shot(page, `renumbered-remove-${theme}`);

      await entry(page, "numbers.md").click();
      // The numbers are the only difference: one stop for the list, one note with the old and new lines, nothing marked inside.
      await expect(count).toHaveText("1 of 1");
      const note = document.getByTestId("markdown-source-note");
      await expect(note).toHaveCount(1);
      await expect(note.locator(".markdown-note-label")).toHaveText(["Old source", "New source"]);
      await expect(note.locator(".markdown-note-lines").nth(0)).toHaveText("1. alpha\n1. beta\n1. gamma");
      await expect(note.locator(".markdown-note-lines").nth(1)).toHaveText("1. alpha\n2. beta\n3. gamma");
      await expect(document.locator(".markdown-inline-added, .markdown-inline-removed, .markdown-inline-changed")).toHaveCount(0);
      await expect(document.locator("[data-change-id]")).toHaveCount(1);
      await expect.poll(() => numbers(page)).toEqual(["1.", "2.", "3."]);
      const copied = await copiedText(page);
      expect(copied).toContain("alpha");
      expect(copied).not.toMatch(/Old source|New source|\d\.\s/);
      expect(copied).not.toMatch(/\b(?:Added|Changed|Removed)\b/);
      await expectNoteFits(page);
      await shot(page, `renumbered-only-${theme}`);

      await entry(page, "digits.md").click();
      // A number that gains a digit moves its continuation line, which is still only a number change.
      await expect(count).toHaveText("1 of 1");
      await expect(document.getByTestId("markdown-source-note")).toHaveCount(1);
      await expect(document.locator("li.markdown-changed, li.markdown-added, li.markdown-removed")).toHaveCount(0);
      await expect.poll(() => numbers(page)).toEqual(["10.", "11."]);
    }
    await entry(page, "numbers.md").click();
    await page.setViewportSize({ width: 560, height: 800 });
    await expectNoteFits(page);
    await shot(page, "renumbered-only-narrow");
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test("keeps a numbered list with blank lines between its items to the inserted item", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-spaced-list");
    const steps = ["Install the tools", "Read the guide", "Configure the server", "Run the tests", "Check the logs"];
    const spaced = (items: string[]) => ["# Setup", "", ...items.flatMap((item, index) => [`${index + 1}. ${item}`, ""])].join("\n");
    repo.write("steps.md", spaced(steps));
    commitAll(repo, "Start spaced list");
    repo.write("steps.md", spaced(["Brand new step", ...steps]));
    commitAll(repo, "Insert a step");
    await open(page, repo);
    await selectChange(page, "Insert a step");
    const document = page.getByTestId("markdown-document");
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await entry(page, "steps.md").click();
      // One stop for the inserted item; the five items after it only take the next number and carry no mark.
      await expect(page.getByTestId("markdown-change-count")).toHaveText("1 of 1");
      await expect(document.locator("li.markdown-added")).toHaveCount(1);
      await expect(document.locator("li.markdown-added")).toContainText("Brand new step");
      await expect(document.locator("li.markdown-changed, li.markdown-removed")).toHaveCount(0);
      await expect(document.getByTestId("markdown-source-note")).toHaveCount(0);
      await expect.poll(() => numbers(page)).toEqual(["1.", "2.", "3.", "4.", "5.", "6."]);
      await shot(page, `spaced-renumbered-${theme}`);
    }
  });

  test("counts a numbered list from the first number of its source, on each side", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-list-start");
    repo.write("steps.md", ["# Steps", "", "1. Prepare", "", "```sh", "make", "```", "", "2. Build", "", "```sh", "make all", "```", "", "3. Ship", ""].join("\n"));
    repo.write("start.md", ["# Start", "", "1. one", "2. two", "", "Paragraph.", "", "5. five", "6. six", "7. seven", ""].join("\n"));
    repo.write("gone.md", ["# Gone", "", "1. first", "2. second", "3. third", "", "Middle.", "", "- keep", ""].join("\n"));
    repo.write("nest.md", ["# Nest", "", "7. seven", "", "   3. inner three", "   4. inner four", "8. eight", ""].join("\n"));
    commitAll(repo, "Start list counting");
    repo.write("steps.md", ["# Steps", "", "1. Prepare", "", "```sh", "make", "```", "", "2. Build", "", "```sh", "make all", "```", "", "3. Ship now", ""].join("\n"));
    repo.write("start.md", ["# Start", "", "1. one", "2. two", "", "Paragraph.", "", "20. five", "21. six", "22. seven", ""].join("\n"));
    repo.write("gone.md", ["# Gone", "", "2. second", "3. third", "", "Middle.", "", "0. zero", "1. added", "", "- keep", ""].join("\n"));
    repo.write("nest.md", ["# Nest", "", "7. seven", "", "   3. inner three", "   4. inner four changed", "8. eight", ""].join("\n"));
    commitAll(repo, "Count lists");
    await open(page, repo);
    await selectChange(page, "Count lists");
    const document = page.getByTestId("markdown-document");
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await entry(page, "steps.md").click();
      // Steps interrupted by code blocks continue: each list counts from its own first number.
      await expect.poll(() => numbers(page)).toEqual(["1.", "2.", "3."]);
      await shot(page, `list-steps-${theme}`);
      await entry(page, "start.md").click();
      await expect.poll(() => numbers(page)).toEqual(["1.", "2.", "20.", "21.", "22."]);
      await entry(page, "gone.md").click();
      // The first item is gone, the list starts at its new first number, and the new list starts at 0.
      await expect.poll(() => numbers(page)).toEqual(["1.", "2.", "3.", "0.", "1."]);
      await entry(page, "nest.md").click();
      await expect.poll(() => numbers(page)).toEqual(["7.", "3.", "4.", "8."]);
    }
    // The drawn number is real text that a screen reader reads once: the list itself shows no native marker.
    await expect(document.locator(".markdown-item-number[aria-hidden]")).toHaveCount(0);
    expect(await document.locator("ol").first().evaluate((list) => getComputedStyle(list).listStyleType)).toBe("none");
    // A large number keeps clear of the text: the marker fits inside its column.
    await entry(page, "start.md").click();
    await expect.poll(() => numbers(page)).toEqual(["1.", "2.", "20.", "21.", "22."]);
    const clear = await document.locator("li.markdown-passage").evaluateAll((items) => items.map((item) => {
      const marker = item.querySelector<HTMLElement>(":scope > .markdown-item-number")!.getBoundingClientRect();
      return marker.right <= item.getBoundingClientRect().left + parseFloat(getComputedStyle(item).paddingLeft);
    }));
    expect(clear.every(Boolean)).toBe(true);
  });

  test("keeps every change that a list number does not explain, and explains it", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-no-hidden-change");
    const code = (last: string) => ["1. step", "", "\t```py", "\tif x:", "\t\ta()", last, "\t```", ""].join("\n");
    const rows = (bold: boolean, pad: number) => Array.from({ length: 14 }, (_, index) => `| ${(bold && index === 11 ? "**cell 11**" : `cell ${index}`).padEnd(pad)} | value ${index} |`).join("\n");
    repo.write("tabs.md", code("\tb()"));
    repo.write("nested.md", "- a\n\t- b\n");
    repo.write("box.md", "- [ ]\n  - sub\n");
    repo.write("delim.md", "1. a\n2. b\n");
    repo.write("table.md", `| Name | Val |\n| - | - |\n${rows(false, 0)}\n`);
    repo.write("link.md", "See [the guide](https://example.com/one) now.\n");
    repo.write("ending.md", "| a | b |\n| - | - |\n| 1 | 2 |");
    commitAll(repo, "Start hidden changes");
    repo.write("tabs.md", code("\t\tb()"));
    repo.write("nested.md", "- a\n  - b\n");
    repo.write("box.md", "- [x]\n  - sub\n");
    repo.write("delim.md", "1) a\n2) b\n");
    repo.write("table.md", `| Name     | Val |\n| -------- | - |\n${rows(true, 8)}\n`);
    repo.write("link.md", "See [the guide](https://example.com/two) now.\n");
    repo.write("ending.md", "| a   | b   |\n| --- | --- |\n| 1   | 2   |\n");
    commitAll(repo, "Change what numbers do not explain");
    await open(page, repo);
    await selectChange(page, "Change what numbers do not explain");
    const document = page.getByTestId("markdown-document");
    const count = page.getByTestId("markdown-change-count");
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      await entry(page, "tabs.md").click();
      // Code indented with tabs inside an item: the moved line is a change with both versions of the code.
      await expect(count).toHaveText("1 of 1");
      await expect(document.locator(".markdown-code.markdown-changed")).toHaveCount(1);
      await expect(document.locator(".markdown-code-version")).toHaveCount(2);
      await shot(page, `hidden-tabs-${theme}`);

      await entry(page, "nested.md").click();
      await expect(count).toHaveText(/^1 of \d+$/);
      await expect(document.getByTestId("markdown-source-note").or(document.locator(".markdown-source-excerpt, .markdown-inline-added"))).not.toHaveCount(0);

      await entry(page, "box.md").click();
      await expect(count).toHaveText(/^1 of \d+$/);

      await entry(page, "delim.md").click();
      await expect(count).toHaveText("1 of 2");
      await expect(document.locator("[data-change-id]").first()).toBeVisible();
      // The excerpt has a gap before it, outside its own highlight, and the gap is not part of the copied text.
      const gap = await document.locator("li.markdown-passage").first().evaluate((item) => {
        const excerpt = item.querySelector<HTMLElement>(".markdown-source-excerpt")!;
        const walker = item.ownerDocument.createTreeWalker(item, NodeFilter.SHOW_TEXT);
        let right = 0;
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (excerpt.contains(node) || !node.textContent?.trim() || node.parentElement?.closest(".markdown-item-number, app-markdown-change-label")) continue;
          const range = item.ownerDocument.createRange();
          range.selectNodeContents(node);
          right = Math.max(right, ...[...range.getClientRects()].map((rect) => rect.right));
        }
        return { gap: excerpt.getBoundingClientRect().left - right, copied: item.textContent ?? "" };
      });
      expect(gap.gap).toBeGreaterThanOrEqual(2);
      expect(gap.copied).toContain('a');
      expect(gap.copied).not.toMatch(/a\s{2,}old source/);
      await shot(page, `hidden-delimiter-${theme}`);

      await entry(page, "table.md").click();
      // A bold-only cell far down a re-aligned table: its row is a stop of its own and the note starts at it.
      await expect(count).toHaveText("1 of 1");
      await expect(document.locator("tr.markdown-changed")).toHaveCount(1);
      await expect(document.locator("tr.markdown-active, tr.markdown-changed").first()).toContainText("cell 11");
      const note = document.getByTestId("markdown-source-note");
      await expect(note).toHaveCount(1);
      await expect(note.locator(".markdown-note-lines").nth(1)).toContainText("**cell 11**");
      await expectNoteFits(page);
      await shot(page, `hidden-table-${theme}`);

      await entry(page, "link.md").click();
      await expect(count).toHaveText("1 of 1");
      await expect(document.locator(".markdown-destination")).toContainText("example.com");
      await shot(page, `hidden-link-${theme}`);

      await entry(page, "ending.md").click();
      // The final newline added after a re-aligned table is drawn as its own passage.
      await expect(count).toHaveText(/^1 of \d+$/);
      await expect(document.getByText(/new ending: final newline/)).toBeVisible();
    }
  });

  test("marks and explains passages that look the same when rendered, with the spacing visible in a note that is never copied", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-spacing-only");
    const rows = (count: number, pad: (index: number) => string) => Array.from({ length: count }, (_, index) => `| row ${index}${pad(index)} | value ${index}${pad(index)} |`);
    repo.write("table.md", ["# Table", "", "| Item | State |", "| - | - |", "| engine | ready |", "| bridge | old |", "", "After the table.", ""].join("\n"));
    repo.write("quote.md", ["# Quote", "", "> first words", ">", "> second words", "", "After the quote.", ""].join("\n"));
    repo.write("loose.md", ["# Loose", "", "- one", "", "- two", "", "- three", "", "After the list.", ""].join("\n"));
    repo.write("long.md", ["# Long", "", "| Name | Value |", "| - | - |", ...rows(40, () => ""), "", "After the long table.", ""].join("\n"));
    repo.write("edit.md", ["# Edit", "", "| Item | State |", "| - | - |", "| engine | ready |", "| bridge | old |", "| gate | open |", "", "After the edit.", ""].join("\n"));
    commitAll(repo, "Start spacing documents");
    repo.write("table.md", ["# Table", "", "| Item   | State |", "| ------ | ----- |", "| engine | ready |", "| bridge | old   |", "", "After the table.", ""].join("\n"));
    repo.write("quote.md", ["# Quote", "", "> first words", ">", ">", "> second words", "", "After the quote.", ""].join("\n"));
    repo.write("loose.md", ["# Loose", "", "- one", "- two", "- three", "", "After the list.", ""].join("\n"));
    repo.write("long.md", ["# Long", "", "| Name | Value |", "| - | - |", ...rows(40, (index) => index >= 33 ? "   " : ""), "", "After the long table.", ""].join("\n"));
    repo.write("edit.md", ["# Edit", "", "| Item   | State |", "| ------ | ----- |", "| engine | ready |", "| bridge | new   |", "| gate   | open  |", "", "After the edit.", ""].join("\n"));
    commitAll(repo, "Respace documents");
    await open(page, repo);
    await selectChange(page, "Respace documents");
    const document = page.getByTestId("markdown-document");
    const count = page.getByTestId("markdown-change-count");
    const expectations: [string, string, string, string][] = [
      ["table.md", ".markdown-table-wrap.markdown-changed", "| Item | State |\n| - | - |", "| Item   | State |\n| ------ | ----- |"],
      ["quote.md", "blockquote.markdown-changed", ">\n> second words", ">\n>\n> second words"],
      ["loose.md", ".markdown-note-frame ul.markdown-changed", "- one\n(blank)\n- two", "- one\n- two\n- three"],
    ];
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      for (const [file, marked, oldStart, newStart] of expectations) {
        await entry(page, file).click();
        await expect(page.getByTestId("diff-path")).toHaveText(file);
        await expect(count).toHaveText("1 of 1");
        await expect(document.locator(marked)).toHaveCount(1);
        const note = document.getByTestId("markdown-source-note");
        await expect(note).toHaveCount(1);
        await expect(note.locator(".markdown-note-label")).toHaveText(["Old source", "New source"]);
        expect(await note.locator(".markdown-note-lines").nth(0).textContent()).toContain(oldStart);
        expect(await note.locator(".markdown-note-lines").nth(1).textContent()).toContain(newStart);
        // Nothing inside is marked, the note is not a second stop, and the generated text is not copied.
        await expect(document.locator("[data-change-id]")).toHaveCount(1);
        await expect(document.locator(".markdown-inline-added, .markdown-inline-removed, .markdown-inline-changed")).toHaveCount(0);
        const copied = await copiedText(page);
        expect(copied).not.toMatch(/Old source|New source|\(blank\)/);
        expect(copied).toContain("After the");
        await expectNoteFits(page);
        await shot(page, `spacing-${file.replace(".md", "")}-${theme}`);
      }
      // A table with one real edit: its row is the only mark and stop, one note covers the re-aligned lines, and the table has one outline.
      await entry(page, "edit.md").click();
      await expect(count).toHaveText("1 of 1");
      await expect(document.locator("tr.markdown-active")).toHaveCount(1);
      await expect(document.locator(".markdown-inline-removed")).toHaveText("old");
      await expect(document.getByTestId("markdown-source-note")).toHaveCount(1);
      await expectNoteFits(page);
      await shot(page, `spacing-edit-${theme}`);
      // A long table whose only difference is far down: the note starts there and says how much it leaves out.
      await entry(page, "long.md").click();
      await expect(count).toHaveText("1 of 1");
      const long = document.getByTestId("markdown-source-note");
      await expect(long.locator(".markdown-note-gap").first()).toContainText("earlier lines not shown");
      await expect(long.locator(".markdown-note-lines").nth(1)).toContainText("| row 33");
      expect(await long.locator(".markdown-note-lines").nth(0).textContent()).not.toBe(await long.locator(".markdown-note-lines").nth(1).textContent());
      // A table stop has one outline: the whole table, not each of its cells.
      const cellOutlines = await document.locator("td, th").evaluateAll((cells) => cells.filter((cell) => getComputedStyle(cell).outlineStyle !== "none").length);
      expect(cellOutlines).toBe(0);
      await expectNoteFits(page);
      await long.scrollIntoViewIfNeeded();
      await shot(page, `spacing-long-${theme}`);
    }
    for (const file of ["table.md", "edit.md", "quote.md"]) {
      await entry(page, file).click();
      // The previous file's note stays in the page until the opened file has rendered, so wait for the new file before measuring.
      await expect(page.getByTestId("diff-path")).toHaveText(file);
      await expect(document.getByTestId("markdown-source-note")).toHaveCount(1);
      await page.setViewportSize({ width: 560, height: 800 });
      await expectNoteFits(page);
      await shot(page, `spacing-${file.replace(".md", "")}-narrow`);
      await page.setViewportSize({ width: 1440, height: 900 });
    }
  });

  test("counts and explains a trimmed separator and a whitespace-only code change, and draws code appended to a file without a final newline", async ({ signedIn: page }) => {
    const repo = sandbox.create("markdown-invisible-whitespace");
    repo.write("list.md", "# List\n\n- one\n  \n- two\n");
    repo.write("quote.md", "# Quote\n\n> one\n> \n> two\n");
    repo.write("code.md", "# Code\n\n```\nrun\n  \nstop\n```\n");
    repo.write("append.md", "# Doc\n\nSome text");
    commitAll(repo, "Start invisible documents");
    repo.write("list.md", "# List\n\n- one\n\n- two\n");
    repo.write("quote.md", "# Quote\n\n> one\n>\n> two\n");
    repo.write("code.md", "# Code\n\n```\nrun\n\nstop\n```\n");
    repo.write("append.md", "# Doc\n\nSome text\n\n```\nnpm i\n```\n");
    commitAll(repo, "Trim documents");
    await open(page, repo);
    await selectChange(page, "Trim documents");
    const document = page.getByTestId("markdown-document");
    const count = page.getByTestId("markdown-change-count");
    for (const theme of ["light", "dark"] as const) {
      await page.getByRole("button", { name: theme === "light" ? "Light" : "Dark" }).click();
      for (const [file, oldPart] of [["list.md", "(blank, 2 spaces)"], ["quote.md", "> "], ["code.md", "(blank, 2 spaces)"]]) {
        await entry(page, file).click();
        await expect(page.getByTestId("diff-path")).toHaveText(file);
        await expect(count).toHaveText("1 of 1");
        const note = document.getByTestId("markdown-source-note");
        await expect(note).toHaveCount(1);
        await expect(note.locator(".markdown-note-lines").nth(0)).toContainText(oldPart);
        await expectNoteFits(page);
        if (file === "code.md") {
          // Both versions of the code start at one x position: no word-separator margin.
          const lefts = await document.locator(".markdown-code-version code").evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().left)));
          expect(lefts).toHaveLength(2);
          expect(lefts[0]).toBe(lefts[1]);
        }
        await shot(page, `invisible-${file.replace(".md", "")}-${theme}`);
      }
      await entry(page, "append.md").click();
      await expect(document.locator(".markdown-code")).toContainText("npm i");
      await expect(document).toContainText("no final newline");
      // The paragraph that lost its final newline carries the ending note; the appended code is a plain added block; two stops.
      await expect(count).toHaveText("1 of 2");
      await expect(document.locator("[data-change-id]")).toHaveCount(2);
      await expect(document.locator("[data-change-id]").first().locator(".markdown-source-excerpt")).toContainText("no final newline");
      await expect(document.locator(".markdown-code.markdown-added")).toHaveCount(1);
      await shot(page, `invisible-append-${theme}`);
    }
  });
});
