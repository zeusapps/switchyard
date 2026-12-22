import type { Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox, createReadmeDemoRepository } from "./repository";
import { openWorkingTree } from "./writing";

// Takes the pictures of the README: the graph with the details of a commit, a code diff, a Markdown diff, and the working tree with
// a commit message, each in light and dark. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder; scripts/readme-screenshots.ps1
// sets it. The pictures come from the interface in the browser-test harness (no window frame), on the demo repository that
// createReadmeDemoRepository builds in a temporary folder, with a disposable data folder and the fake AI client.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandboxes: Sandbox[] = [];
test.afterAll(async () => {
  for (const sandbox of sandboxes) await sandbox.dispose();
});

const row = (page: Page, subject: string) =>
  page.getByTestId("graph").locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const shot = (page: Page, view: string, scheme: string) => page.screenshot({ path: join(folder!, `${view}-${scheme}.png`) });
const settle = (page: Page) => page.waitForTimeout(500); // the transitions of the panels and the highlighter have finished

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    // The scale is 2 for sharp pictures on dense screens; scripts/readme-screenshots.ps1 sets SWITCHYARD_SCREENSHOT_SCALE=1 when they are too large.
    test.use({ colorScheme: scheme, viewport: { width: 1280, height: 800 }, deviceScaleFactor: Number(process.env["SWITCHYARD_SCREENSHOT_SCALE"] ?? "2") });

    test(`the four views`, async ({ openApp, fake }) => {
      // Nothing may leave the machine. A request of the page to any host but the backend is refused and fails the spec. The backend fetches a picture
      // only when the page asks at /api/avatars/lookup, so that request is answered here with "no picture" for every email but Claude's: the backend
      // answers Claude with its built-in mark and makes no outside request for it.
      const outside: string[] = [];
      const page = await openApp(async (prepared) => {
        await prepared.route("**/*", (route) => {
          const url = new URL(route.request().url());
          if (url.pathname === "/api/avatars/lookup" && url.searchParams.get("email") !== "noreply@anthropic.com") return route.fulfill({ json: { kind: "none" } });
          if (!["127.0.0.1", "localhost"].includes(url.hostname) && !["data:", "blob:", "about:"].includes(url.protocol)) {
            outside.push(url.href);
            return route.abort();
          }
          return route.continue();
        });
      });
      // Author pictures are on, so that the built-in mark of Claude shows. The other authors have no picture (see above), and show initials.
      const preferences = await (await page.request.get("/api/preferences")).json();
      await page.request.put("/api/preferences", { data: { ...preferences, diffLayout: "sideBySide", authorPictures: true, sidebarWidth: 220, detailsWidth: 320 } });
      fake.set({ claude: { answer: "Rank an exact title match first\n\nA note whose title is exactly the word you typed now scores 5, above a title that only starts with it or contains it." } });
      await page.request.put("/api/draft/client", { data: { client: null } });
      await page.request.put("/api/draft/instructions", { data: { text: "" } });
      await page.request.get("/api/draft/clients?refresh=true");

      // A sandbox of its own, so that both schemes show the same dates and the tab says "demo-app".
      const sandbox = new Sandbox();
      sandboxes.push(sandbox);
      const repo = createReadmeDemoRepository(sandbox);
      await page.reload();
      await page.request.post("/api/repositories", { data: { path: repo.path } });
      const commit = row(page, "Search notes by title and tag");
      await expect(commit).toBeVisible();

      // 1. The graph, and the details of the commit with a Claude co-author.
      await commit.click();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      await page.getByTestId("details-toggle").click();
      await expect(page.getByTestId("body")).toBeVisible();
      await page.mouse.move(640, 790);
      await settle(page);
      await shot(page, "graph", scheme);

      // 2. A side-by-side code diff.
      await page.getByTestId("file-name").getByText("search.ts", { exact: true }).click();
      await expect(page.getByTestId("diff-row").first()).toBeVisible();
      await page.mouse.move(640, 790);
      await settle(page);
      await shot(page, "diff-code", scheme);

      // 3. A rendered Markdown diff.
      await page.getByTestId("close-diff").click();
      await page.getByTestId("file-name").getByText("search.md", { exact: true }).click();
      await expect(page.getByTestId("markdown-document")).toBeVisible();
      await page.mouse.move(640, 790);
      await settle(page);
      await shot(page, "diff-markdown", scheme);

      // 4. The working tree: a file staged in part, and a drafted message.
      await page.getByTestId("close-diff").click();
      await page.getByTestId("working-tree-summary").waitFor({ state: "detached" }).catch(() => undefined);
      await openWorkingTree(page, repo);
      await expect(page.getByTestId("draft-button")).toBeEnabled();
      await page.getByTestId("draft-button").click();
      await expect(page.getByTestId("commit-summary")).toHaveValue("Rank an exact title match first");
      await expect(page.getByRole("button", { name: "Raccoon switchman" })).toHaveAttribute("data-pose", "resting"); // the raccoon at rest
      await page.mouse.move(640, 790);
      await settle(page);
      await shot(page, "staging", scheme);

      expect(outside, "requests of the page to a host other than the backend").toEqual([]);
    });
  });
}
