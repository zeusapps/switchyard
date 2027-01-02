import type { Locator, Page } from "@playwright/test";
import { rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { openWithRemote, toolbar } from "./branches";
import { Sandbox } from "./repository";
import { commitAll, openWorkingTree, selectWorkingTree, waitForWorkingTreeRow, wipRow } from "./writing";

// Takes the pictures of the places that show a key badge on a button: the commit box with text and empty, the tab bar and the empty
// main view, for review. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder. SWITCHYARD_SCREENSHOT_SUFFIX ends the
// names, so that two runs of the app can be compared. No picture shows a folder path.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
const suffix = process.env["SWITCHYARD_SCREENSHOT_SUFFIX"] ?? "after";

const sandbox = new Sandbox();
const links: string[] = [];
test.afterAll(async () => {
  // The links first, each without what it points at.
  for (const link of links) unlinkSync(link);
  await sandbox.dispose();
});

const takePicture = async (page: Page, part: Locator, name: string) => {
  await page.mouse.move(0, 899);
  // For the picture: the transitions have ended.
  await page.waitForTimeout(250);
  await part.screenshot({ path: join(folder!, `${name}-${suffix}.png`), animations: "disabled" });
};

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test("the places with a key badge on a button", async ({ signedIn: page }) => {
      const picture = (view: string, part: Locator) => takePicture(page, part, `step10l-${view}-${scheme}`);
      const open = page.getByRole("main").getByRole("button", { name: "Open repository" });
      await expect(open).toBeVisible();
      await picture("empty-view", page.getByRole("main"));

      const repo = sandbox.create(`badges-${scheme}`);
      repo.write("greet.txt", "hello\n");
      commitAll(repo, "Add the greeting file");
      repo.write("greet.txt", "hello\nworld\n");
      repo.git("add", "--all");
      await openWorkingTree(page, repo);
      // The box is empty and Draft is available: Draft shows the key of "commit" and Commit shows none.
      await expect(page.getByTestId("draft-button")).toBeEnabled();
      await picture("commit-box-empty", page.getByTestId("commit-box"));
      await picture("tab-bar", page.getByRole("banner"));

      await page.getByTestId("commit-summary").fill("Greet the world");
      await expect(page.getByTestId("commit-button")).toBeEnabled();
      await picture("commit-box-text", page.getByTestId("commit-box"));
    });

    test("the questions and their buttons", async ({ signedIn: page }) => {
      const question = page.locator("dialog[open]");
      const picture = (state: string) => takePicture(page, question, `step10l-fix-${state}-${scheme}`);
      const cancel = async () => {
        await page.getByTestId("confirmation-cancel").click();
        await expect(page.getByTestId("confirmation")).toHaveCount(0);
      };
      // A push of a branch that tracks one of another name asks with an alternate button.
      await openWithRemote(page, sandbox, `question-${scheme}`, (repo) => {
        repo.git("push", "--quiet", "origin", "main:develop", "main:feature/x");
        repo.git("switch", "--quiet", "-c", "feature/x");
        repo.git("branch", "--quiet", "--set-upstream-to=origin/develop");
        repo.commit("Feature work", { file: "feature.txt" });
        repo.git("fetch", "--quiet");
        repo.write("todo.txt", "A new note\n");
      });
      await toolbar(page, "push").click();
      await expect(page.getByTestId("confirmation-alternate")).toBeVisible();
      await picture("question-alternate");
      await cancel();

      await waitForWorkingTreeRow(page);
      await selectWorkingTree(page);
      await wipRow(page).click({ button: "right" });
      await page.getByRole("menuitem", { name: "Ignore the untracked files" }).click();
      await expect(page.getByTestId("confirmation-confirm")).not.toHaveClass(/danger/);
      await picture("question-primary");
      await cancel();

      await wipRow(page).click({ button: "right" });
      await page.getByRole("menuitem", { name: "Discard all" }).click();
      await expect(page.getByTestId("confirmation-confirm")).toBeVisible();
      await picture("question-danger");
      await cancel();
    });

    test("the rows of links in All files", async ({ signedIn: page }) => {
      test.skip(process.platform !== "win32", "The links are junctions");
      const repo = sandbox.create(`link-rows-${scheme}`);
      repo.write(".gitignore", "shared\ngone\n");
      repo.write("a.txt", "a\n");
      commitAll(repo, "Start");
      const shared = sandbox.folder(`link-rows-${scheme}-shared`);
      writeFileSync(join(shared, "plan.md"), "Plan\n");
      const removed = sandbox.folder(`link-rows-${scheme}-removed`);
      for (const [name, target] of [["shared", shared], ["gone", removed]] as const) {
        const link = join(repo.path, name);
        symlinkSync(target, link, "junction");
        links.push(link);
      }
      // A link whose target is gone is listed as a file.
      rmSync(removed, { recursive: true });
      repo.write("a.txt", "a\nb\n");
      await openWorkingTree(page, repo);
      await selectWorkingTree(page);
      await page.getByTestId("mode-all").click();
      const list = page.getByTestId("file-list");
      const targets = page.getByTestId("link-target");
      await expect(targets).toHaveCount(2);
      const picture = async (state: string) => {
        // A junction names an absolute folder of this computer: the picture shows another text of the same kind in its place.
        await targets.evaluateAll((elements) => elements.forEach((element) => (element.textContent = "→ ../shared/the-plans-of-the-second-quarter")));
        await takePicture(page, list, `step10l-fix-${state}-${scheme}`);
      };
      await picture("link-rows");

      const edge = (await page.getByRole("separator", { name: "Resize details panel" }).boundingBox())!;
      await page.mouse.move(edge.x + edge.width / 2, edge.y + 100);
      await page.mouse.down();
      // As narrow as the panel gets: a drag farther would collapse it.
      await page.mouse.move(1440 - 265, edge.y + 100, { steps: 8 });
      await page.mouse.up();
      await expect.poll(async () => (await list.boundingBox())!.width).toBeLessThanOrEqual(300);
      await expect(page.getByTestId("entry-type")).toBeHidden();
      await picture("link-rows-narrow");
    });
  });
}
