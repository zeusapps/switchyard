import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox } from "./repository";
import { commitAll, entry, gutterOf, openWorkingTree } from "./writing";

// Takes the pictures of step 6 for review: the working tree with the file buttons, line choice with the bar, and the commit box.
// It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder, so a normal run of the browser tests leaves the repository alone.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test("the working tree with the file buttons, line choice with the bar, and the commit box", async ({ signedIn: page }) => {
      const repo = sandbox.create(`pictures-${scheme}`);
      repo.write("src/parser.ts", Array.from({ length: 14 }, (_, index) => `export const value${index} = ${index};`).join("\n") + "\n");
      repo.write("src/lexer.ts", "export const tokens = [];\n");
      repo.write("README.md", "# Parser\n");
      commitAll(repo, "Start the parser");
      repo.write("src/parser.ts", Array.from({ length: 14 }, (_, index) => (index === 2 ? "export const value2 = 20;" : index === 3 ? "export const value3 = 30;" : index === 4 ? "export const value4 = 40;" : `export const value${index} = ${index};`)).join("\n") + "\n");
      repo.write("src/lexer.ts", "export const tokens = [\"a\", \"b\"];\n");
      repo.git("add", "src/lexer.ts");
      repo.write("notes.txt", "A new note\n");
      await openWorkingTree(page, repo);
      const panel = page.locator("app-details-panel");

      await entry(page, "unstaged", "parser.ts").click();
      await expect(page.getByTestId("diff-view")).toBeVisible();
      await entry(page, "unstaged", "notes.txt").hover();
      await expect(page.getByTestId("stage-file").first()).toBeVisible();
      await panel.screenshot({ path: join(folder!, `dev-003-working-tree-buttons-${scheme}.png`) });

      await gutterOf(page, "export const value2 = 20;").click();
      await gutterOf(page, "export const value3 = 30;").click({ modifiers: ["ControlOrMeta"] });
      await expect(page.getByTestId("choice-count")).toHaveText("2 lines chosen");
      await page.getByTestId("diff-view").screenshot({ path: join(folder!, `dev-003-line-choice-${scheme}.png`) });

      await page.getByTestId("choice-clear").click();
      await page.getByTestId("commit-summary").fill("Rework the lexer");
      await page.getByTestId("commit-description").fill("The lexer keeps its tokens in a list.");
      await expect(page.getByTestId("commit-button")).toHaveText(/^\s*Commit 1 file( \S+)?\s*$/); // the shortcut after it differs by system
      await panel.screenshot({ path: join(folder!, `dev-003-commit-box-${scheme}.png`) });
    });

    test("a hovered untracked row in the list, and a missing final newline in the unified layout", async ({ signedIn: page }) => {
      const repo = sandbox.create(`pictures-review-${scheme}`);
      repo.write("src/parser.ts", "export const a = 1;\nexport const last = 2;");
      repo.write("src/lexer.ts", "export const tokens = [];\n");
      commitAll(repo, "Start the parser");
      repo.write("src/parser.ts", "export const a = 1;\nexport const LAST = 2;");
      repo.write("src/lexer.ts", "export const tokens = [\"a\"];\n");
      repo.write("notes.txt", "A new note\n");
      await openWorkingTree(page, repo);
      const panel = page.locator("app-details-panel");

      await entry(page, "unstaged", "parser.ts").click();
      await expect(page.getByTestId("diff-view")).toBeVisible();
      await expect(page.locator(".unified-line .no-newline")).toHaveCount(2);
      await page.getByTestId("diff-view").screenshot({ path: join(folder!, `dev-004-no-newline-${scheme}.png`) });

      await entry(page, "unstaged", "notes.txt").hover();
      await expect(page.getByTestId("stage-file").first()).toBeVisible();
      await panel.screenshot({ path: join(folder!, `dev-004-hover-untracked-list-${scheme}.png`) });
    });

    test("the mark of a missing final newline on a long line, in both layouts", async ({ signedIn: page }) => {
      const repo = sandbox.create(`pictures-mark-${scheme}`);
      const longLine = (word: string) => `export const ${word} = "${"abcdefghij".repeat(40)}";`;
      repo.write("src/parser.ts", `export const a = 1;\n${longLine("last")}`);
      commitAll(repo, "Start the parser");
      repo.write("src/parser.ts", `export const a = 1;\n${longLine("LAST")}`);
      await openWorkingTree(page, repo);
      await entry(page, "unstaged", "parser.ts").click();
      await expect(page.getByTestId("diff-view")).toBeVisible();

      for (const layout of ["unified", "side-by-side"] as const) {
        await page.getByTestId(layout === "unified" ? "layout-unified" : "layout-side-by-side").click();
        await expect(page.locator(".no-newline").first()).toBeVisible();
        await page.getByTestId("diff-view").screenshot({ path: join(folder!, `dev-006-no-newline-${layout}-${scheme}.png`) });
      }
    });
  });
}
