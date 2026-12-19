import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { Sandbox } from "./repository";
import { commitAll, openWorkingTree } from "./writing";

// The backend of these tests finds fake Claude Code and Codex programs first on its PATH (fake-clients.ts), so no real client runs.
const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const draftButton = (page: Page) => page.getByTestId("draft-button");

/** What the page does when the window comes back to the front: the window gets focus, or becomes visible again. */
const returns: Record<string, (page: Page) => Promise<void>> = {
  focus: (page) => page.evaluate(() => window.dispatchEvent(new Event("focus"))),
  visibility: (page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))),
};

for (const [client, name] of [["claude", "Claude Code"], ["codex", "Codex"]] as const) {
  for (const [event, comeBack] of Object.entries(returns)) {
    test(`Draft turns on without a restart after signing in to ${name}, when the window gets ${event === "focus" ? "focus" : "visible"} again`, async ({ backend, openApp, fake }) => {
      void backend;
      const page = await openApp(async (opened) => {
        // The page's clock stands still, so that the 10 seconds between two looks pass without waiting.
        await opened.clock.setFixedTime(new Date("2030-01-01T10:00:00Z"));
      });
      await page.request.put("/api/draft/client", { data: { client } });
      await page.request.put("/api/draft/instructions", { data: { text: "" } });
      fake.set({ [client]: { signedIn: false } });
      await page.request.get("/api/draft/clients?refresh=true");
      await page.reload();
      const repo = sandbox.create(`sign-in-${client}-${event}`);
      repo.write("greet.txt", "hello\n");
      commitAll(repo, "Add the greeting file");
      repo.write("greet.txt", "hello\nworld\n");
      repo.git("add", "--all");
      await openWorkingTree(page, repo);
      await expect(draftButton(page)).toBeDisabled();
      await expect(page.getByTestId("draft-reason")).toHaveText(`Sign in to ${name} by running ${client} in a terminal.`);

      // The user signs in in a terminal and comes back.
      fake.set({});
      await page.clock.setFixedTime(new Date("2030-01-01T10:00:11Z"));
      await comeBack(page);

      await expect(draftButton(page)).toBeEnabled();
      await page.request.put("/api/draft/client", { data: { client: null } });
    });
  }
}
