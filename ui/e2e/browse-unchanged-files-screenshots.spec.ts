import type { Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";

// Takes the review pictures of All files and of an unchanged file, in both themes. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR
// names a folder, so a normal run of the browser tests leaves the repository alone. Each picture is cropped to the details panel or to
// the main view, so no tab, folder path or other part of the window that could name the machine is in it.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
const prefix = process.env["SWITCHYARD_SCREENSHOT_PREFIX"] ?? "browse";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const row = (page: Page, subject: string) => page.getByTestId("graph").locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });

function reviewedRepo(scheme: string): Repo {
  const repo = sandbox.create(`review-all-files-${scheme}`);
  repo.write("README.md", "# Switchyard notes\n");
  repo.write("docs/guide.md", "# Guide\n\nRead me.\n");
  repo.write("src/app/main.ts", "export const main = 1;\n");
  repo.write("src/app/router.ts", Array.from({ length: 24 }, (_, line) => (line === 0 ? 'import { main } from "./main";' : `export const route${line} = { path: "/page-${line}", title: main + ${line} };`)).join("\n") + "\n");
  repo.write("src/util.ts", "export const util = 3;\n");
  repo.write("vendor/lib/x.js", "var x = 1;\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start the app");
  repo.write("src/app/main.ts", "export const main = 10;\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Change main");
  return repo;
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test("All files, and an unchanged file read in the main view", async ({ signedIn: page }) => {
      const repo = reviewedRepo(scheme);
      await page.request.post("/api/repositories", { data: { path: repo.path } });
      await row(page, "Change main").click();
      await page.getByTestId("mode-all").click();
      const panel = page.locator("app-details-panel");
      await expect(page.getByTestId("file-entry-unchanged").first()).toBeVisible();
      await page.getByTestId("file-folder").filter({ hasText: "docs" }).click();
      await expect(page.getByTestId("file-entry-unchanged").filter({ hasText: "guide.md" })).toBeVisible();
      await panel.screenshot({ path: join(folder!, `${prefix}-all-files-${scheme}.png`) });

      await page.getByTestId("file-entry-unchanged").filter({ hasText: "router.ts" }).click();
      await expect(page.getByTestId("diff-kind")).toHaveText("Unchanged");
      await expect(page.locator('.token[style*="--token-light"]').first()).toBeVisible();
      await page.getByTestId("diff-view").screenshot({ path: join(folder!, `${prefix}-unchanged-file-${scheme}.png`) });
    });
  });
}
