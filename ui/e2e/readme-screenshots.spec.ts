import type { Page } from "@playwright/test";
import { createServer } from "node:net";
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

// No request may leave the machine. The backend looks up author pictures on Gravatar and GitHub, so the capture points its proxy settings (which
// .NET reads from the environment) at this listener, which counts what the backend tries to reach and refuses every connection. The page's own
// requests are checked in the test. The port is fixed because the backend starts with the first test and reads the environment then.
const proxyPort = 47831;
const attempted: string[] = [];
if (folder && process.env["TEST_WORKER_INDEX"] !== undefined) { // the worker only: the runner loads this file too
  const proxy = createServer((socket) => {
    socket.once("data", (data) => attempted.push(data.toString("latin1").split(/\s/)[1] ?? "?"));
    socket.on("error", () => undefined);
    socket.end("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n");
  });
  proxy.listen(proxyPort, "127.0.0.1");
  test.afterAll(() => void proxy.close());
  for (const name of ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy", "ALL_PROXY", "all_proxy"]) process.env[name] = `http://127.0.0.1:${proxyPort}`;
  for (const name of ["NO_PROXY", "no_proxy"]) delete process.env[name];
}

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
      // Nothing may leave the machine: a request to any host but the backend is refused and counted,.
      const outside: string[] = [];
      const page = await openApp(async (prepared) => {
        await prepared.route("**/*", (route) => {
          const url = new URL(route.request().url());
          if (!["127.0.0.1", "localhost"].includes(url.hostname) && !["data:", "blob:", "about:"].includes(url.protocol)) {
            outside.push(url.href);
            return route.abort();
          }
          return route.continue();
        });
      });
      // Author pictures are on, so that the built-in mark of Claude shows. The other authors have no picture, and show initials.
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
      console.log(`proxy refused connections for: ${[...new Set(attempted)].join(", ") || "nothing"}`);
    });
  });
}
