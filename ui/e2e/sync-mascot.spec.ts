import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { Sandbox } from "./repository";
import { hook, openPlain, openWithRemote, pushFromElsewhere, sidebarRow, toolbar } from "./branches";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const mascot = (page: Page) => page.getByRole("button", { name: "Raccoon switchman" });

/** Records every pose that the mascot shows from now on, so that a short reaction cannot be missed. */
async function recordPoses(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { __poses: string[] }).__poses = seen;
    const look = () => {
      const pose = document.querySelector('[data-testid="mascot"]')?.getAttribute("data-pose");
      if (pose && seen[seen.length - 1] !== pose) seen.push(pose);
    };
    look();
    new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-pose"] });
  });
}

const poses = (page: Page) => page.evaluate(() => (window as unknown as { __poses: string[] }).__poses);

test.describe("the mascot during sync", () => {
  test("waves the green flag for a push that takes longer than a moment, and rests when it ends", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "mp-push", (r) => r.commit("Ahead", { file: "a.txt" }));
    hook(repo, "pre-push", "sleep 3");
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    await toolbar(page, "push").click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "push");
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting", { timeout: 15_000 });
  });

  test("does not change for a fetch that ends within 400 ms", async ({ openApp }) => {
    // Git on Windows needs more than 400 ms to start, so this fetch is answered and ended by the test, 100 ms apart.
    let live: import("@playwright/test").WebSocketRoute | undefined;
    const page = await openApp(async (p) => {
      await p.routeWebSocket(/\/api\/live/, (ws) => {
        live = ws;
        ws.connectToServer();
      });
      await p.route(/\/api\/repositories\/[^/]+\/sync$/, async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        const id = /repositories\/([^/]+)\/sync/.exec(route.request().url())![1];
        await route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ operationId: "quick" }) });
        setTimeout(() => live!.send(JSON.stringify({ type: 1, target: "SyncFinished", arguments: [{ id, operationId: "quick", kind: "fetch", outcome: "upToDate", message: "Already up to date.", remoteBranch: null, remoteHash: null }] }) + "\u001e"), 100);
      });
    });
    await openWithRemote(page, sandbox, "mp-quick");
    await recordPoses(page);
    await toolbar(page, "fetch").click();
    await expect(page.getByTestId("sync-note")).toHaveText("Already up to date.");
    // Proves that no pose follows: a network pose would start 400 ms after the click.
    await page.waitForTimeout(600);
    expect(await poses(page)).toEqual(["resting"]);
  });

  test("swings only the lantern for a slow fetch", async ({ signedIn: page }) => {
    // Set before the app opens the repository: a read of the app at the moment git replaces the configuration file fails on Windows,
    // and the red signal of that failure then outranks the lantern.
    await openWithRemote(page, sandbox, "mp-fetch", (repo) => repo.git("config", "remote.origin.uploadpack", "sleep 3 && exec git-upload-pack"));
    await recordPoses(page);
    await toolbar(page, "fetch").click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "reading");
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting", { timeout: 15_000 });
    expect(await poses(page)).not.toContain("push");
  });

  test("holds the red signal after a rejected push until the notice is dismissed", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "mp-rejected");
    pushFromElsewhere(repo, sandbox, "mp-rejected-sam");
    repo.commit("Mine", { file: "mine.txt" });
    await toolbar(page, "push").click();
    await expect(page.getByTestId("repo-notice")).toHaveAttribute("data-kind", "rejected");
    await expect(mascot(page)).toHaveAttribute("data-pose", "problem");
    await page.getByTestId("repo-notice-dismiss").click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
  });

  test("plays the crate once for a stash and for a pop, and then rests", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "mp-crate", (r) => r.write("notes.txt", "changed\n"));
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    await recordPoses(page);
    await toolbar(page, "stash").click();
    await expect(sidebarRow(page, "stash", "stash@{0}")).toBeVisible();
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    expect(await poses(page)).toEqual(["resting", "crate", "resting"]);
    await toolbar(page, "pop").click();
    await expect(sidebarRow(page, "stash", "stash@{0}")).toHaveCount(0);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    expect(await poses(page)).toEqual(["resting", "crate", "resting", "crate", "resting"]);
  });

  test("plays nothing for dropping a stash or deleting a branch", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "mp-quiet", (r) => {
      r.write("notes.txt", "changed\n");
      r.stash("one");
      r.git("branch", "merged", "HEAD~1");
    });
    await expect(sidebarRow(page, "stash", "stash@{0}")).toBeVisible();
    await recordPoses(page);
    await sidebarRow(page, "stash", "stash@{0}").click({ button: "right" });
    await page.getByRole("menuitem", { name: "Drop", exact: true }).click();
    await page.getByTestId("confirmation-confirm").click();
    await expect(sidebarRow(page, "stash", "stash@{0}")).toHaveCount(0);
    await sidebarRow(page, "local", "merged").click({ button: "right" });
    await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
    await expect(sidebarRow(page, "local", "merged")).toHaveCount(0);
    expect(await poses(page)).toEqual(["resting"]);
  });
});

test.describe("calm mode and reduced motion", () => {
  test("calm mode keeps the push pose still and plays no crate", async ({ openApp }) => {
    const page = await openApp();
    await page.request.put("/api/preferences", { data: { theme: "system", lightTheme: "switchyard", darkTheme: "switchyard", calmMode: true, sidebarWidth: 280, detailsWidth: 360, labelsWidth: 220, fileListMode: "path", diffLayout: "unified", ignoreWhitespace: false, markdownView: "rendered" } });
    await page.reload();
    const repo = await openWithRemote(page, sandbox, "mp-calm", (r) => {
      r.commit("Ahead", { file: "a.txt" });
      r.write("notes.txt", "changed\n");
    });
    hook(repo, "pre-push", "sleep 3");
    await recordPoses(page);
    await toolbar(page, "stash").click();
    await expect(sidebarRow(page, "stash", "stash@{0}")).toBeVisible();
    await toolbar(page, "push").click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "push");
    await expect(mascot(page).locator("svg")).toHaveClass(/still/);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting", { timeout: 15_000 });
    expect(await poses(page)).not.toContain("crate");
  });

  test("reduced motion stops the flag from waving", async ({ openApp }) => {
    const page = await openApp();
    await page.emulateMedia({ reducedMotion: "reduce" });
    const repo = await openWithRemote(page, sandbox, "mp-reduced", (r) => r.commit("Ahead", { file: "a.txt" }));
    hook(repo, "pre-push", "sleep 3");
    await toolbar(page, "push").click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "push");
    await expect(mascot(page).locator(".sy-wave")).toHaveCSS("animation-name", "none");
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting", { timeout: 15_000 });
  });

  test("the flag waves when motion is allowed", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "mp-wave", (r) => r.commit("Ahead", { file: "a.txt" }));
    hook(repo, "pre-push", "sleep 3");
    await toolbar(page, "push").click();
    await expect(mascot(page).locator(".sy-wave")).toHaveCSS("animation-name", /wave$/);
  });
});
