import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";

// Takes the review screenshots of the file lists. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder, so a normal run
// of the browser tests leaves the repository alone. Each picture is cropped to the details panel or the top of the graph.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });

function commitAll(repo: Repo, message: string) {
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", message);
}

function mixedCommit(scheme: string): Repo {
  const repo = sandbox.create(`review-lists-${scheme}`);
  repo.write("README.md", "# Project\n");
  repo.write("src/app/core/api.ts", Array.from({ length: 20 }, (_, line) => `line ${line}`).join("\n") + "\n");
  repo.write("src/app/core/http.ts", "http\n");
  repo.write("docs/old/guide.md", Array.from({ length: 12 }, (_, line) => `guide ${line}`).join("\n") + "\n");
  writeFileSync(join(repo.path, "logo.bin"), Buffer.from([0, 1, 2]));
  commitAll(repo, "Start the project");
  repo.write("src/app/core/api.ts", Array.from({ length: 20 }, (_, line) => (line % 5 === 0 ? `changed ${line}` : `line ${line}`)).join("\n") + "\n");
  repo.write("src/app/core/store.ts", "export const store = 1;\nexport const more = 2;\n");
  mkdirSync(join(repo.path, "docs/guide"), { recursive: true });
  repo.git("mv", "docs/old/guide.md", "docs/guide/guide.md");
  repo.write("docs/guide/guide.md", Array.from({ length: 12 }, (_, line) => (line === 4 ? "guide changed" : `guide ${line}`)).join("\n") + "\n");
  repo.git("rm", "--quiet", "README.md");
  writeFileSync(join(repo.path, "logo.bin"), Buffer.from([0, 1, 2, 3, 4, 5]));
  repo.write("my notes/it's café.txt", "note\n");
  commitAll(repo, "Rework the app");
  return repo;
}

function workingTree(scheme: string): Repo {
  const repo = sandbox.create(`review-working-tree-${scheme}`);
  repo.write("clash.txt", "base\n");
  repo.write("edited.txt", "one\ntwo\n");
  repo.write("partly.txt", "one\ntwo\n");
  commitAll(repo, "Start");
  repo.git("switch", "--quiet", "--create", "topic");
  repo.write("clash.txt", "from topic\n");
  repo.write("topic-new.txt", "t\n");
  commitAll(repo, "Topic edit");
  repo.git("switch", "--quiet", "main");
  repo.write("clash.txt", "from main\n");
  commitAll(repo, "Main edit");
  try {
    repo.merge("topic", "Merge the topic");
  } catch {
    // The merge stops with a conflict in clash.txt, which is what the picture shows.
  }
  repo.write("edited.txt", "one\ntwo\nthree\n");
  repo.write("partly.txt", "one\ntwo\nstaged\n");
  repo.git("add", "partly.txt");
  repo.write("partly.txt", "one\ntwo\nstaged\nunstaged\n");
  repo.write("untracked-note.txt", "new\n");
  return repo;
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test(`the path list and the folder tree of a commit`, async ({ signedIn: page }) => {
      const repo = mixedCommit(scheme);
      await page.request.post("/api/repositories", { data: { path: repo.path } });
      await row(page, "Rework the app").click();
      const panel = page.locator("app-details-panel");

      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      await expect(page.getByTestId("change-totals")).toContainText("files changed");
      await panel.screenshot({ path: join(folder!, `dev-d3-file-list-path-${scheme}.png`) });

      await page.getByTestId("mode-tree").click();
      await expect(page.getByTestId("file-folder").first()).toBeVisible();
      await panel.screenshot({ path: join(folder!, `dev-d3-file-list-tree-${scheme}.png`) });
    });

    test(`the groups of the working tree, with the row selected in the graph`, async ({ signedIn: page }) => {
      const repo = workingTree(scheme);
      await page.request.post("/api/repositories", { data: { path: repo.path } });
      const wip = graph(page).locator("app-graph-row.wip");
      await expect(wip).toBeVisible();
      await wip.click();
      await expect(page.getByTestId("file-group")).toHaveCount(3);
      await expect(page.getByTestId("conflicted-mark")).toBeVisible();

      await page.locator("app-details-panel").screenshot({ path: join(folder!, `dev-d3-working-tree-groups-${scheme}.png`) });
      const box = (await graph(page).boundingBox())!;
      await page.screenshot({ path: join(folder!, `dev-d3-working-tree-row-selected-${scheme}.png`), clip: { x: box.x, y: box.y - 28, width: Math.min(box.width, 820), height: 128 } });
    });
  });
}
