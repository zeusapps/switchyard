import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { afterReading, openShop, refocus, rowBadge, tabBadge } from "./agents";
import { expect, test } from "./app";
import { menuItem, sidebarRow, toolbar } from "./branches";
import { removal, worktreeRow } from "./removal";
import { Sandbox } from "./repository";
import { openWorkingTree, selectWorkingTree } from "./writing";

// The badge of agent sessions (step 9b). The backend's Bell Tower is the stand-in of the test helper, never the user's.
const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());
test.beforeEach(({ backend }) => backend.bellTower.install());
test.afterEach(({ backend }) => backend.bellTower.clear());

const tip = (page: Page) => page.getByTestId("agent-tip");

/** The test ids of the parts of a badge that have an animation. */
const moving = (badge: Locator) =>
  badge.evaluate((element) => [element, ...element.querySelectorAll("*")].filter((part) => getComputedStyle(part).animationName !== "none").map((part) => part.getAttribute("data-testid") ?? part.tagName));

test("without Bell Tower there is no badge and the questions are as before", async ({ backend, signedIn: page }) => {
  const { login } = await openShop(page, sandbox, "none");
  // The program's file is gone, so there is no Bell Tower, whatever its list file says.
  backend.bellTower.set([{ client: "codex", folder: login, name: "login fix", activity: "working" }]);
  backend.bellTower.uninstall();
  const answered = page.waitForResponse("**/api/agents/sessions");
  await refocus(page);
  expect(await (await answered).json()).toEqual({ worktrees: [] });
  await expect(worktreeRow(page, "none-fix-login")).toBeVisible();
  await expect(rowBadge(page, "none-fix-login")).toHaveCount(0);
  await expect(page.getByTestId("tab-agent")).toHaveCount(0);
  await worktreeRow(page, "none-fix-login").click({ button: "right" });
  await menuItem(page, "Remove worktree").click();
  await expect(removal(page).getByTestId("removal-confirm")).toBeVisible();
  await expect(removal(page).getByTestId("agent-line")).toHaveCount(0);
});

test("a working session and a waiting one get different badges, which name them, and go when the sessions end", async ({ backend, signedIn: page }) => {
  const { login, search } = await openShop(page, sandbox, "shop");
  await expect(page.getByTestId("worktree-agent")).toHaveCount(0);

  backend.bellTower.set([
    { client: "codex", folder: join(login, "src"), name: "login fix", activity: "working" },
    { client: "claude", folder: search, name: "ranking", activity: "idle", reason: "Permission" },
  ]);
  await afterReading(page, () => expect(rowBadge(page, "shop-fix-login")).toBeVisible({ timeout: 500 }));

  await expect(rowBadge(page, "shop-fix-login")).toHaveAttribute("data-look", "working");
  await expect(tabBadge(page, "shop-fix-login")).toHaveAttribute("data-look", "working");
  await expect(rowBadge(page, "shop-search")).toHaveAttribute("data-look", "waiting");
  await expect(tabBadge(page, "shop-search")).toHaveAttribute("data-look", "waiting");
  for (const badge of [rowBadge(page, "shop-search"), tabBadge(page, "shop-search")]) {
    await expect(badge.getByTestId("agent-waiting")).toBeVisible();
    // Nothing on a waiting badge moves.
    expect(await moving(badge)).toEqual([]);
  }
  for (const badge of [rowBadge(page, "shop-fix-login"), tabBadge(page, "shop-fix-login")]) {
    // The border goes around the picture, which keeps its size.
    const client = badge.getByTestId("agent-client");
    await expect(client).toHaveCSS("width", "20px");
    await expect(client).toHaveCSS("border-top-width", "2px");
    await expect(client).toHaveCSS("box-shadow", "none");
    await expect(client.locator("app-person-picture")).toHaveCSS("width", "16px");
    await expect(badge.getByTestId("agent-waiting")).toHaveCount(0);
    expect(await moving(badge)).toEqual(["agent-client"]);
  }
  await expect(rowBadge(page, "shop")).toHaveCount(0);
  await expect(page.getByTestId("tab-agent")).toHaveCount(2);

  await rowBadge(page, "shop-fix-login").hover();
  await expect(tip(page)).toHaveText("login fix (Codex): works");
  await page.mouse.move(600, 400);
  await expect(tip(page)).toHaveCount(0);
  // By keyboard: the badge takes the focus, and a screen reader gets the same words as its name.
  await tabBadge(page, "shop-search").focus();
  await expect(tip(page)).toHaveText("ranking (Claude Code): waits for a permission");
  await expect(tabBadge(page, "shop-search")).toHaveAccessibleName("An agent session is open here. ranking (Claude Code): waits for a permission");
  await page.keyboard.press("Escape");
  await expect(tip(page)).toHaveCount(0);

  // The sidebar's badges are reached with Tab from the tree.
  await page.locator('[role="tree"]').focus();
  await page.keyboard.press("Tab");
  await expect(rowBadge(page, "shop-fix-login")).toBeFocused();

  backend.bellTower.set([{ client: "claude", folder: search, name: "ranking", activity: "background work" }]);
  await afterReading(page, () => expect(rowBadge(page, "shop-fix-login")).toHaveCount(0, { timeout: 500 }));
  await expect(tabBadge(page, "shop-fix-login")).toHaveCount(0);
  await expect(rowBadge(page, "shop-search")).toHaveAttribute("data-look", "working");
});

test("a session that asks in the middle of its work has the waiting look", async ({ backend, signedIn: page }) => {
  const { login } = await openShop(page, sandbox, "asks");
  backend.bellTower.set([{ client: "claude", folder: login, name: "login fix", activity: "working", reason: "Question" }]);
  const badge = rowBadge(page, "asks-fix-login");
  await afterReading(page, () => expect(badge).toBeVisible({ timeout: 500 }));
  await expect(badge).toHaveAttribute("data-look", "waiting");
  await expect(badge.getByTestId("agent-waiting")).toBeVisible();
  await expect(badge).toHaveAccessibleName("An agent session is open here. login fix (Claude Code): waits for an answer");
  await badge.hover();
  await expect(tip(page)).toHaveText("login fix (Claude Code): waits for an answer");
});

test("a badge has one picture for each client, with the look of its own sessions", async ({ backend, signedIn: page }) => {
  const { login, search } = await openShop(page, sandbox, "clients");
  backend.bellTower.set([
    { client: "codex", folder: login, name: "login fix", activity: "idle" },
    { client: "claude", folder: login, name: "ranking", activity: "idle" },
    { client: "codex", folder: login, name: "tests", activity: "working" },
    { client: "other", folder: search, name: "elsewhere", activity: "working" },
  ]);
  await afterReading(page, () => expect(rowBadge(page, "clients-fix-login")).toBeVisible({ timeout: 500 }));

  for (const badge of [rowBadge(page, "clients-fix-login"), tabBadge(page, "clients-fix-login")]) {
    const clients = badge.getByTestId("agent-client");
    await expect(clients).toHaveCount(2);
    await expect(clients.nth(0)).toHaveAttribute("data-look", "open");
    await expect(clients.nth(0).getByTestId("agent-waiting")).toHaveCount(0);
    await expect(clients.nth(1)).toHaveAttribute("data-look", "working");
    await expect(clients.nth(1)).toHaveCSS("border-top-width", "2px");
    // The pictures are the built-in ones of the history, and they load.
    for (const [at, file] of ["claude.svg", "openai.svg"].entries()) {
      const picture = clients.nth(at).locator("img");
      await expect(picture).toHaveAttribute("src", `agent-pictures/${file}`);
      await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    }
  }
  const unknown = rowBadge(page, "clients-search").getByTestId("agent-client");
  await expect(unknown).toHaveAttribute("data-client", "other");
  await expect(unknown.getByTestId("agent-plain")).toBeVisible();
});

test("with reduced motion the border of a working badge stands still", async ({ openApp, backend }) => {
  const page = await openApp(undefined, { reducedMotion: "reduce" });
  const { login } = await openShop(page, sandbox, "still");
  backend.bellTower.set([{ client: "codex", folder: login, name: "login fix", activity: "working" }]);
  await afterReading(page, () => expect(rowBadge(page, "still-fix-login")).toBeVisible({ timeout: 500 }));
  for (const badge of [rowBadge(page, "still-fix-login"), tabBadge(page, "still-fix-login")]) {
    const client = badge.getByTestId("agent-client");
    await expect(client).toHaveCSS("border-top-width", "2px");
    await expect(client).toHaveCSS("background-image", /linear-gradient\(90deg/);
    expect(await moving(badge)).toEqual([]);
  }
});

test("a badge with the focus takes no keys from the app, but for the Escape that closes its text", async ({ backend, signedIn: page }) => {
  const { login } = await openShop(page, sandbox, "keys");
  backend.bellTower.set([{ client: "codex", folder: login, name: "login fix", activity: "working" }]);
  const badge = rowBadge(page, "keys-fix-login");
  await afterReading(page, () => expect(badge).toBeVisible({ timeout: 500 }));
  const search = page.getByTestId("search-input");

  await badge.click();
  // The click also switches to the worktree's tab, when the backend answers. A key pressed before that acts on the tab still on screen.
  await expect(page.locator('[data-testid="tab"][title$="keys-fix-login"]').getByRole("tab")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("graph").getByRole("option").first()).toBeVisible();
  // The badge that was clicked keeps the focus through the switch.
  await expect(badge).toBeFocused();
  for (const focused of [badge, tabBadge(page, "keys-fix-login")]) {
    await focused.focus();
    await expect(focused).toBeFocused();
    await page.keyboard.press("ControlOrMeta+f");
    await expect(search).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(search).toHaveCount(0);
  }

  // The first Escape closes the hover text of the badge and goes no further; without the text, Escape closes the diff as elsewhere.
  // The click on the badge opened its worktree, so the change is made there.
  writeFileSync(join(login, "src/login.ts"), "export const login = 2;\n");
  await selectWorkingTree(page);
  await page.getByTestId("file-entry").filter({ hasText: "login.ts" }).click();
  await expect(page.getByTestId("diff-view")).toBeVisible();
  await badge.focus();
  await expect(tip(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip(page)).toHaveCount(0);
  await expect(page.getByTestId("diff-view")).toBeVisible();
  await expect(badge).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("diff-view")).toHaveCount(0);
});

test("a session that starts while the app is in use gets its badge at the next regular read", async ({ backend, openApp }) => {
  const page = await openApp(async (p) => p.clock.install());
  const { login } = await openShop(page, sandbox, "pace");
  await expect(page.getByTestId("worktree-agent")).toHaveCount(0);

  backend.bellTower.set([{ client: "claude", folder: login, name: "login fix", activity: "working" }]);
  await expect(async () => {
    await page.clock.fastForward(60_000);
    await expect(rowBadge(page, "pace-fix-login")).toBeVisible({ timeout: 500 });
  }).toPass({ intervals: [500], timeout: 20_000 });
});

test("the question of Remove worktree says that an agent works there, with the same choices", async ({ backend, signedIn: page }) => {
  const { login } = await openShop(page, sandbox, "remove");
  const ask = async () => {
    await worktreeRow(page, "remove-fix-login").click({ button: "right" });
    await menuItem(page, "Remove worktree").click();
    await expect(removal(page).getByTestId("removal-confirm")).toBeVisible();
    return removal(page).getByRole("button").allTextContents();
  };

  backend.bellTower.set([{ client: "codex", folder: login, name: "login fix", activity: "idle", reason: "Done" }]);
  await afterReading(page, () => expect(rowBadge(page, "remove-fix-login")).toBeVisible({ timeout: 500 }));
  const choices = await ask();
  await expect(removal(page).getByTestId("agent-line")).toHaveCount(0);
  await page.keyboard.press("Escape");

  backend.bellTower.set([{ client: "codex", folder: login, name: "login fix", activity: "working" }]);
  await afterReading(page, () => expect(rowBadge(page, "remove-fix-login")).toHaveAttribute("data-look", "working", { timeout: 500 }));
  expect(await ask()).toEqual(choices);
  await expect(removal(page).getByTestId("agent-line")).toHaveText("An agent works here now: login fix (Codex).");
  await expect(removal(page).getByTestId("removal-cancel")).toBeFocused();
});

test("the question of Discard all says that an agent works there, and not for an open session", async ({ backend, signedIn: page }) => {
  const repo = sandbox.create("discard");
  repo.commitFiles("Start", { "notes.txt": "one\n" });
  repo.write("notes.txt", "two\n");
  await openWorkingTree(page, repo);
  const confirmation = page.getByTestId("confirmation");
  const ask = async () => {
    await page.getByTestId("discard-all").click();
    await expect(confirmation).toBeVisible();
    return confirmation.getByRole("button").allTextContents();
  };
  const badge = page.getByTestId("tab-agent");

  backend.bellTower.set([{ client: "claude", folder: repo.path, name: "notes", activity: "idle" }]);
  await afterReading(page, () => expect(badge).toBeVisible({ timeout: 500 }));
  const choices = await ask();
  await expect(confirmation.getByTestId("agent-line")).toHaveCount(0);
  await page.keyboard.press("Escape");

  backend.bellTower.set([{ client: "claude", folder: repo.path, name: "notes", activity: "working" }]);
  await afterReading(page, () => expect(badge).toHaveAttribute("data-look", "working", { timeout: 500 }));
  expect(await ask()).toEqual(choices);
  await expect(confirmation.getByTestId("agent-line")).toHaveText("An agent works here now: notes (Claude Code).");
  await expect(confirmation.getByTestId("confirmation-cancel")).toBeFocused();
});

test("a check-out and a stash run with no question where an agent works", async ({ backend, signedIn: page }) => {
  const repo = sandbox.create("acting");
  repo.commitFiles("Start", { "notes.txt": "one\n" });
  repo.git("branch", "other");
  await page.request.post("/api/repositories", { data: { path: repo.path } });
  backend.bellTower.set([{ client: "codex", folder: repo.path, name: "busy", activity: "working" }]);
  await afterReading(page, () => expect(page.getByTestId("tab-agent")).toBeVisible({ timeout: 500 }));

  await sidebarRow(page, "local", "other").dblclick();
  await expect.poll(() => repo.git("branch", "--show-current").trim()).toBe("other");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  repo.write("notes.txt", "two\n");
  await expect(toolbar(page, "stash")).not.toHaveAttribute("aria-disabled", "true");
  await toolbar(page, "stash").click();
  await expect(sidebarRow(page, "stash", "stash@{0}")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
