import type { Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox, createDemoRepository, createGraphShapes } from "./repository";

// Takes the review pictures of the shared look: the graph, the details panel, and both diff views, in both themes. It writes nothing
// unless SWITCHYARD_SCREENSHOT_DIR names a folder, so a normal run of the browser tests leaves the repository alone.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
const prefix = process.env["SWITCHYARD_SCREENSHOT_PREFIX"] ?? "look";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const shot = (name: string, scheme: string) => join(folder!, `${prefix}-${name}-${scheme}.png`);

function reviewedCommit(name: string): Repo {
  const repo = sandbox.create(name);
  repo.write("src/search/matcher.ts", Array.from({ length: 30 }, (_, line) => `export const rule${line} = ${line};`).join("\n") + "\n");
  repo.write("src/search/index.ts", "export * from './matcher';\n");
  repo.write("docs/search.md", "# Search\n\nThe search looks at the **message**.\n\n- Subject\n- Body\n\n```ts\nconst found = [];\n```\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start the search");
  repo.write("src/search/matcher.ts", Array.from({ length: 30 }, (_, line) => (line % 6 === 0 ? `export const rule${line} = ${line * 2}; // widened` : `export const rule${line} = ${line};`)).join("\n") + "\n");
  repo.write("src/search/ranking.ts", "export function rank(words: string[]) {\n  return words.length;\n}\n");
  repo.write("docs/search.md", "# Search\n\nThe search looks at the **message**, the author and the hash.\n\n- Subject\n- Body\n- Trailers\n\n```ts\nconst found = [\"hash\"];\n```\n\n> Matches are marked in the list.\n");
  repo.git("add", "--all");
  const body = [
    "The search now looks at the author and the hash as well as the message, so that a person can find a commit from any part of what they remember about it.",
    "",
    "Matches are ranked by where the words are found: the start of the subject first, then the start of a word, then anywhere else.",
    "A long line of explanation that goes on for some time to show how the panel wraps the text of a message across several lines of its width.",
    "",
    "Co-Authored-By: Sam Sample <sam@example.test>",
    "co-authored-by: Lee Tester <lee@example.test>",
    "Co-authored-by: Sam Sample <sam@example.test>",
  ].join("\n");
  repo.git("commit", "--quiet", "--message", "Find commits by author and hash in the search box", "--message", body);
  return repo;
}

async function open(page: Page, repo: Repo) {
  await page.request.post("/api/repositories", { data: { path: repo.path } });
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test(`the graph with merges and a stash`, async ({ signedIn: page }) => {
      await open(page, createDemoRepository(sandbox, `look-demo-${scheme}`));
      await row(page, "Merge the login branch").click();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      await page.screenshot({ path: shot("graph-demo", scheme) });
    });

    test(`the graph with many lanes`, async ({ signedIn: page }) => {
      await open(page, createGraphShapes(sandbox, `look-lanes-${scheme}`, 4));
      await expect(row(page, "Merge four branches")).toBeVisible();
      await page.screenshot({ path: shot("graph-lanes", scheme) });
    });

    test(`the details of a long message with two co-authors`, async ({ signedIn: page }) => {
      await open(page, reviewedCommit(`look-details-${scheme}`));
      await row(page, "Find commits by author and hash in the search box").click();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      const panel = page.locator("app-details-panel");
      await panel.screenshot({ path: shot("details-collapsed", scheme) });
      await page.getByTestId("details-toggle").click();
      await expect(page.getByTestId("body")).toBeVisible();
      await panel.screenshot({ path: shot("details-expanded", scheme) });
    });

    test(`both diff views`, async ({ signedIn: page }) => {
      await open(page, reviewedCommit(`look-diffs-${scheme}`));
      await row(page, "Find commits by author and hash in the search box").click();
      await page.getByTestId("file-name").getByText("matcher.ts", { exact: true }).click();
      await expect(page.getByTestId("diff-viewport")).toBeVisible();
      await expect(page.getByTestId("diff-row").first()).toBeVisible();
      await page.screenshot({ path: shot("diff-code", scheme) });
      await page.getByTestId("close-diff").click();
      await page.getByTestId("file-name").getByText("search.md", { exact: true }).click();
      await expect(page.getByTestId("markdown-document")).toBeVisible();
      await page.screenshot({ path: shot("diff-markdown", scheme) });
    });

    test(`the smallest window`, async ({ openApp }) => {
      const page = await openApp(undefined, { viewport: { width: 800, height: 500 }, colorScheme: scheme });
      await open(page, reviewedCommit(`look-small-${scheme}`));
      await row(page, "Find commits by author and hash in the search box").click();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      await page.getByTestId("details-toggle").click();
      await page.screenshot({ path: shot("small-details", scheme) });
      await page.getByTestId("file-name").getByText("matcher.ts", { exact: true }).click();
      await expect(page.getByTestId("diff-row").first()).toBeVisible();
      await page.screenshot({ path: shot("small-diff", scheme) });
    });
  });
}

// The pictures of the fix round: run with `-g @round2` and SWITCHYARD_SCREENSHOT_PREFIX=dev-002.
function crowdedCommit(name: string): Repo {
  const repo = sandbox.create(name);
  repo.write("src/a.ts", "export const a = 1;\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  for (let index = 0; index < 12; index++) repo.write(`src/part${index}.ts`, `export const part = ${index};\n`);
  repo.write("src/a.ts", "export const a = 2;\n");
  repo.git("add", "--all");
  const body = [
    "Several paragraphs of reasons follow, long enough to need the scroll of the details.",
    ...Array.from({ length: 14 }, (_, line) => `Reason ${line + 1}: the parts of the search are now split so that each can be tested alone.`),
    "",
    "Co-Authored-By: Sam Sample <sam@example.test>",
    "Co-Authored-By: Lee Tester <lee@example.test>",
    "Co-Authored-By: Robin Reviewer <robin@example.test>",
    "Co-Authored-By: Alex Example <alex@example.test>",
  ].join("\n");
  repo.git("commit", "--quiet", "--message", "Split the search into parts that each have one job and can be tested on their own", "--message", body);
  return repo;
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`@round2 ${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test(`details with a wrapped subject and four co-authors`, async ({ signedIn: page }) => {
      await open(page, crowdedCommit(`r2-crowded-${scheme}`));
      await row(page, "Split the search into parts that each have one job and can be tested on their own").click();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      await page.getByTestId("details-toggle").click();
      await expect(page.getByTestId("body")).toBeVisible();
      await page.waitForTimeout(400); // the chevron has finished turning
      await page.locator("app-details-panel").screenshot({ path: shot("details-wrapped", scheme) });
    });

    test(`stash details and a comparison`, async ({ signedIn: page }) => {
      await open(page, createDemoRepository(sandbox, `r2-kinds-${scheme}`));
      await graph(page).locator('app-graph-row[data-kind="stash"]').click();
      await expect(page.getByTestId("full-hash")).toBeVisible();
      await page.locator("app-details-panel").screenshot({ path: shot("stash", scheme) });
      await row(page, "Prepare version 1.1").click();
      await row(page, "Add the settings page").click({ modifiers: ["ControlOrMeta"] });
      await expect(page.getByTestId("comparison-panel")).toBeVisible();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      await page.locator("app-details-panel").screenshot({ path: shot("comparison", scheme) });
    });

    test(`the smallest window with the details expanded`, async ({ openApp }) => {
      const page = await openApp(undefined, { viewport: { width: 800, height: 500 }, colorScheme: scheme });
      await open(page, crowdedCommit(`r2-small-${scheme}`));
      await row(page, "Split the search into parts that each have one job and can be tested on their own").click();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      await page.getByTestId("details-toggle").click();
      // For the picture: the chevron has finished turning.
      await page.waitForTimeout(400);
      await page.screenshot({ path: shot("small-details", scheme) });
    });
  });
}
