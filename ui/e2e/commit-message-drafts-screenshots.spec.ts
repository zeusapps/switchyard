import type { Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";
import { commitAll, openWorkingTree } from "./writing";

// Takes the review pictures of the commit box with drafts. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
const prefix = process.env["SWITCHYARD_SCREENSHOT_PREFIX"] ?? "commit-drafts";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

function staged(name: string): Repo {
  const repo = sandbox.create(name);
  repo.write("greet.txt", "hello\n");
  commitAll(repo, "Add the greeting file");
  repo.write("greet.txt", "hello\nworld\n");
  repo.git("add", "--all");
  return repo;
}

/** The folder paths that the page shows are hidden, because a sandbox folder lies below the home folder of whoever runs this. */
async function snap(page: Page, theme: string, name: string): Promise<void> {
  // For the picture: the transitions have ended.
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(folder!, `${prefix}-${name}-${theme}.png`), mask: [page.locator(".path")] });
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme, viewport: { width: 1200, height: 900 } });

    test.beforeEach(async ({ openApp, fake }) => {
      fake.set({});
      const page = await openApp();
      await page.request.put("/api/draft/client", { data: { client: null } });
      await page.request.put("/api/draft/instructions", { data: { text: "" } });
      await page.request.get("/api/draft/clients?refresh=true");
    });

    test("the states of the commit box", async ({ signedIn: page, fake }) => {
      const repo = staged(`shots-${scheme}`);
      await openWorkingTree(page, repo);
      const draft = page.getByTestId("draft-button");
      await expect(draft).toBeEnabled();
      await snap(page, scheme, "ready");

      fake.set({ claude: { delayMs: 8000 } });
      await draft.click();
      await expect(page.getByTestId("draft-cancel")).toBeVisible();
      await expect(page.getByRole("button", { name: "Raccoon switchman" })).toHaveAttribute("data-pose", "think");
      await snap(page, scheme, "running");
      await page.getByTestId("draft-cancel").click();

      fake.set({});
      await draft.click();
      await expect(page.getByTestId("commit-summary")).toHaveValue("Add a greeting");
      await expect(page.getByRole("button", { name: "Raccoon switchman" })).toHaveAttribute("data-pose", "ticket");
      await snap(page, scheme, "ticket");
      await expect(page.getByRole("button", { name: "Raccoon switchman" })).toHaveAttribute("data-pose", "resting");
      await snap(page, scheme, "filled");

      await draft.click();
      await expect(page.getByTestId("confirmation")).toBeVisible();
      await snap(page, scheme, "replace");
      await page.getByTestId("confirmation-cancel").click();

      await page.getByTestId("draft-settings-open").click();
      await expect(page.getByTestId("draft-client-note-claude")).toContainText("signed in");
      await page.getByTestId("draft-instructions-all").fill("Write the summary in the imperative mood.");
      await snap(page, scheme, "dialog");
      await page.keyboard.press("Escape");

      fake.set({ claude: { signedIn: false } });
      await page.getByTestId("commit-summary").fill("");
      await page.getByTestId("commit-description").fill("");
      // The backend still believes the client is signed in. The refusal of this draft makes the box look again.
      await draft.click();
      await expect(page.getByTestId("draft-reason")).toBeVisible();
      await snap(page, scheme, "unavailable");
    });

    test("a long draft grows the description", async ({ signedIn: page, fake }) => {
      await page.setViewportSize({ width: 1200, height: 700 });
      const repo = staged(`long-${scheme}`);
      const body = Array.from({ length: 60 }, (_, i) => `- Change ${i + 1}: a line that says what changed and why it changed`).join("\n");
      fake.set({ claude: { answer: `Add a greeting for the user\n\nDEP-42: the greeting file now says hello to the user.\n\n${body}` } });
      await openWorkingTree(page, repo);
      await page.getByTestId("draft-button").click();
      await expect(page.getByTestId("commit-summary")).toHaveValue("Add a greeting for the user");
      await expect(page.getByTestId("commit-button")).toBeInViewport();
      await snap(page, scheme, "long");
    });
  });
}
