import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox } from "./repository";
import { commitAll, entry, gutterOf, openWorkingTree, press } from "./writing";

// Takes the pictures of step 6 under VS Code themes for review: the commit box, the line-choice bar and the discard question. It writes
// nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder, so a normal run of the browser tests leaves the repository alone.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const themes = [
  { id: "light-plus", kind: "light" },
  { id: "solarized-light", kind: "light" },
  { id: "dark-plus", kind: "dark" },
  { id: "dracula", kind: "dark" },
] as const;

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const { id, kind } of themes) {
  test(`the commit box, the line-choice bar and the discard question in ${id}`, async ({ openApp }) => {
    const page = await openApp(async (page) => {
      await page.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: id, darkTheme: id } });
    }, { colorScheme: kind });
    const repo = sandbox.create(`pictures-theme-${id}`);
    repo.write("src/parser.ts", Array.from({ length: 14 }, (_, index) => `export const value${index} = ${index};`).join("\n") + "\n");
    repo.write("src/lexer.ts", "export const tokens = [];\n");
    commitAll(repo, "Start the parser");
    repo.write("src/parser.ts", Array.from({ length: 14 }, (_, index) => (index >= 2 && index <= 4 ? `export const value${index} = ${index}0;` : `export const value${index} = ${index};`)).join("\n") + "\n");
    repo.write("src/lexer.ts", "export const tokens = [\"a\", \"b\"];\n");
    repo.git("add", "src/lexer.ts");
    await openWorkingTree(page, repo);
    await expect(page.locator("html")).toHaveAttribute("data-theme", kind);

    await entry(page, "unstaged", "parser.ts").click();
    await expect(page.getByTestId("diff-view")).toBeVisible();
    await gutterOf(page, "export const value2 = 20;").click();
    await gutterOf(page, "export const value3 = 30;").click({ modifiers: ["ControlOrMeta"] });
    await expect(page.getByTestId("choice-count")).toHaveText("2 lines chosen");
    await page.getByTestId("diff-view").screenshot({ path: join(folder!, `dev-017-line-choice-${id}.png`) });

    await page.getByTestId("choice-clear").click();
    await page.getByTestId("commit-summary").fill("Rework the lexer");
    await page.getByTestId("commit-description").fill("The lexer keeps its tokens in a list.");
    await expect(page.getByTestId("commit-button")).toHaveText(/^\s*Commit 1 file( \S+)?\s*$/); // the shortcut after it differs by system
    await page.locator("app-details-panel").screenshot({ path: join(folder!, `dev-017-commit-box-${id}.png`) });

    await press(entry(page, "unstaged", "parser.ts"), "discard-file");
    await expect(page.getByRole("dialog").getByTestId("mascot")).toBeVisible();
    // The raccoon arrives in steam; wait until it has settled.
    await expect(page.getByTestId("steam")).toHaveCount(0);
    await page.screenshot({ path: join(folder!, `dev-017-discard-question-${id}.png`) });
  });
}
