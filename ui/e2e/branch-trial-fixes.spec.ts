import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { Sandbox, git } from "./repository";
import { graphLabel, menuItem, notice, openPlain, openWithRemote, prompt, pushFromElsewhere, remoteOf, sidebarRow, toolbar } from "./branches";

// Build 10 of step 8: the trial's findings TRIAL-004 to TRIAL-007.
const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const confirmation = (page: Page) => page.getByTestId("confirmation");
const graphRow = (page: Page, subject: string) => page.getByTestId("graph").locator("app-graph-row").filter({ hasText: subject });

/** A repository whose `feature/x` is checked out, has one commit of its own and tracks `origin/develop`. */
const trackingDevelop = (page: Page, name: string) =>
  openWithRemote(page, sandbox, name, (r) => {
    r.git("push", "--quiet", "origin", "main:develop");
    r.git("switch", "--quiet", "-c", "feature/x");
    r.git("branch", "--quiet", "--set-upstream-to=origin/develop");
    r.commit("Feature work", { file: "feature.txt" });
  });

test.describe("a branch that tracks a branch of another name (TRIAL-004)", () => {
  test("shows a warning mark with the upstream's name in the sidebar and on the graph label, and none for a same-named upstream", async ({ signedIn: page }) => {
    await trackingDevelop(page, "up-mark");
    const badge = sidebarRow(page, "local", "feature/x").getByTestId("other-upstream");
    await expect(badge).toContainText("origin/develop");
    await expect(badge).toHaveAttribute("title", "Tracks origin/develop, a branch of another name");
    await expect(sidebarRow(page, "local", "main").getByTestId("other-upstream")).toHaveCount(0);
    const mark = graphLabel(page, "feature/x").getByTestId("label-other-upstream");
    await expect(mark).toHaveAttribute("aria-label", "tracks origin/develop, a branch of another name");
    await expect(graphLabel(page, "feature/x")).toHaveAttribute("title", /tracks origin\/develop, a branch of another name/);
    await expect(graphLabel(page, "main").getByTestId("label-other-upstream")).toHaveCount(0);
  });

  test("the toolbar's Push asks first, and Cancel pushes nothing", async ({ signedIn: page }) => {
    const repo = await trackingDevelop(page, "up-cancel");
    const develop = git(remoteOf(repo), ["rev-parse", "develop"]).trim();
    await toolbar(page, "push").click();
    await expect(confirmation(page).getByRole("heading")).toHaveText("Push to a branch of another name?");
    await expect(confirmation(page)).toContainText("feature/x tracks origin/develop, a branch of another name.");
    await expect(page.getByTestId("confirmation-confirm")).toHaveText("Push to new origin/feature/x");
    await expect(page.getByTestId("confirmation-alternate")).toHaveText("Push to origin/develop");
    await expect(page.getByTestId("confirmation-cancel")).toBeFocused();
    await page.getByTestId("confirmation-cancel").click();
    await expect(confirmation(page)).toBeHidden();
    await expect(page.getByTestId("sync-status")).toHaveCount(0);
    expect(git(remoteOf(repo), ["rev-parse", "develop"]).trim()).toBe(develop);
    expect(git(remoteOf(repo), ["branch", "--list", "feature/x"]).trim()).toBe("");
  });

  test("the choice to push to a new branch creates origin/feature/x and tracks it from then on, also from the menu", async ({ signedIn: page }) => {
    const repo = await trackingDevelop(page, "up-new");
    const develop = git(remoteOf(repo), ["rev-parse", "develop"]).trim();
    await graphLabel(page, "feature/x").click({ button: "right" });
    await menuItem(page, "Push").click();
    await expect(confirmation(page)).toBeVisible();
    await page.getByTestId("confirmation-confirm").click();
    await expect(sidebarRow(page, "remote-branch", "origin/feature/x")).toBeVisible();
    expect(git(remoteOf(repo), ["rev-parse", "feature/x"]).trim()).toBe(repo.git("rev-parse", "HEAD").trim());
    expect(git(remoteOf(repo), ["rev-parse", "develop"]).trim()).toBe(develop);
    expect(repo.git("rev-parse", "--abbrev-ref", "feature/x@{upstream}").trim()).toBe("origin/feature/x");
    await expect(sidebarRow(page, "local", "feature/x").getByTestId("other-upstream")).toHaveCount(0);
  });

});

test.describe("the groups in the prompt for a branch name (TRIAL-005)", () => {
  const withGroups = (page: Page, name: string) =>
    openWithRemote(page, sandbox, name, (r) => {
      for (const branch of ["feature/a", "feature/b", "bugfix/c"]) r.git("branch", branch);
      r.git("push", "--quiet", "origin", "main:feature/d", "main:release/1");
    });

  test("shows the groups of local and remote names, most common first, and a click inserts one", async ({ signedIn: page }) => {
    await withGroups(page, "gr-chips");
    await toolbar(page, "branch").click();
    await expect(page.getByTestId("prompt-group")).toHaveText(["feature/", "bugfix/", "release/"]);
    await expect(page.getByTestId("prompt-groups")).toHaveAttribute("aria-label", "Branch name groups of this repository");
    await page.getByTestId("prompt-group").filter({ hasText: "bugfix/" }).click();
    await expect(page.getByTestId("prompt-name")).toHaveValue("bugfix/");
    await expect(page.getByTestId("prompt-name")).toBeFocused();
    await page.keyboard.type("login");
    await page.getByTestId("prompt-group").filter({ hasText: "feature/" }).click();
    await expect(page.getByTestId("prompt-name")).toHaveValue("feature/login");
  });

  test("offers the first matching group while typing, and Tab or Right takes it", async ({ signedIn: page }) => {
    await withGroups(page, "gr-complete");
    await toolbar(page, "branch").click();
    await page.getByTestId("prompt-name").pressSequentially("bu");
    await expect(page.getByTestId("prompt-ghost")).toHaveText("bugfix/");
    await expect(page.getByTestId("prompt-completion")).toHaveText("Press Tab to complete bugfix/");
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("prompt-name")).toHaveValue("bugfix/");
    await expect(page.getByTestId("prompt-name")).toBeFocused();
    await expect(page.getByTestId("prompt-ghost")).toHaveCount(0);
    await page.getByTestId("prompt-name").fill("fe");
    await expect(page.getByTestId("prompt-ghost")).toHaveText("feature/");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("prompt-name")).toHaveValue("feature/");
    await page.getByTestId("prompt-name").fill("zz");
    await expect(page.getByTestId("prompt-ghost")).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("prompt-group").first()).toBeFocused();
  });

  test("shows no groups when no branch name has one", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "gr-none", (r) => r.git("branch", "other"));
    await toolbar(page, "branch").click();
    await expect(prompt(page)).toBeVisible();
    await expect(page.getByTestId("prompt-group")).toHaveCount(0);
    await page.getByTestId("prompt-name").pressSequentially("o");
    await expect(page.getByTestId("prompt-ghost")).toHaveCount(0);
  });
});

test.describe("the response to a checkout (TRIAL-006)", () => {
  test("a double-click on the dot of a commit with one branch checks it out, says so and lights the label", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "dot-one", (r) => r.git("branch", "other", "HEAD~1"));
    await graphRow(page, "First commit").getByTestId("node").dblclick();
    await expect(sidebarRow(page, "local", "other")).toHaveAttribute("aria-current", "true");
    expect(repo.git("branch", "--show-current").trim()).toBe("other");
    await expect(page.getByTestId("sync-note")).toHaveText("Checked out other");
    await expect(graphLabel(page, "other")).toHaveClass(/flash/);
    await expect(page.getByTestId("sync-note")).toBeHidden({ timeout: 10_000 });
    await expect(graphLabel(page, "other")).not.toHaveClass(/flash/);
  });

  test("with several branches on the commit it opens the menu to choose from, and with none nothing happens", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "dot-many", (r) => {
      r.git("branch", "alpha", "HEAD~1");
      r.git("branch", "beta", "HEAD~1");
    });
    await graphRow(page, "First commit").getByTestId("node").dblclick();
    await expect(menuItem(page, "Check out alpha")).toBeVisible();
    await expect(menuItem(page, "Check out beta")).toBeVisible();
    expect(repo.git("branch", "--show-current").trim()).toBe("main");
    await menuItem(page, "Check out beta").click();
    await expect(page.getByTestId("sync-note")).toHaveText("Checked out beta");
    expect(repo.git("branch", "--show-current").trim()).toBe("beta");
    // "Second commit" holds main, so it would check main out. "Beyond" has a commit above it on beta and no branch of its own.
    repo.commit("Beyond", { file: "beyond.txt" });
    repo.commit("Top", { file: "top.txt" });
    await expect(graphRow(page, "Top")).toBeVisible();
    await expect(graphRow(page, "Beyond")).toBeVisible();
    await graphRow(page, "Beyond").getByTestId("node").dblclick();
    await expect(page.getByRole("menu")).toHaveCount(0);
    expect(repo.git("branch", "--show-current").trim()).toBe("beta");
  });

  test("every route says it: a double-click on the label and on the sidebar row", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "dot-routes", (r) => {
      r.git("branch", "one", "HEAD~1");
      r.git("branch", "two", "HEAD~1");
    });
    await graphLabel(page, "one").dblclick();
    await expect(page.getByTestId("sync-note")).toHaveText("Checked out one");
    await sidebarRow(page, "local", "two").dblclick();
    await expect(page.getByTestId("sync-note")).toHaveText("Checked out two");
    await expect(graphLabel(page, "two")).toHaveClass(/flash/);
  });

  test("the highlight does not move with reduced motion", async ({ signedIn: page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPlain(page, sandbox, "dot-still", (r) => r.git("branch", "other", "HEAD~1"));
    await graphLabel(page, "other").dblclick();
    await expect(graphLabel(page, "other")).toHaveClass(/flash/);
    expect(await graphLabel(page, "other").evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
  });
});

test.describe("the drop-stash question (TRIAL-007)", () => {
  test("shows the stash's own message and its file, and one file will be lost", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "dr-one", (r) => {
      r.write("notes.txt", "changed\n");
      r.stash("half-done login");
    });
    await sidebarRow(page, "stash", "stash@{0}").click({ button: "right" });
    await menuItem(page, "Drop").click();
    await expect(confirmation(page).getByRole("heading")).toHaveText("Drop this stash?");
    await expect(confirmation(page)).toContainText("On main: half-done login");
    await expect(confirmation(page)).not.toContainText("stash@{0}");
    await expect(page.getByTestId("confirmation-items").locator("li")).toHaveText(["notes.txt"]);
    await expect(confirmation(page)).toContainText("This file will be lost.");
  });

  test("drops the stash without the hash in the message of the work-in-progress kind", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "dr-wip", (r) => {
      r.write("notes.txt", "changed\n");
      r.git("stash", "push");
    });
    await sidebarRow(page, "stash", "stash@{0}").click({ button: "right" });
    await menuItem(page, "Drop").click();
    await expect(confirmation(page)).toContainText(/WIP on main: Second commit/);
    await expect(confirmation(page)).not.toContainText(/[0-9a-f]{7} /);
  });
});

// Build 11: the push question's buttons and the force push after a rejected push to a new branch (ANALYSIS-161, ANALYSIS-167, PM-008).
const LONG_NAME = `feature/${"a-very-long-branch-name-that-fills-the-footer-x".padEnd(49, "x").slice(0, 49)}`;

/** `feature/x`-like branch `name` tracks `origin/develop`; `origin/<name>` is on the remote, and the repository has fetched it when `fetched`. */
const trackingDevelopWithRemoteTwin = (page: Page, name: string, branch: string, options: { diverged: boolean; fetched: boolean }) =>
  openWithRemote(page, sandbox, name, (r) => {
    r.git("push", "--quiet", "origin", `main:develop`, `main:${branch}`);
    if (options.diverged) pushFromElsewhere(r, sandbox, `${name}-colleague`, branch);
    r.git("switch", "--quiet", "-c", branch);
    r.git("branch", "--quiet", "--set-upstream-to=origin/develop");
    r.commit("Feature work", { file: "feature.txt" });
    // A push updates the tracking branch, so a repository that has not seen the remote branch has it taken away again.
    if (options.fetched) r.git("fetch", "--quiet");
    else r.git("update-ref", "-d", `refs/remotes/origin/${branch}`);
  });

const colorOf = (page: Page, id: string) => page.getByTestId(id).evaluate((element) => getComputedStyle(element).color);

/** The same-named push (confirming) has the primary look and the other-named push the danger look, whatever their places (PM-009). */
async function expectPushLooks(page: Page): Promise<void> {
  const [confirm, alternate] = await Promise.all([colorOf(page, "confirmation-confirm"), colorOf(page, "confirmation-alternate")]);
  const probe = await page.evaluate(() => {
    const read = (name: string) => {
      const element = document.createElement("span");
      element.style.color = `var(${name})`;
      document.body.append(element);
      const color = getComputedStyle(element).color;
      element.remove();
      return color;
    };
    return { accent: read("--accent"), danger: read("--danger") };
  });
  expect(confirm).toBe(probe.accent);
  expect(alternate).toBe(probe.danger);
}

/** Every button of the question lies inside the dialog and the window. */
async function expectFooterInside(page: Page): Promise<void> {
  const dialogBox = (await page.locator("dialog[open]").boundingBox())!;
  const size = page.viewportSize()!;
  expect(dialogBox.x).toBeGreaterThanOrEqual(0);
  expect(dialogBox.x + dialogBox.width).toBeLessThanOrEqual(size.width);
  for (const id of ["confirmation-cancel", "confirmation-alternate", "confirmation-confirm"]) {
    const box = (await page.getByTestId(id).boundingBox())!;
    expect(box.x, id).toBeGreaterThanOrEqual(dialogBox.x - 0.5);
    expect(box.x + box.width, id).toBeLessThanOrEqual(dialogBox.x + dialogBox.width + 0.5);
  }
}

test.describe("the push to a branch of another name, Build 11", () => {
  test("after a rejected push to a new branch, Force push names that branch, offers no Pull and moves only it (QA-171)", async ({ signedIn: page }) => {
    const repo = await trackingDevelopWithRemoteTwin(page, "b4", "feature/x", { diverged: true, fetched: false });
    const develop = git(remoteOf(repo), ["rev-parse", "develop"]).trim();
    await toolbar(page, "push").click();
    await expect(page.getByTestId("confirmation-confirm")).toHaveText("Push to new origin/feature/x");
    await page.getByTestId("confirmation-confirm").click();
    await expect(notice(page)).toContainText("rejected");
    await expect(page.getByTestId("repo-notice-pull")).toHaveCount(0);
    await page.getByTestId("repo-notice-force").click();
    await expect(confirmation(page).getByRole("heading")).toHaveText("Force push to origin/feature/x?");
    await page.getByTestId("confirmation-confirm").click();
    // The remote's states are checked by the .NET test; here only the route's end: the other-named branch is untouched once the push is done.
    await expect.poll(() => git(remoteOf(repo), ["rev-parse", "feature/x"]).trim()).toBe(repo.git("rev-parse", "HEAD").trim());
    expect(git(remoteOf(repo), ["rev-parse", "develop"]).trim()).toBe(develop);
  });

  test("a branch of that name on the remote is called by its name, the same-named push confirms and Cancel has the focus (ANALYSIS-167)", async ({ signedIn: page }) => {
    const repo = await trackingDevelopWithRemoteTwin(page, "exists", "feature/x", { diverged: false, fetched: true });
    await toolbar(page, "push").click();
    await expect(confirmation(page)).toContainText("origin/feature/x exists.");
    await expect(page.getByTestId("confirmation-confirm")).toHaveText("Push to origin/feature/x");
    await expect(page.getByTestId("confirmation-alternate")).toHaveText("Push to origin/develop");
    await expect(page.getByTestId("confirmation-cancel")).toBeFocused();
    await expectPushLooks(page);
    const alternate = (await page.getByTestId("confirmation-alternate").boundingBox())!;
    const confirm = (await page.getByTestId("confirmation-confirm").boundingBox())!;
    // The footer may wrap (a wider font): Push to origin/feature/x reads after Push to origin/develop, on a later row or to the right on the same row.
    const sameRow = Math.abs(confirm.y - alternate.y) < alternate.height / 2;
    expect(confirm.y > alternate.y + alternate.height / 2 || (sameRow && confirm.x > alternate.x)).toBe(true);
    await page.getByTestId("confirmation-confirm").click();
    await expect.poll(() => git(remoteOf(repo), ["rev-parse", "feature/x"]).trim()).toBe(repo.git("rev-parse", "HEAD").trim());
  });

  // The question box is 388 px wide from 432 px up, so 1440 px stands for every wide window and 400 px is the narrowest.
  for (const width of [1440, 400]) {
    for (const [label, branch] of [["short", "feature/x"], ["57-character", LONG_NAME]] as const) {
      test(`the footer keeps every button inside the dialog at ${width} px with a ${label} name, and a long label is whole in its tooltip (PM-008)`, async ({ signedIn: page }) => {
        expect(LONG_NAME).toHaveLength(57);
        await page.setViewportSize({ width, height: 800 });
        await trackingDevelopWithRemoteTwin(page, `foot-${width}-${label}`, branch, { diverged: false, fetched: false });
        await toolbar(page, "push").click();
        await expect(confirmation(page)).toBeVisible();
        await expectFooterInside(page);
        await expect(page.getByTestId("confirmation-confirm")).toHaveAttribute("title", `Push to new origin/${branch}`);
        await expect(page.getByTestId("confirmation-confirm")).toHaveAttribute("aria-label", `Push to new origin/${branch}`);
      });
    }
  }
});

// The pictures of the four changes in both themes. They are written only when SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
for (const kind of ["light", "dark"] as const) {
  test(`pictures of the four changes in the ${kind} theme`, async ({ openApp }) => {
    test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard" } });
      },
      { colorScheme: kind },
    );
    await openWithRemote(page, sandbox, `pic10-${kind}`, (r) => {
      r.git("push", "--quiet", "origin", "main:develop", "main:feature/d");
      for (const branch of ["feature/a", "feature/b", "bugfix/c"]) r.git("branch", branch);
      r.git("switch", "--quiet", "-c", "feature/x");
      r.git("branch", "--quiet", "--set-upstream-to=origin/develop");
      r.commit("Feature work", { file: "feature.txt" });
      r.git("branch", "alpha", "HEAD~1");
      r.git("branch", "beta", "HEAD~1");
      r.write("notes.txt", "changed\n");
      r.stash("half-done login");
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", kind);
    const shot = (name: string) => page.screenshot({ path: join(folder!, `build10-${name}-${kind}.png`) });
    await expect(sidebarRow(page, "local", "feature/x").getByTestId("other-upstream")).toBeVisible();
    await shot("1-mark");
    await toolbar(page, "push").click();
    await expect(confirmation(page)).toBeVisible();
    await shot("1-push-question");
    await page.getByTestId("confirmation-cancel").click();

    await toolbar(page, "branch").click();
    await page.getByTestId("prompt-name").pressSequentially("bu");
    await expect(page.getByTestId("prompt-ghost")).toBeVisible();
    await shot("2-groups");
    await page.keyboard.press("Escape");

    await graphRow(page, "Third commit").getByTestId("node").dblclick();
    await expect(menuItem(page, "Check out alpha")).toBeVisible();
    await shot("3-branch-menu");
    await menuItem(page, "Check out alpha").click();
    await expect(page.getByTestId("sync-note")).toHaveText("Checked out alpha");
    await shot("3-checked-out");

    await sidebarRow(page, "stash", "stash@{0}").click({ button: "right" });
    await menuItem(page, "Drop").click();
    await expect(confirmation(page)).toBeVisible();
    await shot("4-drop");
  });
}

// The pictures of Build 11: the push question (short and long name, 1440 and 500 px) and the force-push question after a rejected push to a new branch.
for (const kind of ["light", "dark"] as const) {
  test(`pictures of the push questions in the ${kind} theme (Build 11)`, async ({ openApp }) => {
    test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard" } });
      },
      { colorScheme: kind },
    );
    const shot = (name: string) => page.screenshot({ path: join(folder!, `build11-${name}-${kind}.png`) });
    for (const [label, branch] of [["short", "feature/x"], ["long", LONG_NAME]] as const) {
      await trackingDevelopWithRemoteTwin(page, `pic11-${label}-${kind}`, branch, { diverged: false, fetched: false });
      for (const width of [1440, 500]) {
        await page.setViewportSize({ width, height: 800 });
        await toolbar(page, "push").click();
        await expect(confirmation(page)).toBeVisible();
        await expectFooterInside(page);
        await expectPushLooks(page);
        // The picture is taken when the raccoon has arrived: his steam cloud is part of the arrival.
        await expect(page.locator('dialog [data-phase="arriving"]')).toHaveCount(0);
        await shot(`push-question-${label}-${width}`);
        await page.getByTestId("confirmation-cancel").click();
        await expect(confirmation(page)).toBeHidden();
      }
    }
    await page.setViewportSize({ width: 1440, height: 800 });
    await trackingDevelopWithRemoteTwin(page, `pic11-force-${kind}`, "feature/y", { diverged: true, fetched: false });
    await toolbar(page, "push").click();
    await page.getByTestId("confirmation-confirm").click();
    await expect(notice(page)).toContainText("rejected");
    await page.getByTestId("repo-notice-force").click();
    await expect(confirmation(page).getByRole("heading")).toHaveText("Force push to origin/feature/y?");
    await shot("force-push-question");
  });
}
