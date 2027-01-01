import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox } from "./repository";
import { commitAll, entry, graph, openRepo, selectWorkingTree, waitForWorkingTreeRow, wipRow } from "./writing";

// Takes the pictures of the menu of the uncommitted changes, the menu of an untracked file, the question before all untracked files
// are ignored and the notice of a refused write, for review. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test("the menus, the question and the notice", async ({ signedIn: page }) => {
      const repo = sandbox.create(`pictures-${scheme}`);
      repo.write("src/parser.ts", "export const value = 1;\n");
      commitAll(repo, "Start the parser");
      repo.write("src/parser.ts", "export const value = 2;\n");
      repo.write("logs/run.log", "run\n");
      repo.write("logs/other.log", "other\n");
      repo.write("notes.txt", "A new note\n");
      const picture = (name: string) => page.screenshot({ path: join(folder!, `step10k-${name}-${scheme}.png`), animations: "disabled" });
      await openRepo(page, repo);
      await waitForWorkingTreeRow(page);
      await graph(page).locator("app-graph-row:not(.wip)").first().click();
      await expect(page.getByTestId("summary")).toBeVisible();

      await wipRow(page).click({ button: "right" });
      await expect(page.getByRole("menuitem", { name: "Discard all" })).toBeVisible();
      await picture("row-menu");
      await page.getByRole("menuitem", { name: "Ignore the untracked files" }).click();
      await expect(page.getByTestId("confirmation-items").getByRole("listitem")).toHaveCount(3);
      await picture("ignore-question");
      await page.getByTestId("confirmation-cancel").click();
      await expect(page.getByTestId("confirmation")).toHaveCount(0);

      await selectWorkingTree(page);
      await entry(page, "unstaged", "run.log").click({ button: "right" });
      await expect(page.getByRole("menuitem", { name: "Ignore *.log" })).toBeVisible();
      await picture("file-menu");
      await page.keyboard.press("Escape");

      await graph(page).locator("app-graph-row:not(.wip)").first().click();
      await expect(page.getByTestId("summary")).toBeVisible();
      // A refusal that names no path of the computer: .gitignore is a folder.
      mkdirSync(join(repo.path, ".gitignore"));
      await wipRow(page).click({ button: "right" });
      await page.getByRole("menuitem", { name: "Ignore the untracked files" }).click();
      await page.getByTestId("confirmation-confirm").click();
      await expect(page.getByTestId("repo-notice")).toContainText("'.gitignore' is a folder");
      await picture("refused-notice");
    });
  });
}
