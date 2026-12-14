import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";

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

    await page.getByTestId("markdown-source").click();
    await expect(page.getByTestId("diff-viewport")).toBeVisible();
    await expect(page.getByTestId("diff-line").filter({ hasText: "# Release notes" })).toBeVisible();
    await page.getByTestId("layout-side-by-side").click();
    await page.getByTestId("ignore-whitespace").check();
    await page.getByTestId("close-diff").click();
    await page.reload();
    await selectChange(page);
    await entry(page, "README.md").click();
    await expect(page.getByTestId("markdown-source")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", "sideBySide");
    await expect(page.getByTestId("ignore-whitespace")).toBeChecked();
    await page.getByTestId("markdown-rendered").click();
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
      const wholeBlockStyles = wholeBlocks.map((element) => {
        const computed = getComputedStyle(element);
        return { background: computed.backgroundColor, railWidth: parseFloat(computed.borderInlineStartWidth) };
      });
      const inlineMarks = [...article.querySelectorAll<HTMLElement>(".markdown-passage.markdown-added .markdown-inline-added")].map((element) => {
        const computed = getComputedStyle(element);
        return { background: computed.backgroundColor, decoration: computed.textDecorationLine, shadow: computed.boxShadow };
      });
      const codeBackground = code ? getComputedStyle(code).backgroundColor : null;
      const label = article.querySelector<HTMLElement>(".markdown-passage.markdown-added > .markdown-change-label");
      const labelColor = label ? getComputedStyle(label).color : null;
      const statusToken = getComputedStyle(article).getPropertyValue("--success").trim();
      const colorProbe = article.ownerDocument.createElement("span");
      colorProbe.style.color = statusToken;
      article.append(colorProbe);
      const expectedStatusColor = getComputedStyle(colorProbe).color;
      colorProbe.remove();
      return {
        contentWidth: article.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        heading: passage("h1"),
        paragraph: paragraphRect ? { left: paragraphRect.left, right: paragraphRect.right } : null,
        code: passage(".markdown-code"),
        overflowsLocally: code !== null && code.scrollWidth > code.clientWidth,
        wholeBlockStyles,
        inlineMarks,
        codeBackground,
        labelUsesStatusColor: labelColor === expectedStatusColor,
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
      expect(edges.wholeBlockStyles.every((style) => style.background === "rgba(0, 0, 0, 0)" && style.railWidth === 0)).toBe(true);
      expect(edges.inlineMarks.every((mark) => mark.background === "rgba(0, 0, 0, 0)" && mark.decoration === "none" && mark.shadow === "none")).toBe(true);
      expect(edges.codeBackground).not.toBe("rgba(0, 0, 0, 0)");
      expect(edges.labelUsesStatusColor).toBe(true);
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
    await graph(page).locator("app-graph-row.wip").click();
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
    await page.getByTestId("close-diff").press("Escape");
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
    await entry(page, "README.md").click();
    await expect(page.getByTestId("diff-loading")).toBeVisible();
    await page.getByTestId("next-file").click();
    await expect(page.getByTestId("diff-path")).toHaveText("middle.ts");
    await expect(page.getByTestId("diff-line").filter({ hasText: "export const value = 2" })).toBeVisible();
    await page.waitForTimeout(1_100);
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
    await expect(page.getByTestId("markdown-document")).toContainText("After guide.");
    await page.waitForTimeout(1_100);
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
});
