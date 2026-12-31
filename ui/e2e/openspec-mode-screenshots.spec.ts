import type { Page } from "@playwright/test";
import { utimesSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { sidebarRow } from "./branches";
import { addWorktree } from "./removal";
import { Repo, Sandbox } from "./repository";
import { graph, openRepo, selectWorkingTree } from "./writing";

// Takes the review pictures of step 10f: the mode in a worktree with its change open, the mode in a checkout with no change of its
// own, a plan opened from the mode, and the modes with their keys in the narrowest panel, in both themes. It writes nothing unless
// SWITCHYARD_SCREENSHOT_DIR names a folder. Everything shown is made here; no view of these shows a full path.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const lines = (...all: string[]) => `${all.join("\n")}\n`;
const tasks = (...sections: [heading: string, done: number, open: number][]) =>
  sections.map(([heading, done, open]) => `## ${heading}\n\n${"- [x] A finished task\n".repeat(done)}${"- [ ] An open task\n".repeat(open)}`).join("\n");
const proposal = (title: string) => lines(`# ${title}`, "", "## Why", "", "A search is typed again on every visit.");

const PLAN = lines(
  "# Saved searches",
  "",
  "## Why",
  "",
  "A search is typed again on **every visit**. People want to keep the ones that they use.",
  "",
  "## What changes",
  "",
  "- A button keeps the current search under a name.",
  "- The sidebar lists the saved searches.",
  "- A saved search runs with one click.",
  "",
  "## Open points",
  "",
  "| Question | Answer |",
  "| --- | --- |",
  "| Is a search shared with others? | No, each person has their own. |",
  "| How many can be kept? | Twenty. |",
);

/** A shop with plans: two commits on main, and a worktree for the ticket DEP-123 with its own change under way. */
function shop(name: string): { main: Repo; worktree: Repo } {
  const main = sandbox.create(name);
  main.commitFiles("Start the shop", { "readme.md": "A small shop.\n", "src/search.ts": "export const search = 1;\n" });
  main.commitFiles("Plan the next changes", {
    "openspec/specs/search/spec.md": "# Search\n",
    "openspec/specs/cart/spec.md": "# Cart\n",
    "openspec/changes/dep-123/proposal.md": PLAN,
    "openspec/changes/dep-123/design.md": "# Design\n",
    "openspec/changes/dep-123/specs/search/spec.md": "# Search\n",
    "openspec/changes/dep-123/tasks.md": tasks(["1. Storage", 3, 1], ["2. Sidebar", 0, 4]),
    "openspec/changes/dep-123/reports/ledger.md": lines("Ledger format: 1", "", "## Now", "", "- Stage: Gate A", "- Waiting for the user: the approval of the plan"),
    "openspec/changes/gift-cards/proposal.md": proposal("Gift cards"),
    "openspec/changes/gift-cards/tasks.md": tasks(["1. Cards", 6, 6]),
    "openspec/changes/faster-checkout/proposal.md": proposal("Faster checkout"),
    "openspec/changes/faster-checkout/tasks.md": tasks(["1. Measure", 5, 0]),
    "openspec/changes/new-receipts/proposal.md": proposal("New receipts"),
    "openspec/changes/archive/first-cart/proposal.md": proposal("First cart"),
  });
  for (const [change, day] of [["gift-cards", 12], ["new-receipts", 11], ["faster-checkout", 9], ["dep-123", 8]] as const) {
    for (const file of ["proposal.md", "design.md", "tasks.md", "reports/ledger.md"]) {
      const path = join(main.path, "openspec", "changes", change, file);
      try {
        utimesSync(path, new Date(Date.UTC(2026, 9, day)), new Date(Date.UTC(2026, 9, day)));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
  }
  const worktree = new Repo(addWorktree(sandbox, main, "DEP-123-saved-searches"), () => 0);
  // Work under way in the worktree: two tasks more are checked, and there is a new file.
  worktree.write("openspec/changes/dep-123/tasks.md", tasks(["1. Storage", 4, 0], ["2. Sidebar", 1, 3]));
  worktree.write("src/saved-searches.ts", "export const saved = [];\n");
  return { main, worktree };
}

const list = (page: Page) => page.getByTestId("openspec-list");
const row = (page: Page, path: string) => list(page).locator(`.row[data-path="${path}"]`);

/** Waits until the sidebar, the commit and the list are read. */
async function read(page: Page): Promise<void> {
  await expect(sidebarRow(page, "local", "main")).toBeVisible();
  await expect(page.getByTestId("subject")).toHaveText("Plan the next changes");
  await expect(row(page, "changes/gift-cards")).toBeVisible();
}

for (const kind of ["light", "dark"] as const) {
  test(`step 10f pictures in the ${kind} theme`, async ({ openApp }) => {
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard", authorPictures: false, detailsWidth: 420 } });
      },
      { colorScheme: kind },
    );
    const shot = (name: string) => page.screenshot({ path: join(folder!, `step10f-${name}-${kind}.png`) });
    const { main, worktree } = shop(`shop-${kind}`);

    await openRepo(page, worktree);
    await expect(graph(page).getByText("Plan the next changes", { exact: true })).toBeVisible();
    await selectWorkingTree(page);
    await page.getByTestId("mode-openspec").click();
    await expect(row(page, "changes/dep-123/tasks.md").locator("app-file-status-badge")).toHaveCount(1);
    await expect(row(page, "changes/dep-123").getByTestId("openspec-progress")).toHaveText("5 of 8");
    await expect(page.getByTestId("openspec-status")).toContainText("Gate A");
    await page.getByTestId("openspec-others").click();
    await expect(row(page, "changes/gift-cards")).toBeVisible();
    await shot("worktree-change-open");

    await row(page, "changes/dep-123/proposal.md").click();
    await expect(page.getByTestId("markdown-document")).toContainText("Open points");
    await shot("plan-document");

    // The main checkout, on main, which has no change of its own.
    await openRepo(page, main);
    await expect(page.getByTestId("tab")).toHaveCount(2);
    await graph(page).getByText("Plan the next changes", { exact: true }).click();
    await expect(page.getByTestId("mode-openspec")).toHaveAttribute("aria-pressed", "true");
    await read(page);
    await shot("checkout-without-own-change");

    await page.request.put("/api/preferences", { data: { detailsWidth: 260 } });
    await page.reload();
    await graph(page).getByText("Plan the next changes", { exact: true }).click();
    await read(page);
    await shot("narrow-panel-keys");
  });
}
