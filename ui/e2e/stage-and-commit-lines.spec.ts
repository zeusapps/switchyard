import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox } from "./repository";
import { codeLine, commitAll, entry, gutterOf, openWorkingTree } from "./writing";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const numbered = (count: number, change: (index: number) => string | null = () => null) =>
  Array.from({ length: count }, (_, index) => change(index) ?? `line ${index}`).join("\n") + "\n";

async function openDiff(page: import("@playwright/test").Page, group: "unstaged" | "staged", name: string) {
  await entry(page, group, name).click();
  await expect(page.getByTestId("diff-view")).toBeVisible();
  await expect(page.getByTestId("choice-bar")).toBeVisible();
}

test.describe("staging hunks", () => {
  test("stages the second of two hunks and leaves the first unstaged", async ({ signedIn: page }) => {
    const repo = sandbox.create("hunk-two");
    repo.write("f.txt", numbered(14));
    commitAll(repo, "Start");
    repo.write("f.txt", numbered(14, (index) => (index === 1 || index === 12 ? `changed ${index}` : null)));
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");
    await expect(page.getByTestId("diff-hunk")).toHaveCount(2);

    await page.getByTestId("diff-hunk").nth(1).getByTestId("hunk-stage").click();

    await expect(page.getByTestId("diff-hunk")).toHaveCount(1);
    await expect(codeLine(page, "changed 1")).toBeVisible();
    const staged = repo.git("diff", "--cached", "-U0");
    expect(staged).toContain("+changed 12");
    expect(staged).not.toContain("changed 1\n");
    await entry(page, "staged", "f.txt").click();
    await expect(codeLine(page, "changed 12")).toBeVisible();
    await expect(codeLine(page, "changed 1")).toHaveCount(0);
  });

  test("keeps the line endings of a file with CRLF when a hunk is staged", async ({ signedIn: page }) => {
    const repo = sandbox.create("hunk-crlf");
    writeFileSync(join(repo.path, "f.txt"), numbered(14).replaceAll("\n", "\r\n"));
    commitAll(repo, "Start");
    writeFileSync(join(repo.path, "f.txt"), numbered(14, (index) => (index === 1 || index === 12 ? `changed ${index}` : null)).replaceAll("\n", "\r\n"));
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");

    await page.getByTestId("diff-hunk").nth(0).getByTestId("hunk-stage").click();

    await expect(page.getByTestId("diff-hunk")).toHaveCount(1);
    const expected = numbered(14, (index) => (index === 1 ? "changed 1" : null)).replaceAll("\n", "\r\n");
    expect(repo.git("show", ":f.txt")).toBe(expected);
  });

  test("works in the side-by-side layout too", async ({ signedIn: page }) => {
    const repo = sandbox.create("hunk-side");
    repo.write("f.txt", numbered(14));
    commitAll(repo, "Start");
    repo.write("f.txt", numbered(14, (index) => (index === 1 || index === 12 ? `changed ${index}` : null)));
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");
    await page.getByTestId("layout-side-by-side").click();
    await expect(page.getByTestId("diff-hunk")).toHaveCount(2);

    await page.getByTestId("diff-side-new").filter({ hasText: "changed 12" }).getByTestId("line-gutter").click();
    await expect(page.getByTestId("choice-count")).toHaveText("1 line chosen");
    await page.getByTestId("choice-stage").click();

    await expect(page.getByTestId("choice-count")).toHaveCount(0);
    expect(repo.git("diff", "--cached", "-U0")).toContain("+changed 12");
  });
});

test.describe("choosing lines", () => {
  test("stages the first removed and the first added line of a replacement and nothing else of the hunk", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-replace");
    repo.write("f.txt", "top\nr1\nr2\nr3\nbottom\n");
    commitAll(repo, "Start");
    repo.write("f.txt", "top\nR1\nR2\nR3\nbottom\n");
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");

    await gutterOf(page, "r1").click();
    await gutterOf(page, "R1").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("choice-count")).toHaveText("2 lines chosen");
    await page.getByTestId("choice-stage").click();

    await expect(page.getByTestId("choice-count")).toHaveCount(0);
    expect(repo.git("show", ":f.txt")).toBe("top\nR1\nr2\nr3\nbottom\n");
    await expect(codeLine(page, "r2")).toBeVisible();
    await expect(codeLine(page, "R3")).toBeVisible();
    // R1 is staged, so it is unchanged context now: the replacement that is left is the other two pairs.
    await expect(page.locator('.unified-line[data-kind="added"]')).toHaveCount(2);
  });

  test("extends the choice with Shift and stages the range", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-shift");
    repo.write("f.txt", "top\nbottom\n");
    commitAll(repo, "Start");
    repo.write("f.txt", "top\na\nb\nc\nd\nbottom\n");
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");

    await gutterOf(page, "a").click();
    await gutterOf(page, "c").click({ modifiers: ["Shift"] });
    await expect(page.getByTestId("choice-count")).toHaveText("3 lines chosen");
    await page.getByTestId("choice-stage").click();

    await expect(page.getByTestId("choice-count")).toHaveCount(0);
    expect(repo.git("show", ":f.txt")).toBe("top\na\nb\nc\nbottom\n");
  });

  test("chooses with the keyboard: arrows move between changed lines and Shift with an arrow chooses", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-keys");
    repo.write("f.txt", "top\nbottom\n");
    commitAll(repo, "Start");
    repo.write("f.txt", "top\na\nb\nc\nbottom\n");
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");
    await page.getByTestId("diff-viewport").focus();

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(page.getByTestId("choice-count")).toHaveText("2 lines chosen");
    await page.getByTestId("choice-stage").click();

    await expect(page.getByTestId("choice-count")).toHaveCount(0);
    expect(repo.git("show", ":f.txt")).toBe("top\nb\nc\nbottom\n");
  });

  test("unstages one added line of a staged diff and keeps the working tree file", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-unstage");
    repo.write("f.txt", "top\nbottom\n");
    commitAll(repo, "Start");
    repo.write("f.txt", "top\na\nb\nbottom\n");
    repo.git("add", "f.txt");
    await openWorkingTree(page, repo);
    await openDiff(page, "staged", "f.txt");

    await gutterOf(page, "b").click();
    await expect(page.getByTestId("choice-unstage")).toBeVisible();
    await expect(page.getByTestId("choice-stage")).toHaveCount(0);
    await page.getByTestId("choice-unstage").click();

    await expect(codeLine(page, "b")).toHaveCount(0);
    expect(repo.git("show", ":f.txt")).toBe("top\na\nbottom\n");
    expect(readFileSync(join(repo.path, "f.txt"), "utf8")).toBe("top\na\nb\nbottom\n");
    await entry(page, "unstaged", "f.txt").click();
    await expect(codeLine(page, "b")).toBeVisible();
  });

  test("discards two chosen lines after the dialog says that two lines will be lost", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-discard");
    repo.write("f.txt", "top\nbottom\n");
    commitAll(repo, "Start");
    repo.write("f.txt", "top\na\nb\nc\nbottom\n");
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");

    await gutterOf(page, "a").click();
    await gutterOf(page, "c").click({ modifiers: ["ControlOrMeta"] });
    await page.getByTestId("choice-discard").click();
    await expect(page.getByTestId("confirmation")).toContainText("2 lines will be lost");
    await expect(page.getByTestId("confirmation-confirm")).not.toBeFocused();
    await page.getByTestId("confirmation-confirm").click();

    await expect(codeLine(page, "a")).toHaveCount(0);
    expect(readFileSync(join(repo.path, "f.txt"), "utf8")).toBe("top\nb\nbottom\n");
  });

  test("shows the refusal for a line before a missing final newline and changes nothing", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-newline");
    repo.write("f.txt", "a\nb");
    commitAll(repo, "Start");
    repo.write("f.txt", "a\nb\nc\n");
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");

    await gutterOf(page, "c").click();
    await page.getByTestId("choice-stage").click();

    await expect(page.getByTestId("lines-error")).toContainText("has no newline after it");
    expect(repo.git("diff", "--cached", "--name-only").trim()).toBe("");
    await page.getByTestId("lines-error-dismiss").click();
    await expect(page.getByTestId("lines-error")).toHaveCount(0);
  });

  test("keeps the user's place in a long file after a line is staged", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-place");
    repo.write("f.txt", numbered(300));
    commitAll(repo, "Start");
    repo.write("f.txt", numbered(300, (index) => (index === 10 || index === 150 || index === 290 ? `changed ${index}` : null)));
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");
    await page.getByTestId("whole-file").check();
    const viewport = page.getByTestId("diff-viewport");
    await expect(codeLine(page, "changed 10")).toBeVisible();
    // The switch puts the first change back at its place two frames after the whole file is drawn, which is no longer the top.
    await expect.poll(() => viewport.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await viewport.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
    await expect(codeLine(page, "line 299")).toBeInViewport();

    await gutterOf(page, "changed 290").click();
    await page.getByTestId("choice-stage").click();

    await expect(page.getByTestId("choice-count")).toHaveCount(0);
    await expect.poll(() => repo.git("diff", "--cached", "-U0")).toContain("+changed 290");
    // The diff was read again and is still at the end of the file, not back at the top.
    await expect(codeLine(page, "line 299")).toBeInViewport();
    await expect(codeLine(page, "changed 10")).not.toBeInViewport();
    await expect(codeLine(page, "changed 290")).toBeVisible();
  });
});

test.describe("when lines cannot be chosen", () => {
  test("says why while whitespace is ignored, with no hunk or line actions", async ({ signedIn: page }) => {
    const repo = sandbox.create("reason-whitespace");
    repo.write("f.txt", "a\nb\n");
    commitAll(repo, "Start");
    repo.write("f.txt", "a\nB\n");
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");
    await expect(page.getByTestId("hunk-stage")).toHaveCount(1);

    await page.getByTestId("ignore-whitespace").check();

    await expect(page.getByTestId("choice-unavailable")).toContainText("whitespace");
    await expect(page.getByTestId("hunk-stage")).toHaveCount(0);
    await expect(page.getByTestId("line-gutter")).toHaveCount(0);
  });

  test("says why for an untracked file, a binary file and a change of mode only", async ({ signedIn: page }) => {
    const repo = sandbox.create("reason-kinds");
    repo.write("script.sh", "echo\n");
    writeFileSync(join(repo.path, "image.bin"), Buffer.from([0, 1, 2, 3]));
    commitAll(repo, "Start");
    repo.git("update-index", "--chmod=+x", "script.sh");
    writeFileSync(join(repo.path, "image.bin"), Buffer.from([0, 1, 2, 3, 4, 5]));
    repo.write("fresh.txt", "new\n");
    chmodSync(join(repo.path, "script.sh"), 0o644);
    await openWorkingTree(page, repo);

    await entry(page, "unstaged", "fresh.txt").click();
    await expect(page.getByTestId("choice-unavailable")).toContainText("untracked");
    await entry(page, "unstaged", "image.bin").click();
    await expect(page.getByTestId("choice-unavailable")).toContainText("binary");
    await expect(page.getByTestId("line-gutter")).toHaveCount(0);
    await entry(page, "staged", "script.sh").click();
    await expect(page.getByTestId("choice-unavailable")).toContainText("mode");
  });

  test("says why for a renamed file and in the rendered Markdown view", async ({ signedIn: page }) => {
    const repo = sandbox.create("reason-rename");
    repo.write("old.txt", numbered(12));
    repo.write("doc.md", "# Title\n\nOne\n");
    commitAll(repo, "Start");
    repo.git("mv", "old.txt", "new.txt");
    repo.write("new.txt", numbered(12, (index) => (index === 3 ? "changed" : null)));
    repo.git("add", "new.txt");
    repo.write("doc.md", "# Title\n\nTwo\n");
    await openWorkingTree(page, repo);

    await entry(page, "staged", "new.txt").click();
    await expect(page.getByTestId("choice-unavailable")).toContainText("renamed");
    await entry(page, "unstaged", "doc.md").click();
    await expect(page.getByTestId("choice-unavailable")).toContainText("Source");
    await page.getByTestId("markdown-source").click();
    await expect(page.getByTestId("choice-hint")).toBeVisible();
    await expect(page.getByTestId("hunk-stage")).toHaveCount(1);
  });
});

test.describe("choosing lines while the file changes, and the keyboard afterwards", () => {
  test("refuses a discard when the file changed under the open question, and leaves every byte as the other program wrote it", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-discard-race");
    repo.write("f.txt", numbered(30));
    commitAll(repo, "Start");
    repo.write("f.txt", numbered(30, (index) => (index === 2 || index === 25 ? `changed ${index}` : null)));
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");

    await gutterOf(page, "changed 25").click();
    await page.getByTestId("choice-discard").click();
    await expect(page.getByTestId("confirmation")).toBeVisible();
    // Another program moves the change from line 25 to line 26: the same numbers now name lines that the user never chose.
    const outside = numbered(30, (index) => (index === 2 || index === 26 ? `changed ${index}` : null));
    repo.write("f.txt", outside);
    await expect(page.getByTestId("choice-hint")).toBeVisible();
    await page.getByTestId("confirmation-confirm").click();

    await expect(page.getByTestId("lines-error")).toBeVisible();
    expect(readFileSync(join(repo.path, "f.txt"), "utf8")).toBe(outside);
  });

  test("presses a focused hunk button with Space instead of choosing a line", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-space-button");
    repo.write("f.txt", numbered(14));
    commitAll(repo, "Start");
    repo.write("f.txt", numbered(14, (index) => (index === 1 || index === 12 ? `changed ${index}` : null)));
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");
    await page.getByTestId("diff-viewport").focus();
    await page.keyboard.press("ArrowDown");

    await page.getByTestId("diff-hunk").nth(1).getByTestId("hunk-stage").focus();
    await page.keyboard.press("Space");

    await expect(page.getByTestId("diff-hunk")).toHaveCount(1);
    expect(repo.git("diff", "--cached", "-U0")).toContain("+changed 12");
    await expect(page.getByTestId("choice-count")).toHaveCount(0);
  });

  test("returns the focus to the diff with the cursor on the nearest changed line after a line action and a hunk action", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-focus");
    repo.write("f.txt", numbered(40));
    commitAll(repo, "Start");
    repo.write("f.txt", numbered(40, (index) => (index === 1 || index === 20 || index === 35 ? `changed ${index}` : null)));
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");
    const viewport = page.getByTestId("diff-viewport");
    await viewport.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    // Down and back up: the one line at the cursor is chosen.
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Shift+ArrowUp");
    await page.getByTestId("choice-stage").focus();

    await page.keyboard.press("Enter");

    await expect(page.getByTestId("choice-count")).toHaveCount(0);
    await expect(viewport).toBeFocused();
    await expect(page.locator(".cursor-line")).toHaveCount(1);

    await page.getByTestId("diff-hunk").first().getByTestId("hunk-stage").focus();
    await page.keyboard.press("Enter");

    await expect(page.getByTestId("diff-hunk")).toHaveCount(2);
    await expect(viewport).toBeFocused();
    await expect(page.locator(".cursor-line")).toHaveCount(1);
  });

  test("does not take the focus later when the last hunk was staged and the file changes again", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-focus-empty");
    repo.write("f.txt", numbered(14));
    commitAll(repo, "Start");
    repo.write("f.txt", numbered(14, (index) => (index === 5 ? "changed 5" : null)));
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");

    await page.getByTestId("diff-hunk").getByTestId("hunk-stage").click();

    await expect(page.getByText("This file has no changes any more.")).toBeVisible();
    await page.getByTestId("commit-summary").focus();
    repo.write("f.txt", numbered(14, (index) => (index === 8 ? "changed 8" : null)));
    await expect(codeLine(page, "changed 8")).toBeVisible();

    await expect(page.getByTestId("commit-summary")).toBeFocused();
  });

  test("returns the focus to the diff after a refused line action", async ({ signedIn: page }) => {
    const repo = sandbox.create("lines-focus-refused");
    repo.write("f.txt", "a\nb");
    commitAll(repo, "Start");
    repo.write("f.txt", "a\nb\nc\n");
    await openWorkingTree(page, repo);
    await openDiff(page, "unstaged", "f.txt");
    await gutterOf(page, "c").click();

    await page.getByTestId("choice-stage").click();

    await expect(page.getByTestId("lines-error")).toBeVisible();
    await expect(page.getByTestId("diff-viewport")).toBeFocused();
  });

  for (const layout of ["unified", "side-by-side"] as const) {
    test(`marks a missing final newline in the gutter of a long line in the ${layout} layout`, async ({ signedIn: page }) => {
      const repo = sandbox.create(`lines-mark-${layout}`);
      const longLine = (word: string) => `${word} ${"x".repeat(400)}`;
      repo.write("f.txt", `a\n${longLine("last")}`);
      commitAll(repo, "Start");
      repo.write("f.txt", `a\n${longLine("LAST")}`);
      await openWorkingTree(page, repo);
      await openDiff(page, "unstaged", "f.txt");
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();

      const lines = page.locator(layout === "unified" ? ".unified-line" : ".side-line").filter({ has: page.locator(".no-newline") });
      await expect(lines).toHaveCount(2);
      for (let index = 0; index < 2; index++) {
        const line = lines.nth(index);
        const mark = line.getByRole("img", { name: "No newline at end of file" });
        await expect(mark).toBeVisible();
        await expect(line.locator(".number[title='No newline at end of file']").first()).toBeAttached();
        const markBox = (await mark.boundingBox())!;
        const lineBox = (await line.boundingBox())!;
        const clipBox = (await line.locator(".code-clip").boundingBox())!;
        // It sits inside its own line, in the gutter, and ends before the code starts.
        expect(markBox.x).toBeGreaterThanOrEqual(lineBox.x);
        expect(markBox.y).toBeGreaterThanOrEqual(lineBox.y - 0.5);
        expect(markBox.y + markBox.height).toBeLessThanOrEqual(lineBox.y + lineBox.height + 0.5);
        expect(markBox.x + markBox.width).toBeLessThanOrEqual(clipBox.x);
      }
    });

    test(`takes gutter clicks where the mark is and keeps clear of 5-digit line numbers in the ${layout} layout`, async ({ signedIn: page }) => {
      const repo = sandbox.create(`lines-mark-long-${layout}`);
      const body = Array.from({ length: 9999 }, (_, index) => `line ${index + 1}`).join("\n");
      repo.write("f.txt", `${body}\nlast`);
      commitAll(repo, "Start");
      repo.write("f.txt", `${body}\nLAST`);
      await openWorkingTree(page, repo);
      await openDiff(page, "unstaged", "f.txt");
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();

      const lines = page.locator(layout === "unified" ? ".unified-line" : ".side-line").filter({ has: page.locator(".no-newline") });
      await expect(lines).toHaveCount(2);
      for (let index = 0; index < 2; index++) {
        const line = lines.nth(index);
        const markBox = (await line.locator(".no-newline").boundingBox())!;
        const numbers = line.locator(".number").filter({ hasText: /\d/ });
        for (let n = 0; n < (await numbers.count()); n++) {
          const textBox = await numbers.nth(n).evaluate((element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            const rect = range.getBoundingClientRect();
            return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
          });
          expect(textBox.width).toBeGreaterThan(30);
          const apart = markBox.x + markBox.width <= textBox.x || textBox.x + textBox.width <= markBox.x || markBox.y + markBox.height <= textBox.y || textBox.y + textBox.height <= markBox.y;
          expect(apart).toBe(true);
        }
      }

      // A click where the mark is reaches the gutter under it: the removed line, then the added line, is chosen.
      const target = lines.nth(1);
      const mark = (await target.locator(".no-newline").boundingBox())!;
      await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
      await expect(page.getByTestId("choice-count")).toHaveText("1 line chosen");
    });

    test(`scrolls the end of a long last line of a 10,000-line file into the code clip in the ${layout} layout`, async ({ signedIn: page }) => {
      const repo = sandbox.create(`lines-end-${layout}`);
      const body = Array.from({ length: 9999 }, (_, index) => `line ${index + 1}`).join("\n");
      const tail = (word: string) => `${word} ${"x".repeat(400)} ENDMARK`;
      repo.write("f.txt", `${body}\n${tail("last")}`);
      commitAll(repo, "Start");
      repo.write("f.txt", `${body}\n${tail("LAST")}`);
      await openWorkingTree(page, repo);
      await openDiff(page, "unstaged", "f.txt");
      await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();

      await page.getByTestId("diff-viewport").evaluate((element) => { element.scrollTop = element.scrollHeight; });
      const rail = page.getByTestId("diff-horizontal");
      await expect(rail).toBeVisible();
      await rail.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
      await expect.poll(() => rail.evaluate((element) => element.scrollLeft >= element.scrollWidth - element.clientWidth - 1)).toBe(true);

      const lines = page.locator(layout === "unified" ? ".unified-line" : ".side-line").filter({ has: page.locator(".no-newline") });
      await expect(lines).toHaveCount(2);
      for (let index = 0; index < 2; index++) {
        const line = lines.nth(index);
        const ends = await line.evaluate((element) => {
          const code = element.querySelector("code")!;
          const range = document.createRange();
          range.selectNodeContents(code);
          const clip = element.querySelector(".code-clip")!.getBoundingClientRect();
          return { text: code.textContent ?? "", right: range.getBoundingClientRect().right, clipRight: clip.right, clipLeft: clip.left };
        });
        expect(ends.text.endsWith("ENDMARK")).toBe(true);
        expect(ends.right).toBeLessThanOrEqual(ends.clipRight + 0.5);
        expect(ends.right).toBeGreaterThan(ends.clipLeft);
      }
    });
  }
});
