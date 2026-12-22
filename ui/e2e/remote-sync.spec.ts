import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { Sandbox, git } from "./repository";
import { graphLabel, hook, menuItem, notice, openWithRemote, prompt, pushFromElsewhere, remoteOf, sidebarRow, tabId, toolbar } from "./branches";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const status = (page: Page) => page.getByTestId("sync-status");
const note = (page: Page) => page.getByTestId("sync-note");

test.describe("fetch", () => {
  test("brings in new commits of the remote and shows one behind", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "fe-new");
    const commit = pushFromElsewhere(repo, sandbox, "fe-new-sam");
    await toolbar(page, "fetch").click();
    await expect(sidebarRow(page, "local", "main").getByTestId("behind")).toHaveText("↓1");
    await expect(toolbar(page, "pull").getByTestId("toolbar-behind")).toHaveText("1");
    expect(repo.git("rev-parse", "origin/main").trim()).toBe(commit);
    await expect(note(page)).toHaveText("Fetched.");
  });

  test("removes a remote branch that is gone and marks the local branch as having lost its upstream", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "fe-gone", (r) => {
      r.git("switch", "--quiet", "-c", "feature");
      r.git("push", "--quiet", "--set-upstream", "origin", "feature");
      r.git("switch", "--quiet", "main");
    });
    git(repo.path, ["push", "--quiet", "origin", "--delete", "feature"]);
    await toolbar(page, "fetch").click();
    await expect(sidebarRow(page, "local", "feature").getByTestId("upstream-gone")).toBeVisible();
    await expect(sidebarRow(page, "remote-branch", "origin/feature")).toHaveCount(0);
  });
});

test.describe("pull", () => {
  test("fast-forwards the branch and then says it is up to date", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "pu-ff");
    pushFromElsewhere(repo, sandbox, "pu-ff-one");
    const second = pushFromElsewhere(repo, sandbox, "pu-ff-two");
    await toolbar(page, "pull").click();
    await expect(note(page)).toHaveText("Fast-forwarded.");
    expect(repo.git("rev-parse", "HEAD").trim()).toBe(second);
    await expect(sidebarRow(page, "local", "main").getByTestId("behind")).toHaveCount(0);
    await toolbar(page, "pull").click();
    await expect(note(page)).toHaveText("Already up to date.");
  });

  test("says that a diverged branch cannot be fast-forwarded and changes nothing", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "pu-diverged");
    pushFromElsewhere(repo, sandbox, "pu-diverged-sam");
    repo.commit("Mine", { file: "mine.txt" });
    const head = repo.git("rev-parse", "HEAD").trim();
    await toolbar(page, "pull").click();
    await expect(notice(page)).toContainText("diverged");
    expect(repo.git("rev-parse", "HEAD").trim()).toBe(head);
  });
});

test.describe("push", () => {
  test("pushes the new commits and the counts go away", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "ps-ahead", (r) => {
      r.commit("Ahead one", { file: "a1.txt" });
      r.commit("Ahead two", { file: "a2.txt" });
    });
    await expect(toolbar(page, "push").getByTestId("toolbar-ahead")).toHaveText("2");
    await toolbar(page, "push").click();
    await expect(toolbar(page, "push").getByTestId("toolbar-ahead")).toHaveCount(0);
    expect(git(remoteOf(repo), ["rev-parse", "main"]).trim()).toBe(repo.git("rev-parse", "HEAD").trim());
  });

  test("a first push with one remote sets the upstream and lists the branch under the remote", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "ps-first", (r) => r.git("switch", "--quiet", "-c", "fresh"));
    await toolbar(page, "push").click();
    await expect(sidebarRow(page, "remote-branch", "origin/fresh")).toBeVisible();
    expect(repo.git("config", "branch.fresh.remote").trim()).toBe("origin");
  });

  test("asks which remote to use when the repository has two", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "ps-two", (r) => {
      const second = sandbox.folder("ps-two-backup.git");
      git(second, ["init", "--quiet", "--bare", "--initial-branch=main"]);
      r.git("remote", "add", "backup", second);
      r.git("switch", "--quiet", "-c", "fresh");
    });
    await toolbar(page, "push").click();
    await expect(prompt(page)).toBeVisible();
    await expect(page.getByTestId("prompt-remote")).toBeFocused();
    await page.getByTestId("prompt-remote").selectOption("backup");
    await page.keyboard.press("Enter");
    await expect(sidebarRow(page, "remote-branch", "backup/fresh")).toBeVisible();
    expect(repo.git("config", "branch.fresh.remote").trim()).toBe("backup");
    expect(git(remoteOf(repo), ["branch", "--list", "fresh"]).trim()).toBe("");
  });

  test("shows the output of a failing pre-push hook and pushes nothing", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "ps-hook", (r) => {
      r.commit("Ahead", { file: "a.txt" });
      hook(r, "pre-push", 'echo "no pushing today" >&2\nexit 1');
    });
    await toolbar(page, "push").click();
    await expect(notice(page)).toContainText("no pushing today");
    expect(git(remoteOf(repo), ["rev-list", "--count", "main"]).trim()).toBe("3");
  });

  test("a rejected push says so with git's message and leaves both sides as they were", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "ps-rejected");
    pushFromElsewhere(repo, sandbox, "ps-rejected-sam");
    repo.commit("Mine", { file: "mine.txt" });
    const before = git(remoteOf(repo), ["rev-parse", "main"]).trim();
    await toolbar(page, "push").click();
    await expect(page.getByTestId("repo-notice")).toHaveAttribute("data-kind", "rejected");
    await expect(notice(page)).toContainText("rejected");
    expect(git(remoteOf(repo), ["rev-parse", "main"]).trim()).toBe(before);
  });
});

test.describe("force push", () => {
  async function rejected(page: Page, name: string) {
    const repo = await openWithRemote(page, sandbox, name);
    const theirs = pushFromElsewhere(repo, sandbox, `${name}-sam`);
    repo.commit("Mine", { file: "mine.txt" });
    await toolbar(page, "push").click();
    await expect(page.getByTestId("repo-notice")).toHaveAttribute("data-kind", "rejected");
    return { repo, theirs };
  }

  test("offers Pull, Force push and Dismiss after a rejected push", async ({ signedIn: page }) => {
    await rejected(page, "fp-offer");
    await expect(page.getByTestId("repo-notice-pull")).toBeVisible();
    await expect(page.getByTestId("repo-notice-force")).toBeVisible();
    await page.getByTestId("repo-notice-dismiss").click();
    await expect(page.getByTestId("repo-notice")).toHaveCount(0);
  });

  test("asks first, lists the commit that the remote loses, and then force pushes", async ({ signedIn: page }) => {
    const { repo } = await rejected(page, "fp-force");
    await page.getByTestId("repo-notice-force").click();
    await expect(page.getByTestId("confirmation")).toContainText("The remote branch will no longer have this commit, and others who use the remote lose it too");
    await expect(page.getByTestId("confirmation-items")).toContainText("Pushed from fp-force-sam");
    await expect(page.getByTestId("mascot")).toHaveAttribute("data-pose", "forcePush");
    await expect(page.getByTestId("confirmation-confirm")).toHaveText("Force push");
    // The remote is not touched before the answer.
    expect(git(remoteOf(repo), ["log", "-1", "--format=%s", "main"]).trim()).toBe("Pushed from fp-force-sam");
    await page.getByTestId("confirmation-confirm").click();
    await expect(note(page)).toHaveText("Pushed.");
    expect(git(remoteOf(repo), ["rev-parse", "main"]).trim()).toBe(repo.git("rev-parse", "HEAD").trim());
    await expect(page.getByTestId("mascot")).toHaveAttribute("data-pose", "resting");
  });

  test("cancelling the question forces nothing", async ({ signedIn: page }) => {
    const { repo, theirs } = await rejected(page, "fp-cancel");
    await page.getByTestId("repo-notice-force").click();
    await page.getByTestId("confirmation-cancel").click();
    expect(git(remoteOf(repo), ["rev-parse", "main"]).trim()).toBe(theirs);
    // The rejected notice stays, with its choices, until the user acts on it or dismisses it.
    await expect(page.getByTestId("repo-notice")).toHaveAttribute("data-kind", "rejected");
    await expect(page.getByTestId("repo-notice-pull")).toBeVisible();
    await expect(page.getByTestId("repo-notice-force")).toBeVisible();
    await page.getByTestId("repo-notice-dismiss").click();
    await expect(page.getByTestId("repo-notice")).toHaveCount(0);
  });

  test("the question waits for another overlay to close instead of being dropped", async ({ signedIn: page }) => {
    await rejected(page, "fp-wait");
    await page.getByTestId("commands").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    // The commands are open and modal: the button is reached without the pointer.
    await page.getByTestId("repo-notice-force").dispatchEvent("click");
    await expect(page.getByTestId("repo-notice")).toBeVisible();
    // Proves that the question does not appear over the open dialog.
    await page.waitForTimeout(1500);
    await expect(page.getByTestId("confirmation")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("confirmation")).toContainText("will no longer have this commit");
  });

  test("refuses when someone pushed to the remote branch after the question was asked", async ({ signedIn: page }) => {
    const { repo } = await rejected(page, "fp-moved");
    await page.getByTestId("repo-notice-force").click();
    await expect(page.getByTestId("confirmation")).toBeVisible();
    const newer = pushFromElsewhere(repo, sandbox, "fp-moved-lee");
    await page.getByTestId("confirmation-confirm").click();
    await expect(notice(page)).toContainText(/stale|rejected|failed|lease/i);
    expect(git(remoteOf(repo), ["rev-parse", "main"]).trim()).toBe(newer);
  });
});

test.describe("progress and cancel", () => {
  test("shows git's phase and percentage with Cancel, and a cancelled fetch leaves a working repository", async ({ openApp }) => {
    let live: import("@playwright/test").WebSocketRoute | undefined;
    const page = await openApp(async (p) => {
      await p.routeWebSocket(/\/api\/live/, (ws) => {
        live = ws;
        ws.connectToServer();
      });
    });
    const repo = await openWithRemote(page, sandbox, "pg-cancel", (r) => r.commit("Ahead", { file: "a.txt" }));
    hook(repo, "pre-push", "sleep 30");
    await toolbar(page, "push").click();
    await expect(toolbar(page, "push")).toHaveClass(/working/);
    await expect(status(page)).toContainText("Pushing");
    const id = await tabId(page);
    const running = await expect.poll(async () => (await (await page.request.get(`/api/repositories/${id}/sync`)).json()).operationId).toBeTruthy();
    void running;
    const operationId = (await (await page.request.get(`/api/repositories/${id}/sync`)).json()).operationId as string;
    live!.send(JSON.stringify({ type: 1, target: "SyncProgress", arguments: [{ id, operationId, kind: "push", phase: "Writing objects", percent: 42 }] }) + "\u001e");
    await expect(page.getByTestId("sync-text")).toHaveText("Pushing: Writing objects 42%");
    await expect(page.getByTestId("sync-bar")).toHaveCSS("width", /\d/);
    await page.getByTestId("sync-cancel").click();
    await expect(note(page)).toHaveText("Cancelled.");
    await expect(status(page)).toHaveCount(0);
    await expect(toolbar(page, "fetch")).toBeEnabled();
    await toolbar(page, "fetch").click();
    await expect(note(page)).toContainText(/Fetched|up to date/);
  });

  test("the status bar never widens the window, with progress, the sign-in hint and the outside-change notice", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "pg-narrow", (r) => r.commit("Ahead", { file: "a.txt" }));
    hook(repo, "pre-push", "sleep 30");
    // The check of an outside change waits for a running write, so the notice comes first.
    for (let index = 0; index < 5; index++) repo.write(`outside/${index}.txt`, "outside");
    await expect(page.getByTestId("outside-notice")).toContainText("Changed outside Switchyard");
    await toolbar(page, "push").click();
    await expect(status(page)).toBeVisible();
    await expect(page.getByTestId("sync-quiet")).toBeVisible({ timeout: 10_000 });
    for (const width of [1280, 800]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.getByTestId("sync-cancel")).toBeVisible();
      await expect(page.getByTestId("status")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const commands = (await page.getByTestId("commands").boundingBox())!;
      expect(commands.x + commands.width).toBeLessThanOrEqual(width);
      const palette = (await page.getByTestId("color-themes").boundingBox())!;
      expect(palette.x + palette.width).toBeLessThanOrEqual(width);
      const cancel = (await page.getByTestId("sync-cancel").boundingBox())!;
      expect(cancel.x + cancel.width).toBeLessThanOrEqual(width);
    }
    await page.getByTestId("sync-cancel").click();
    await expect(note(page)).toHaveText("Cancelled.");
  });

  test("a write that waits for the push says so and runs when the push ends", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "pg-wait", (r) => r.commit("Ahead", { file: "a.txt" }));
    hook(repo, "pre-push", "sleep 4");
    await toolbar(page, "push").click();
    await expect(status(page)).toBeVisible();
    await toolbar(page, "branch").click();
    await page.getByTestId("prompt-name").fill("queued");
    await expect(page.getByTestId("prompt-confirm")).toBeEnabled();
    await page.getByTestId("prompt-confirm").click();
    await expect(page.getByTestId("sync-waiting")).toHaveText("Waiting for push…");
    await expect(sidebarRow(page, "local", "queued")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("sync-waiting")).toHaveCount(0);
  });

  test("a second network operation is refused while one runs", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "pg-second", (r) => r.commit("Ahead", { file: "a.txt" }));
    hook(repo, "pre-push", "sleep 4");
    await toolbar(page, "push").click();
    await expect(toolbar(page, "fetch")).toHaveAttribute("title", /network operation is running/);
    await expect(toolbar(page, "pull")).toBeDisabled();
    await expect(note(page)).toHaveText("Pushed.", { timeout: 20_000 });
  });
});

test.describe("tags and remote branches", () => {
  test("pushes a tag to the only remote", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "tg-push", (r) => r.git("tag", "v1.0"));
    await sidebarRow(page, "tag", "v1.0").click({ button: "right" });
    await menuItem(page, "Push to a remote").click();
    await expect(note(page)).toHaveText("Pushed.");
    expect(git(remoteOf(repo), ["rev-parse", "v1.0"]).trim()).toBe(repo.git("rev-parse", "v1.0").trim());
  });

  test("refuses a tag that differs on the remote, shows git's message and forces nothing", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "tg-differs", (r) => {
      r.git("tag", "v1.0");
      r.git("push", "--quiet", "origin", "v1.0");
      r.commit("Later", { file: "later.txt" });
      r.git("tag", "--force", "v1.0");
    });
    const remoteTag = git(remoteOf(repo), ["rev-parse", "v1.0"]).trim();
    await sidebarRow(page, "tag", "v1.0").click({ button: "right" });
    await menuItem(page, "Push to a remote").click();
    await expect(notice(page)).toContainText("v1.0");
    expect(git(remoteOf(repo), ["rev-parse", "v1.0"]).trim()).toBe(remoteTag);
  });

  test("deletes a branch on its remote after a question and keeps the local branch", async ({ signedIn: page }) => {
    const repo = await openWithRemote(page, sandbox, "rm-delete", (r) => {
      r.git("switch", "--quiet", "-c", "old");
      r.git("push", "--quiet", "--set-upstream", "origin", "old");
      r.git("switch", "--quiet", "main");
    });
    await sidebarRow(page, "remote-branch", "origin/old").click({ button: "right" });
    await menuItem(page, "Delete on the remote").click();
    await expect(page.getByTestId("confirmation")).toContainText("Other people who use the remote lose it too");
    await page.getByTestId("confirmation-confirm").click();
    await expect(sidebarRow(page, "remote-branch", "origin/old")).toHaveCount(0);
    expect(git(remoteOf(repo), ["branch", "--list", "old"]).trim()).toBe("");
    expect(repo.git("branch", "--list", "old").trim()).not.toBe("");
    await expect(graphLabel(page, "old")).toBeVisible();
  });
});
