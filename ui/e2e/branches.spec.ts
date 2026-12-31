import type { Locator, Page } from "@playwright/test";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { Sandbox } from "./repository";
import { command, commandTitles, graphLabel, menuItem, notice, openPlain, openWithRemote, prompt, sidebarRow, toolbar, typeName } from "./branches";
import { openRepo, wipRow } from "./writing";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

test.describe("the toolbar", () => {
  test("shows how far the branch is behind and ahead, and lists the buttons with labels", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "tb-counts", (r) => {
      r.commit("Local one", { file: "l1.txt" });
      r.commit("Local two", { file: "l2.txt" });
      r.git("push", "--quiet", "origin", "main");
      r.git("reset", "--quiet", "--hard", "HEAD~2");
      r.commit("Own", { file: "own.txt" });
    });
    expect(repo.git("rev-list", "--count", "origin/main..HEAD").trim()).toBe("1");
    await expect(toolbar(page, "pull").getByTestId("toolbar-behind")).toHaveText("2");
    await expect(toolbar(page, "push").getByTestId("toolbar-ahead")).toHaveText("1");
    for (const [name, label] of [["fetch", "Fetch"], ["pull", "Pull"], ["push", "Push"], ["branch", "Branch"], ["stash", "Stash"], ["pop", "Pop"]] as const) {
      await expect(toolbar(page, name)).toContainText(label);
    }
  });

  test("is as tall as the sidebar's filter section, so their bottom borders form one line", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "tb-height");
    const bottom = async (id: string) => {
      const box = (await page.getByTestId(id).locator("xpath=ancestor-or-self::*[contains(@class,'filter') or @data-testid='repo-toolbar'][1]").boundingBox())!;
      return box.y + box.height;
    };
    const barHeight = async (id: string) => (await page.getByTestId(id).locator("xpath=ancestor-or-self::*[contains(@class,'filter') or @data-testid='repo-toolbar'][1]").boundingBox())!.height;
    expect(Math.abs((await bottom("repo-toolbar")) - (await bottom("sidebar-filter")))).toBeLessThan(1);
    expect(await barHeight("repo-toolbar")).toBe(await barHeight("sidebar-filter"));
    expect((await toolbar(page, "fetch").boundingBox())!.height).toBeGreaterThanOrEqual(30);
    if (process.env["SY_SHOTS"]) await page.screenshot({ path: `${process.env["SY_SHOTS"]}/${process.env["SY_TAG"] ?? "after"}-toolbar.png`, clip: { x: 0, y: 0, width: 900, height: 140 } });
  });

  test("says why Pull, Fetch, Stash and Pop cannot be chosen", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "tb-reasons");
    await expect(toolbar(page, "fetch")).toHaveAttribute("title", "This repository has no remote.");
    await expect(toolbar(page, "pull")).toHaveAttribute("title", "The branch has no upstream.");
    await expect(toolbar(page, "stash")).toHaveAttribute("title", "There are no changes to stash.");
    await expect(toolbar(page, "pop")).toHaveAttribute("title", "There is no stash to pop.");
    await expect(toolbar(page, "stash")).toBeDisabled();
  });

  test("before the first commit only Fetch can be chosen, and only with a remote", async ({ signedIn: page }) => {
    const repo = sandbox.create("tb-empty");
    repo.git("remote", "add", "origin", sandbox.folder("tb-empty-origin.git"));
    await openRepo(page, repo);
    await expect(page.getByTestId("repo-toolbar")).toBeVisible();
    for (const name of ["branch", "pull", "push", "pop"] as const) await expect(toolbar(page, name)).toBeDisabled();
    await expect(toolbar(page, "fetch")).toBeEnabled();
  });

  test("starts a fetch from the keyboard: Tab to the toolbar and Enter on Fetch", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "tb-keyboard");
    const other = sandbox.folder("tb-keyboard-other");
    repo.git("clone", "--quiet", repo.git("remote", "get-url", "origin").trim(), other);
    // A second clone pushes a new commit, which only a fetch brings in.
    const { git } = await import("./repository");
    git(other, ["-c", "user.name=Sam", "-c", "user.email=sam@example.test", "commit", "--quiet", "--allow-empty", "-m", "From elsewhere"]);
    git(other, ["push", "--quiet", "origin", "main"]);
    await toolbar(page, "fetch").focus();
    await page.keyboard.press("Enter");
    await expect(sidebarRow(page, "local", "main").getByTestId("behind")).toHaveText("↓1");
  });
});

test.describe("the prompt for a branch name", () => {
  test("creates a branch at the checked-out commit and checks it out, with the folder in the sidebar", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "br-create");
    await toolbar(page, "branch").click();
    await expect(prompt(page)).toBeVisible();
    await expect(page.getByTestId("prompt-name")).toBeFocused();
    await expect(page.getByTestId("prompt-check")).toBeChecked();
    await typeName(page, "feature/login");
    await expect(page.getByTestId("prompt-confirm")).toBeEnabled();
    await page.keyboard.press("Enter");
    await expect(prompt(page)).toBeHidden();
    await expect(sidebarRow(page, "local", "feature/login")).toHaveAttribute("aria-current", "true");
    await expect(page.locator('[data-testid="sidebar-row"][data-key="folder:local:feature"]')).toBeVisible();
    expect(repo.git("branch", "--show-current").trim()).toBe("feature/login");
    await expect(graphLabel(page, "feature/login")).toBeVisible();
  });

  test("refuses an invalid name and an existing one with the reason, and Escape closes it", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "br-invalid");
    await toolbar(page, "branch").click();
    await expect(page.getByTestId("prompt-confirm")).toBeDisabled();
    await typeName(page, "bad..name");
    await expect(page.getByTestId("prompt-problem")).toContainText("not a valid branch name");
    await expect(page.getByTestId("prompt-confirm")).toBeDisabled();
    await typeName(page, "main");
    await expect(page.getByTestId("prompt-problem")).toContainText("already exists");
    await expect(page.getByTestId("prompt-confirm")).toBeDisabled();
    await typeName(page, "ok-name");
    await expect(page.getByTestId("prompt-problem")).toHaveText("");
    await expect(page.getByTestId("prompt-confirm")).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(prompt(page)).toBeHidden();
  });

  test("Enter right after typing waits for the name check and confirms a valid name", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "br-enter");
    await toolbar(page, "branch").click();
    await page.getByTestId("prompt-name").fill("quick-name");
    await page.keyboard.press("Enter");
    await expect(prompt(page)).toBeHidden();
    await expect(sidebarRow(page, "local", "quick-name")).toBeVisible();
    expect(repo.git("branch", "--list", "quick-name").trim()).toContain("quick-name");
  });

  test("creates a branch at an older commit from the commit's menu without checking it out", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "br-older");
    const first = repo.git("rev-parse", "HEAD~1").trim();
    await page.getByTestId("graph").locator("app-graph-row .subject", { hasText: /^First commit$/ }).click({ button: "right" });
    await menuItem(page, "Create branch here").click();
    await page.getByTestId("prompt-check").uncheck();
    await typeName(page, "old-idea");
    await expect(page.getByTestId("prompt-confirm")).toBeEnabled();
    await page.getByTestId("prompt-confirm").click();
    await expect(sidebarRow(page, "local", "old-idea")).toBeVisible();
    expect(repo.git("rev-parse", "old-idea").trim()).toBe(first);
    expect(repo.git("branch", "--show-current").trim()).toBe("main");
  });
});

test.describe("check out", () => {
  test("a double-click in the sidebar checks out, while a single click only selects", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "co-sidebar", (r) => {
      r.git("branch", "other", "HEAD~1");
    });
    await sidebarRow(page, "local", "other").click();
    expect(repo.git("branch", "--show-current").trim()).toBe("main");
    await expect(page.getByTestId("graph").locator("app-graph-row.selected")).toHaveCount(1);
    await sidebarRow(page, "local", "other").dblclick();
    await expect(sidebarRow(page, "local", "other")).toHaveAttribute("aria-current", "true");
    expect(repo.git("branch", "--show-current").trim()).toBe("other");
  });

  test("a double-click on a graph label checks out, and its menu is the branch's menu", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "co-label", (r) => {
      r.git("branch", "other", "HEAD~1");
    });
    await graphLabel(page, "other").click({ button: "right" });
    await expect(menuItem(page, "Rename")).toBeVisible();
    await expect(menuItem(page, "Copy hash")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await graphLabel(page, "other").dblclick();
    await expect(sidebarRow(page, "local", "other")).toHaveAttribute("aria-current", "true");
    expect(repo.git("branch", "--show-current").trim()).toBe("other");
  });

  test("a remote branch becomes a local branch that tracks it, and an existing tracking branch is just checked out", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "co-remote", (r) => {
      r.git("switch", "--quiet", "-c", "feature");
      r.commit("On feature", { file: "f.txt" });
      r.git("push", "--quiet", "--set-upstream", "origin", "feature");
      r.git("switch", "--quiet", "main");
      r.git("branch", "--delete", "--force", "feature");
    });
    await page.locator('[data-testid="sidebar-row"][data-key="folder:remotes:origin"]').waitFor();
    await sidebarRow(page, "remote-branch", "origin/feature").dblclick();
    await expect(sidebarRow(page, "local", "feature")).toHaveAttribute("aria-current", "true");
    expect(repo.git("config", "branch.feature.remote").trim()).toBe("origin");
    await sidebarRow(page, "local", "main").dblclick();
    await expect(sidebarRow(page, "local", "main")).toHaveAttribute("aria-current", "true");
    await sidebarRow(page, "remote-branch", "origin/feature").dblclick();
    await expect(sidebarRow(page, "local", "feature")).toHaveAttribute("aria-current", "true");
    expect(repo.git("branch", "--list", "feature").trim()).not.toBe("");
  });

  test("shows git's message and changes nothing when changes are in the way", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "co-blocked", (r) => {
      r.git("switch", "--quiet", "-c", "other");
      r.commit("Change notes", { file: "notes.txt" });
      r.git("switch", "--quiet", "main");
      r.write("notes.txt", "local edit\n");
    });
    await sidebarRow(page, "local", "other").dblclick();
    await expect(notice(page)).toContainText("notes.txt");
    expect(repo.git("branch", "--show-current").trim()).toBe("main");
    expect(repo.git("status", "--porcelain")).toContain("notes.txt");
    await page.getByTestId("repo-notice-dismiss").click();
    await expect(notice(page)).toHaveCount(0);
  });
});

test.describe("rename and delete", () => {
  test("renames a branch and keeps its upstream", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "rn-branch", (r) => {
      r.git("switch", "--quiet", "-c", "feature");
      r.git("push", "--quiet", "--set-upstream", "origin", "feature");
      r.git("switch", "--quiet", "main");
    });
    await sidebarRow(page, "local", "feature").click({ button: "right" });
    await menuItem(page, "Rename").click();
    await expect(page.getByTestId("prompt-name")).toHaveValue("feature");
    await expect(page.getByTestId("prompt-confirm")).toBeDisabled();
    await typeName(page, "feature-2");
    await page.getByTestId("prompt-confirm").click();
    await expect(sidebarRow(page, "local", "feature-2")).toBeVisible();
    await expect(sidebarRow(page, "local", "feature")).toHaveCount(0);
    expect(repo.git("config", "branch.feature-2.merge").trim()).toBe("refs/heads/feature");
  });

  test("deletes a merged branch without a question and the checked-out branch has no Delete", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "dl-merged", (r) => r.git("branch", "merged", "HEAD~1"));
    await sidebarRow(page, "local", "main").click({ button: "right" });
    await expect(menuItem(page, "Delete")).toHaveCount(0);
    await expect(menuItem(page, "Pull")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await sidebarRow(page, "local", "merged").click({ button: "right" });
    await menuItem(page, "Delete").click();
    await expect(sidebarRow(page, "local", "merged")).toHaveCount(0);
    await expect(page.getByTestId("confirmation")).toHaveCount(0);
    expect(repo.git("branch", "--list", "merged").trim()).toBe("");
  });

  test("asks before deleting a branch with commits on no other branch, naming them", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "dl-unmerged", (r) => {
      r.git("switch", "--quiet", "-c", "wip");
      r.commit("Idea one", { file: "i1.txt" });
      r.commit("Idea two", { file: "i2.txt" });
      r.git("switch", "--quiet", "main");
    });
    await sidebarRow(page, "local", "wip").click({ button: "right" });
    await menuItem(page, "Delete").click();
    await expect(page.getByTestId("confirmation")).toContainText("2 commits will no longer be on any branch or tag");
    await expect(page.getByTestId("confirmation-items")).toContainText("Idea two");
    await expect(page.getByTestId("confirmation-items")).toContainText("Idea one");
    await page.getByTestId("confirmation-cancel").click();
    expect(repo.git("branch", "--list", "wip").trim()).not.toBe("");
    await sidebarRow(page, "local", "wip").click({ button: "right" });
    await menuItem(page, "Delete").click();
    await page.getByTestId("confirmation-confirm").click();
    await expect(sidebarRow(page, "local", "wip")).toHaveCount(0);
  });
});

test.describe("tags", () => {
  test("creates a lightweight and an annotated tag, and refuses an existing name", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "tg-create");
    await page.getByTestId("graph").locator("app-graph-row .subject", { hasText: /^Second commit$/ }).click({ button: "right" });
    await menuItem(page, "Create tag here").click();
    await typeName(page, "v1.0");
    await page.getByTestId("prompt-confirm").click();
    await expect(sidebarRow(page, "tag", "v1.0")).toBeVisible();
    await expect(graphLabel(page, "v1.0")).toBeVisible();
    expect(repo.git("cat-file", "-t", "v1.0").trim()).toBe("commit");

    await command(page, "Create tag at the checked-out commit");
    await typeName(page, "v1.0");
    await expect(page.getByTestId("prompt-problem")).toContainText("already exists");
    await expect(page.getByTestId("prompt-confirm")).toBeDisabled();
    await typeName(page, "v1.1");
    await page.getByTestId("prompt-message").fill("First beta");
    await page.getByTestId("prompt-confirm").click();
    await expect(sidebarRow(page, "tag", "v1.1")).toBeVisible();
    expect(repo.git("cat-file", "-t", "v1.1").trim()).toBe("tag");
    expect(repo.git("tag", "-n1", "v1.1")).toContain("First beta");
  });

  test("asks before deleting a tag and leaves its commit", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "tg-delete", (r) => r.git("tag", "v0.1"));
    await sidebarRow(page, "tag", "v0.1").click({ button: "right" });
    await menuItem(page, "Delete").click();
    await expect(page.getByTestId("confirmation")).toContainText("Remotes that it was pushed to keep it");
    await page.getByTestId("confirmation-confirm").click();
    await expect(sidebarRow(page, "tag", "v0.1")).toHaveCount(0);
    expect(repo.git("tag", "--list").trim()).toBe("");
  });
});

test.describe("stashes", () => {
  test("stashes a modified and an untracked file, pops them back, and Stash is off on a clean tree", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "st-basic", (r) => {
      r.write("notes.txt", "changed\n");
      r.write("fresh.txt", "new\n");
    });
    await expect(toolbar(page, "stash")).toBeEnabled();
    await toolbar(page, "stash").click();
    await expect(sidebarRow(page, "stash", "stash@{0}")).toBeVisible();
    expect(repo.git("status", "--porcelain").trim()).toBe("");
    await expect(toolbar(page, "stash")).toBeDisabled();
    await expect(wipRow(page)).toHaveCount(0);
    await toolbar(page, "pop").click();
    await expect(sidebarRow(page, "stash", "stash@{0}")).toHaveCount(0);
    expect(repo.git("status", "--porcelain")).toContain("fresh.txt");
  });

  test("stashes with a message from the menu of the Stash button", async ({ signedIn: page }) => {
    await openPlain(page, sandbox, "st-message", (r) => r.write("notes.txt", "changed\n"));
    await page.getByTestId("toolbar-stash-menu").click();
    await menuItem(page, "Stash with a message…").click();
    await expect(page.getByTestId("prompt-name")).toBeFocused();
    await page.getByTestId("prompt-name").fill("half-done login");
    await page.keyboard.press("Enter");
    await expect(sidebarRow(page, "stash", "stash@{0}")).toContainText("half-done login");
  });

  test("applies an older stash from its menu and keeps both; drop asks first and cancel keeps the stash", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "st-older", (r) => {
      r.write("notes.txt", "one\n");
      r.stash("older");
      r.write("notes.txt", "two\n");
      r.stash("newer");
    });
    await expect(sidebarRow(page, "stash", "stash@{1}")).toBeVisible();
    await sidebarRow(page, "stash", "stash@{1}").click({ button: "right" });
    await menuItem(page, "Apply").click();
    await expect.poll(() => repo.git("--no-optional-locks", "status", "--porcelain")).toContain("notes.txt");
    await expect(sidebarRow(page, "stash", "stash@{1}")).toBeVisible();
    await sidebarRow(page, "stash", "stash@{0}").click({ button: "right" });
    await menuItem(page, "Drop").click();
    await expect(page.getByTestId("confirmation")).toContainText("On main: newer");
    await expect(page.getByTestId("confirmation")).toContainText("This file will be lost.");
    await page.getByTestId("confirmation-cancel").click();
    await expect(sidebarRow(page, "stash", "stash@{0}")).toBeVisible();
    await sidebarRow(page, "stash", "stash@{0}").click({ button: "right" });
    await menuItem(page, "Drop").click();
    await page.getByTestId("confirmation-confirm").click();
    await expect(sidebarRow(page, "stash", "stash@{1}")).toHaveCount(0);
  });

  test("refuses to pop when a stash was made in a terminal after the list was read", async ({ signedIn: page }) => {
    const repo = await openPlain(page, sandbox, "st-changed", (r) => {
      r.write("notes.txt", "one\n");
      r.stash("mine");
    });
    await expect(sidebarRow(page, "stash", "stash@{0}")).toBeVisible();
    // The backend would tell the page at once; a request made with the old hash is what the user's click would send.
    const id = ((await (await page.request.get("/api/repositories")).json()) as { tabs: { id: string }[] }).tabs[0].id;
    const old = repo.git("rev-parse", "stash@{0}").trim();
    repo.write("notes.txt", "two\n");
    repo.stash("from a terminal");
    const answer = await page.request.post(`/api/repositories/${id}/stashes/pop`, { data: { index: 0, hash: old } });
    expect(answer.status()).toBe(409);
    expect(repo.git("stash", "list").trim().split("\n")).toHaveLength(2);
  });
});

test.describe("the command panel", () => {
  test("lists the actions of branches, tags and stashes", async ({ signedIn: page }) => {
    await openWithRemote(page, sandbox, "cp-list", (r) => {
      r.git("branch", "other");
      r.write("notes.txt", "dirty\n");
    });
    // Each action is looked for by its name: with nothing typed the panel lists only the first of all commands.
    for (const wanted of ["Fetch all remotes", "Pull", "Push", "Create branch", "Create tag at the checked-out commit"]) {
      expect(await commandTitles(page, wanted)).toContain(wanted);
    }
    // The two that are not offered are looked for together with those that are, so that the search would show them.
    const checkouts = await commandTitles(page, "Check out");
    expect(checkouts).toContain("Check out other");
    expect(checkouts).not.toContain("Check out main");
    const stashes = await commandTitles(page, "stash");
    expect(stashes).toContain("Stash changes");
    expect(stashes).toContain("Stash changes with a message");
    expect(stashes).not.toContain("Pop the newest stash");
  });
});

test.describe("a branch that another worktree holds", () => {
  const question = (page: Page) => page.getByTestId("confirmation");

  /** `main` here; `held` in the worktree `<name>-wt`, and `gone` in one whose folder was deleted. */
  const heldElsewhere = (page: Page, name: string) =>
    openWithRemote(page, sandbox, name, (r) => {
      r.git("switch", "--quiet", "-c", "held");
      r.commit("Held work", { file: "held.txt" });
      r.git("push", "--quiet", "--set-upstream", "origin", "held");
      r.git("switch", "--quiet", "main");
      r.git("worktree", "add", "--quiet", `../${name}-wt`, "held");
      r.git("worktree", "add", "--quiet", "-b", "gone", `../${name}-gone`);
      rmSync(join(r.path, "..", `${name}-gone`), { recursive: true, force: true });
    });

  test("is offered in its worktree from every way to check out, and nothing changes here", async ({ signedIn: page }) => {
    const repo = await heldElsewhere(page, "co-held");
    const sent: string[] = [];
    page.on("request", (request) => void (request.url().includes("/branches/checkout") && sent.push(request.url())));
    const fromMenu = async (row: Locator) => {
      await row.click({ button: "right" });
      await menuItem(page, "Check out").click();
    };
    const routes: [string, () => Promise<void>][] = [
      ["double-click in the sidebar", () => sidebarRow(page, "local", "held").dblclick()],
      ["double-click on the remote branch", () => sidebarRow(page, "remote-branch", "origin/held").dblclick()],
      ["the label in the graph", () => graphLabel(page, "held").dblclick()],
      ["the commit's dot", () => page.getByTestId("graph").locator("app-graph-row").filter({ hasText: "Held work" }).getByTestId("node").dblclick()],
      ["the menu of the branch", () => fromMenu(sidebarRow(page, "local", "held"))],
      ["the menu of the remote branch", () => fromMenu(sidebarRow(page, "remote-branch", "origin/held"))],
      ["the command panel", () => command(page, "Check out held")],
      ["the command panel, remote branch", () => command(page, "Check out origin/held")],
    ];

    for (const [route, checkOut] of routes) {
      await checkOut();
      await expect(question(page), route).toContainText("held is checked out in another worktree");
      await expect(question(page), route).toContainText("co-held-wt");
      await page.getByTestId("confirmation-cancel").click();
      await expect(question(page), route).toBeHidden();
    }
    await expect(page.getByTestId("tab")).toHaveCount(1);

    await sidebarRow(page, "local", "held").dblclick();
    await expect(page.getByTestId("confirmation-confirm")).toHaveText("Open worktree");
    await page.getByTestId("confirmation-confirm").click();
    await expect(page.getByTestId("tab")).toHaveCount(2);
    await expect(page.getByRole("tab", { selected: true })).toContainText("wt");
    await expect(sidebarRow(page, "local", "held")).toHaveAttribute("aria-current", "true");

    // Its tab is open now: the question leads to it again.
    await page.getByRole("tab", { name: "Main" }).click();
    await expect(sidebarRow(page, "local", "main")).toHaveAttribute("aria-current", "true");
    await sidebarRow(page, "local", "held").dblclick();
    await page.getByTestId("confirmation-confirm").click();
    await expect(page.getByRole("tab", { selected: true })).toContainText("wt");
    await expect(page.getByTestId("tab")).toHaveCount(2);

    expect(sent).toEqual([]);
    expect(repo.git("branch", "--show-current").trim()).toBe("main");
  });

  test("shows git's refusal when the worktree's folder is missing", async ({ signedIn: page }) => {
    const repo = await heldElsewhere(page, "co-gone");
    await expect(page.locator('[data-testid="sidebar-row"][data-kind="worktree"]', { hasText: "co-gone-gone" }).getByTestId("worktree-missing")).toBeVisible();

    await sidebarRow(page, "local", "gone").dblclick();

    await expect(notice(page)).toContainText(/already (used by worktree|checked out)/);
    await expect(question(page)).toBeHidden();
    expect(repo.git("branch", "--show-current").trim()).toBe("main");
  });

  const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
  for (const theme of ["light", "dark"] as const) {
    test(`pictures of the question in the ${theme} theme`, async ({ openApp }) => {
      test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
      const page = await openApp(undefined, { colorScheme: theme });
      await heldElsewhere(page, `app-held-${theme}`);
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await sidebarRow(page, "local", "held").dblclick();
      await expect(question(page)).toBeVisible();
      await page.screenshot({ path: `${folder}/step9-held-branch-${theme}.png` });
    });
  }
});
