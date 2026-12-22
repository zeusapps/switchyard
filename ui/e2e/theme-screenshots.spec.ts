import type { Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox, createDemoRepository } from "./repository";

// Takes the review pictures of the color themes: the graph with details, a code diff and rendered Markdown, for the themes that the
// design names. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder, so a normal run leaves the repository alone.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
const prefix = process.env["SWITCHYARD_SCREENSHOT_PREFIX"] ?? "dev-003";
const layout = process.env["SWITCHYARD_SCREENSHOT_LAYOUT"] ?? "unified";

const themes = [
  { id: "dark-plus", kind: "dark" },
  { id: "light-plus", kind: "light" },
  { id: "one-dark-pro", kind: "dark" },
  { id: "dracula", kind: "dark" },
  { id: "nord", kind: "dark" },
  { id: "solarized-light", kind: "light" },
  { id: "catppuccin-latte", kind: "light" },
  { id: "github-dark-high-contrast", kind: "dark" },
] as const;

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const row = (page: Page, subject: string) => page.getByTestId("graph").locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const shot = (id: string, view: string) => join(folder!, `${prefix}-${id}-${view}.png`);

function reviewedCommit(name: string): Repo {
  const repo = sandbox.create(name);
  repo.write(
    "src/search/matcher.ts",
    [
      "import { Rule } from './rule';",
      "",
      "// Rules run in order; the first one that matches wins.",
      "export const rules: Rule[] = [];",
      "",
      "/** Returns the rank of a commit for the words that were typed. */",
      "export function rank(words: string[], subject: string): number {",
      "  let best = 0; // zero means no match",
      "  for (const word of words) {",
      "    if (subject.startsWith(word)) best = Math.max(best, 3);",
      "    else if (subject.includes(` ${word}`)) best = Math.max(best, 2);",
      "  }",
      "  return best;",
      "}",
      "",
      ...Array.from({ length: 12 }, (_, line) => `export const limit${line} = ${line}; // keep in step with the sidebar`),
      "",
    ].join("\n"),
  );
  repo.write("docs/search.md", "# Search\n\nThe search looks at the **message**.\n\n- Subject\n- Body\n\n```ts\nconst found = [];\n```\n\n| Word | Rank |\n| --- | --- |\n| start | 3 |\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start the search");
  repo.write(
    "src/search/matcher.ts",
    [
      "import { Rule } from './rule';",
      "",
      "// Rules run in order; the first one that matches wins.",
      "export const rules: Rule[] = [];",
      "",
      "/** Returns the rank of a commit for the words that were typed. */",
      "export function rank(words: string[], subject: string, author = ''): number {",
      "  let best = 0; // zero means no match",
      "  for (const word of words) {",
      "    if (subject.startsWith(word)) best = Math.max(best, 4);",
      "    else if (subject.includes(` ${word}`)) best = Math.max(best, 2);",
      "    else if (author.toLowerCase().includes(word)) best = Math.max(best, 1);",
      "  }",
      "  return best;",
      "}",
      "",
      ...Array.from({ length: 12 }, (_, line) => `export const limit${line} = ${line}; // keep in step with the sidebar`),
      "",
    ].join("\n"),
  );
  repo.write(
    "docs/search.md",
    "# Search\n\nThe search looks at the **message**, the author and the `hash`.\n\n- Subject\n- Body\n- Trailers\n\n```ts\nconst found = [\"hash\"];\n```\n\n> Matches are marked in the list.\n\n| Word | Rank |\n| --- | --- |\n| start | 4 |\n| author | 1 |\n",
  );
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Find commits by author and hash in the search box", "--message", "Matches are ranked by where the words are found.\n\nCo-Authored-By: Sam Sample <sam@example.test>");
  return repo;
}

for (const theme of themes) {
  test.describe(theme.id, () => {
    test.use({ colorScheme: theme.kind });

    test(`pictures of ${theme.id}`, async ({ openApp }) => {
      test.setTimeout(120_000);
      const page = await openApp(async (page) => {
        await page.context().request.put("/api/preferences", {
          data: { theme: theme.kind, [theme.kind === "dark" ? "darkTheme" : "lightTheme"]: theme.id, diffLayout: layout },
        });
      });
      await expect(page.getByTestId("status")).toHaveText("Connected");
      await page.request.post("/api/repositories", { data: { path: createDemoRepository(sandbox, `shots-demo-${theme.id}`).path } });
      await row(page, "Merge the login branch").click();
      await expect(page.getByTestId("file-entry").first()).toBeVisible();
      await page.getByTestId("details-toggle").click();
      // For the picture: the chevron and the panels have finished moving.
      await page.waitForTimeout(400);
      await page.screenshot({ path: shot(theme.id, "graph") });

      await page.request.post("/api/repositories", { data: { path: reviewedCommit(`shots-review-${theme.id}`).path } });
      await row(page, "Find commits by author and hash in the search box").click();
      await page.getByTestId("file-name").getByText("matcher.ts", { exact: true }).click();
      await expect(page.getByTestId("diff-row").first()).toBeVisible();
      await expect(page.getByTestId("diff-line").filter({ hasText: "zero means no match" }).first().locator(".token").first()).toHaveAttribute("style", /--token-(light|dark): #/);
      await page.screenshot({ path: shot(theme.id, layout === "unified" ? "diff" : "split") });
      await page.getByTestId(layout === "unified" ? "layout-side-by-side" : "layout-unified").click();
      await expect(page.getByTestId("diff-view")).toHaveAttribute("data-layout", layout === "unified" ? "sideBySide" : "unified");
      await page.screenshot({ path: shot(theme.id, layout === "unified" ? "split" : "diff") });

      await page.getByTestId("close-diff").click();
      await page.getByTestId("file-name").getByText("search.md", { exact: true }).click();
      await expect(page.getByTestId("markdown-document")).toBeVisible();
      await page.screenshot({ path: shot(theme.id, "markdown") });
    });
  });
}
