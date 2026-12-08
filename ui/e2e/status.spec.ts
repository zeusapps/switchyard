import type { Page, WebSocketRoute } from "@playwright/test";
import { test, expect } from "./app";

const missing = { found: false, version: null, problem: "git was not found on this computer" };

test("without git the main view explains it and Check again shows progress and works without a restart", async ({ openApp }) => {
  let release!: () => void;
  const gate = new Promise<void>((done) => (release = done));
  let checks = 0;
  const page = await openApp(async (page) => {
    await page.route("**/api/git", async (route) => {
      checks++;
      if (checks === 1) return route.fulfill({ json: missing });
      if (checks === 2) {
        await gate;
        return route.fulfill({ json: missing });
      }
      return route.continue(); // the real backend, with the installed git
    });
  });

  await expect(page.getByRole("heading", { name: "Git is required" })).toBeVisible();
  await expect(page.getByTestId("git-version")).toHaveText("Git not found");
  await expect(page.getByTestId("status")).toHaveText("Connected");

  await page.getByTestId("check-again").click();
  await expect(page.getByTestId("check-again")).toBeDisabled();
  await expect(page.getByTestId("check-again")).toContainText("Checking");
  release();
  await expect(page.getByText("Git was still not found.")).toBeVisible();

  await page.getByTestId("check-again").click();
  await expect(page.getByRole("heading", { name: "No repository open" })).toBeVisible();
  await expect(page.getByTestId("git-version")).toContainText(/Git \d+\.\d+/);
});

test("a failing git check does not stop the live connection", async ({ openApp }) => {
  const page = await openApp(async (page) => {
    await page.route("**/api/git", (route) => route.fulfill({ status: 500 }));
  });

  await expect(page.getByTestId("status")).toHaveText("Connected");
  await expect(page.getByRole("heading", { name: "Git could not be checked" })).toBeVisible();
});

/** Lets the page's live connection through to the real backend until `drop` is called; new attempts then fail until `restore`. */
function controlLiveConnection(page: Page) {
  const open: WebSocketRoute[] = [];
  let blocked = false;
  const ready = page.routeWebSocket(/\/api\/live/, (route) => {
    if (blocked) return void route.close();
    route.connectToServer();
    open.push(route);
  });
  return {
    ready,
    drop: async () => {
      blocked = true;
      await Promise.all(open.splice(0).map((route) => route.close()));
    },
    restore: () => void (blocked = false),
  };
}

test("a lost connection is shown, the interface reconnects by itself and refreshes its state", async ({ openApp }) => {
  let gitChecks = 0;
  const live = { current: undefined as ReturnType<typeof controlLiveConnection> | undefined };
  const page = await openApp(async (page) => {
    await page.route("**/api/git", (route) => {
      gitChecks++;
      return route.continue();
    });
    live.current = controlLiveConnection(page);
    await live.current.ready;
  });
  await expect(page.getByTestId("status")).toHaveText("Connected");
  expect(gitChecks).toBe(1);

  await live.current!.drop();
  await expect(page.getByTestId("status")).toContainText("Connection lost");

  live.current!.restore();
  await expect(page.getByTestId("status")).toHaveText("Connected", { timeout: 30_000 });
  await expect.poll(() => gitChecks).toBe(2);
});
