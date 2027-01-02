import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { test, expect, keycaps } from "./app";
import { keysOf } from "./keys";
import { Repo, Sandbox } from "./repository";
import { ringsOf } from "./rings";
import { commitAll, openWorkingTree } from "./writing";

// The backend of these tests finds fake Claude Code and Codex programs first on its PATH (fake-clients.ts), so no real client runs.
const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const summary = (page: Page) => page.getByTestId("commit-summary");
const description = (page: Page) => page.getByTestId("commit-description");
const draftButton = (page: Page) => page.getByTestId("draft-button");
const cancelButton = (page: Page) => page.getByTestId("draft-cancel");
/** The bordered message box lines up with the card above it: the same left and right edges. */
async function expectAligned(page: Page): Promise<void> {
  // After a resize the panels settle over a few frames, so the edges are read until they agree.
  await expect.poll(async () => {
    const card = (await page.getByTestId("working-tree-summary").boundingBox())!;
    const box = (await page.getByTestId("commit-message").boundingBox())!;
    return [Math.round(box.x - card.x) || 0, Math.round(box.x + box.width - (card.x + card.width)) || 0];
  }).toEqual([0, 0]);
}

const mascot = (page: Page) => page.getByRole("button", { name: "Raccoon switchman" });

/** A repository with one commit and a staged change. */
function staged(name: string): Repo {
  const repo = sandbox.create(name);
  repo.write("greet.txt", "hello\n");
  commitAll(repo, "Add the greeting file");
  repo.write("greet.txt", "hello\nworld\n");
  repo.git("add", "--all");
  return repo;
}

/** Every test starts with the choice and the instructions that a new user has, and with the clients looked at again. */
test.beforeEach(async ({ backend, openApp, fake }) => {
  fake.set({});
  const page = await openApp();
  await page.request.put("/api/draft/client", { data: { client: null } });
  await page.request.put("/api/draft/instructions", { data: { text: "" } });
  await page.request.get("/api/draft/clients?refresh=true");
  void backend;
});

async function open(page: Page, repo: Repo): Promise<void> {
  await openWorkingTree(page, repo);
  await expect(draftButton(page)).toBeVisible();
}

test.describe("drafting a commit message", () => {
  test("keeps each control's own ring, and only one, while the mouse is down in the settings", async ({ signedIn: page }) => {
    await open(page, staged("rings"));
    await page.getByTestId("draft-settings-open").click();
    const dialog = page.locator("dialog");
    const all = page.getByTestId("draft-instructions-all");
    const automatic = page.getByTestId("draft-client-automatic");
    await expect(automatic).toBeFocused();
    const hold = async (target: Locator) => {
      const box = (await target.boundingBox())!;
      await page.mouse.move(box.x + 5, box.y + 5);
      await page.mouse.down();
      return await ringsOf(dialog);
    };

    // A field, whose ring is its own, and a switch that the keyboard came to.
    for (const control of [all, automatic]) {
      await control.focus();
      if (control === automatic) {
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
      }
      await expect(control).toBeFocused();
      const before = await ringsOf(dialog);
      expect(before).toHaveLength(1);
      expect(await hold(dialog.getByRole("heading"))).toEqual(before);
      await page.mouse.up();
      await expect(control).toBeFocused();
      expect(await ringsOf(dialog)).toEqual(before);
    }

    await all.focus();
    const during = await hold(page.getByTestId("draft-instructions-repository"));
    expect(during).toHaveLength(1);
    expect(during[0]).toContain("draft-instructions-repository");
    await page.mouse.up();
  });

  test("fills the summary and the description from the staged changes and commits nothing", async ({ signedIn: page, fake }) => {
    const repo = staged("fills");
    const head = repo.git("rev-parse", "HEAD");
    const status = repo.git("status", "--porcelain=v2");
    await open(page, repo);
    await expect(draftButton(page)).toBeEnabled();

    await draftButton(page).click();

    await expect(summary(page)).toHaveValue("Add a greeting");
    await expect(description(page)).toHaveValue("Say hello to the user.");
    expect(repo.git("rev-parse", "HEAD")).toBe(head);
    expect(repo.git("status", "--porcelain=v2")).toBe(status);
    // The prompt and the diff went to the client on standard input, never on its command line.
    expect(fake.input("claude")).toContain("+world");
    expect(fake.arguments("claude")).not.toContain("world");
    await expect(draftButton(page)).toBeVisible();
  });

  test("asks before replacing typed text: Cancel keeps it, Replace drafts", async ({ signedIn: page, fake }) => {
    const repo = staged("replace");
    await open(page, repo);
    await summary(page).fill("My own summary");
    await description(page).fill("My own description");

    await draftButton(page).click();
    await expect(page.getByTestId("confirmation")).toBeVisible();
    await expect(page.getByTestId("confirmation").getByRole("heading")).toHaveText("Replace the message with a draft?");
    await expect(page.locator("dialog [data-testid=mascot]")).toHaveAttribute("data-place", "question");
    await page.getByTestId("confirmation-cancel").click();

    await expect(summary(page)).toHaveValue("My own summary");
    await expect(description(page)).toHaveValue("My own description");
    expect(fake.input("claude")).toBeNull();

    await draftButton(page).click();
    await page.getByTestId("confirmation-confirm").click();
    await expect(summary(page)).toHaveValue("Add a greeting");
    await expect(description(page)).toHaveValue("Say hello to the user.");
  });

  test("shows Cancel in place of Draft while it runs; Cancel leaves the box as it was and offers Draft again", async ({ signedIn: page, fake }) => {
    const repo = staged("cancel");
    fake.set({ claude: { delayMs: 60_000 } });
    await open(page, repo);
    await summary(page).fill("Keep this");

    await draftButton(page).click();
    await page.getByTestId("confirmation-confirm").click();
    await expect(cancelButton(page)).toBeVisible();
    await expect(draftButton(page)).toHaveCount(0);
    await expect(page.getByTestId("draft-working")).toContainText("Claude Code is drafting a message");
    await cancelButton(page).click();

    await expect(draftButton(page)).toBeVisible();
    await expect(cancelButton(page)).toHaveCount(0);
    await expect(summary(page)).toHaveValue("Keep this");
    await expect(page.getByTestId("draft-error")).toHaveCount(0);
  });

  test("keeps the rest of the app usable while a draft runs, and does not replace what was typed meanwhile", async ({ signedIn: page, fake }) => {
    const repo = staged("usable");
    fake.set({ claude: { delayMs: 1500 } });
    await open(page, repo);

    await draftButton(page).click();
    await expect(cancelButton(page)).toBeVisible();
    await summary(page).fill("Typed while drafting");
    await page.getByTestId("mode-tree").click();
    await expect(page.getByTestId("mode-tree")).toHaveAttribute("aria-pressed", "true");

    await expect(draftButton(page)).toBeVisible();
    await expect(summary(page)).toHaveValue("Typed while drafting");
    await expect(page.getByTestId("draft-error")).toContainText("changed while the draft was made");
    await page.getByTestId("draft-error-dismiss").click();
    await expect(page.getByTestId("draft-error")).toHaveCount(0);
  });

  test("a failed draft gives a short message that names the client, leaves the box and offers Draft again", async ({ signedIn: page, fake }) => {
    const repo = staged("failure");
    fake.set({ claude: { fail: true } });
    await open(page, repo);
    await summary(page).fill("Mine");

    await draftButton(page).click();
    await page.getByTestId("confirmation-confirm").click();

    const message = page.getByTestId("draft-error");
    await expect(message).toContainText("Claude Code");
    await expect(message).not.toContainText("secret");
    await expect(summary(page)).toHaveValue("Mine");
    await expect(draftButton(page)).toBeEnabled();
  });

  test("discards a draft in which the client used a tool, and says so", async ({ signedIn: page, fake }) => {
    const repo = staged("tool-use");
    fake.set({ claude: { toolUse: true } });
    await open(page, repo);

    await draftButton(page).click();

    await expect(page.getByTestId("draft-error")).toContainText("tool, so the draft was discarded");
    await expect(summary(page)).toHaveValue("");
  });

  test("with Amend ticked a draft starts when nothing is staged and covers the last commit", async ({ signedIn: page, fake }) => {
    const repo = sandbox.create("amend");
    repo.write("greet.txt", "hello\n");
    commitAll(repo, "Add the greeting file");
    repo.write("other.txt", "loose\n");
    await open(page, repo);

    await expect(draftButton(page)).toBeDisabled();
    await page.getByTestId("commit-amend").check();
    await expect(draftButton(page)).toBeEnabled();
    await summary(page).fill("");
    await description(page).fill("");
    await draftButton(page).click();

    await expect(summary(page)).toHaveValue("Add a greeting");
    expect(fake.input("claude")).toContain("replaces the last commit's message");
  });
});

test.describe("when Draft is unavailable", () => {
  test("says that nothing is staged", async ({ signedIn: page }) => {
    const repo = sandbox.create("nothing-staged");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    await open(page, repo);

    await expect(draftButton(page)).toBeDisabled();
    await expect(draftButton(page)).toHaveAttribute("title", "Stage changes to draft a message.");
    await summary(page).fill("A summary");
    await expect(page.getByTestId("commit-reason")).toContainText("Stage changes");
  });

  test("tells a signed-out user how to sign in, without account details", async ({ signedIn: page, fake }) => {
    const repo = staged("signed-out");
    fake.set({ claude: { signedIn: false } });
    await page.request.get("/api/draft/clients?refresh=true");
    await page.reload();
    await open(page, repo);

    await expect(draftButton(page)).toBeDisabled();
    await expect(page.getByTestId("draft-reason")).toHaveText("Sign in to Claude Code by running claude in a terminal.");
    expect(await page.getByTestId("commit-box").innerText()).not.toMatch(/@|token|account/i);
  });

  test("names both clients and how to install them when none is found", async ({ openApp }) => {
    const repo = staged("none-installed");
    const none = {
      chosen: null, selected: null,
      clients: [
        { id: "claude", name: "Claude Code", installed: false, signedIn: false, version: null, message: "Install Claude Code, then run claude once in a terminal to sign in." },
        { id: "codex", name: "Codex", installed: false, signedIn: false, version: null, message: "Install Codex CLI (npm install -g @openai/codex), then run codex once in a terminal to sign in." },
      ],
    };
    const page = await openApp((target) => target.route("**/api/draft/clients*", (route) => route.fulfill({ json: none })));
    await open(page, repo);

    await expect(draftButton(page)).toBeDisabled();
    await expect(page.getByTestId("draft-reason")).toContainText("No AI client was found");
    await expect(page.getByTestId("draft-reason")).toContainText("Claude Code");
    await expect(page.getByTestId("draft-reason")).toContainText("Codex");
  });

  test("says that the chosen client is missing, and Draft works again after another is chosen", async ({ openApp, fake }) => {
    const repo = staged("chosen-missing");
    let clients = {
      chosen: "codex", selected: "codex",
      clients: [
        { id: "claude", name: "Claude Code", installed: true, signedIn: true, version: "9.9.9", message: null },
        { id: "codex", name: "Codex", installed: false, signedIn: false, version: null, message: "Install Codex CLI, then run codex once in a terminal to sign in." },
      ],
    };
    const page = await openApp((target) => target.route("**/api/draft/clients*", (route) => route.fulfill({ json: clients })));
    await open(page, repo);
    await expect(page.getByTestId("draft-reason")).toHaveText("Install Codex CLI, then run codex once in a terminal to sign in.");

    clients = { ...clients, chosen: "claude", selected: "claude" };
    await page.getByTestId("draft-settings-open").click();
    await page.getByTestId("draft-client-claude").check();
    await page.getByTestId("draft-settings-save").click();

    await expect(draftButton(page)).toBeEnabled();
    void fake;
  });
});

test.describe("the client and instructions dialog", () => {
  test("chooses Codex, keeps the choice, and sends both instruction texts with the next draft", async ({ signedIn: page, fake }) => {
    const repo = staged("dialog");
    await open(page, repo);

    await page.getByTestId("draft-settings-open").click();
    const dialog = page.getByTestId("draft-settings");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("draft-client-note-claude")).toContainText("signed in");
    await expect(page.getByTestId("draft-client-automatic")).toBeFocused();
    await page.getByTestId("draft-client-codex").check();
    await page.getByTestId("draft-instructions-all").fill("Write in the imperative.");
    await page.getByTestId("draft-instructions-repository").fill("Start the summary with the ticket number.");
    await page.getByTestId("draft-settings-save").click();
    await expect(dialog).toBeHidden();

    expect(((await (await page.request.get("/api/draft/clients")).json()) as { chosen: string }).chosen).toBe("codex");
    await draftButton(page).click();
    await expect(summary(page)).toHaveValue("Add a greeting");
    const input = fake.input("codex")!;
    expect(input).toContain("Write in the imperative.");
    expect(input).toContain("Start the summary with the ticket number.");
    expect(fake.input("claude")).toBeNull();

    // The instructions are not written into the repository.
    expect(repo.git("status", "--porcelain")).not.toContain("instruction");
  });

  test("opens from the command panel on the client or on the instructions, and Escape closes it without saving", async ({ signedIn: page }) => {
    const repo = staged("dialog-keys");
    await open(page, repo);

    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("AI client");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("draft-settings")).toBeVisible();
    await expect(page.getByTestId("draft-client-automatic")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("draft-settings")).toBeHidden();

    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("instructions for commit");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("draft-instructions-all")).toBeFocused();
    await page.getByTestId("draft-instructions-all").fill("Not saved");
    await page.keyboard.press("Escape");
    expect(((await (await page.request.get("/api/draft/instructions")).json()) as { text: string }).text).toBe("");
  });
});

test.describe("the command panel", () => {
  test("drafts, and cancels a running draft, from the keyboard", async ({ signedIn: page, fake }) => {
    const repo = staged("panel");
    fake.set({ claude: { delayMs: 60_000 } });
    await open(page, repo);

    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("draft a commit");
    await expect(page.getByRole("option", { name: /Draft a commit message/ })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(cancelButton(page)).toBeVisible();

    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("cancel the commit");
    await expect(page.getByRole("option", { name: /Draft a commit message/ })).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(draftButton(page)).toBeVisible();
    await expect(summary(page)).toHaveValue("");
  });

  test("does not offer Draft while it is unavailable", async ({ signedIn: page }) => {
    const repo = sandbox.create("panel-unavailable");
    repo.write("a.txt", "x\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "y\n");
    await open(page, repo);

    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("combobox").fill("commit message");
    await expect(page.getByRole("option", { name: /Draft a commit message/ })).toHaveCount(0);
    await expect(page.getByRole("option", { name: /Choose the AI client/ })).toBeVisible();
  });
});

test.describe("the mascot during a draft", () => {
  test("thinks while the draft runs, holds the ticket out once when it fills the box, and rests", async ({ signedIn: page, fake }) => {
    const repo = staged("mascot-ready");
    fake.set({ claude: { delayMs: 1200 } });
    await open(page, repo);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");

    await draftButton(page).click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "think");
    await expect(mascot(page)).toHaveCount(1);

    await expect(summary(page)).toHaveValue("Add a greeting");
    await expect(mascot(page)).toHaveAttribute("data-pose", "ticket");
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    // Proves that no other reaction follows: nothing signals that none will come.
    await page.waitForTimeout(500);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
  });

  test("returns to rest without a reaction after a cancel and after a failure", async ({ signedIn: page, fake }) => {
    const repo = staged("mascot-no-reaction");
    fake.set({ claude: { delayMs: 60_000 } });
    await open(page, repo);

    await draftButton(page).click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "think");
    await cancelButton(page).click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    // Proves that no reaction follows (a pose starts after up to 400 ms).
    await page.waitForTimeout(400);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");

    fake.set({ claude: { fail: true } });
    await draftButton(page).click();
    await expect(page.getByTestId("draft-error")).toBeVisible();
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    // Proves that no reaction follows (a pose starts after up to 400 ms).
    await page.waitForTimeout(400);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
  });

  test("thinks still in calm mode and shows no ticket", async ({ signedIn: page, fake }) => {
    const repo = staged("mascot-calm");
    fake.set({ claude: { delayMs: 1200 } });
    await page.request.put("/api/preferences", { data: { ...(await (await page.request.get("/api/preferences")).json()), calmMode: true } });
    await page.reload();
    await open(page, repo);

    await draftButton(page).click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "think");
    await expect(mascot(page).locator("svg")).toHaveClass(/still/);
    await expect(summary(page)).toHaveValue("Add a greeting");
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    // Proves that the mascot stays at rest.
    await page.waitForTimeout(300);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
  });

  test("thinks with reduced motion and shows no ticket", async ({ openApp, fake }) => {
    const repo = staged("mascot-reduced");
    fake.set({ claude: { delayMs: 1200 } });
    const page = await openApp(undefined, { reducedMotion: "reduce" });
    await open(page, repo);

    await draftButton(page).click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "think");
    await expect(summary(page)).toHaveValue("Add a greeting");
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    // Proves that the mascot stays at rest.
    await page.waitForTimeout(300);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
  });
});

test.describe("the message box after the user's trial", () => {
  test("is one bordered box with the summary, a split, the description and the two actions with their keys inside", async ({ signedIn: page }) => {
    const repo = staged("one-box");
    await open(page, repo);

    const box = page.getByTestId("commit-message");
    await expect(box.getByTestId("commit-summary")).toBeVisible();
    await expect(box.getByTestId("commit-description")).toBeVisible();
    await expect(box.getByTestId("draft-button")).toBeVisible();
    await expect(box.getByTestId("commit-button")).toBeVisible();
    // The scan for the AI clients adds a hint line while it runs; the box is measured once Draft is available.
    await expect(draftButton(page)).toBeEnabled();
    // The fields have no border of their own besides the split line above the description.
    await expect(summary(page)).toHaveCSS("border-top-width", "0px");
    await expect(description(page)).toHaveCSS("border-top-width", "1px");
    await expect(page.getByTestId("commit-box")).toHaveCSS("border-top-width", "0px");
    await expectAligned(page);
    await page.setViewportSize({ width: 900, height: 700 });
    await expectAligned(page);
    // The box is empty and Draft is available, so Ctrl+Enter drafts: the shown key says so.
    await expect(keycaps(page.getByTestId("draft-key"))).toHaveAttribute("aria-label", /^(Ctrl|Command)\+Enter$/);
    await summary(page).fill("Fix it");
    await expect(keycaps(page.getByTestId("draft-key"))).toHaveAttribute("aria-label", /^(Ctrl\+Shift|Shift\+Command)\+Enter$/);
    await expect(keycaps(page.getByTestId("commit-key"))).toHaveAttribute("aria-label", /^(Ctrl|Command)\+Enter$/);
  });

  for (const [lines, width, height] of [
    [12, 1440, 900],
    [60, 1440, 900],
    [12, 1200, 700],
    [60, 1200, 700],
  ] as const) {
    test(`a ${lines}-line draft at ${width}x${height} keeps the buttons in the panel, and the panel does not scroll`, async ({ signedIn: page, fake }) => {
      const repo = staged(`long-draft-${lines}-${height}`);
      const body = Array.from({ length: lines }, (_, i) => `- Line ${i} of a long description of the change`).join("\n");
      fake.set({ claude: { answer: `Add a long greeting\n\n${body}` } });
      await page.setViewportSize({ width, height });
      await open(page, repo);
      const before = (await description(page).boundingBox())!.height;

      await draftButton(page).click();
      await expect(summary(page)).toHaveValue("Add a long greeting");

      await expect.poll(async () => (await description(page).boundingBox())!.height).toBeGreaterThan(before * 1.5);
      const panel = (await page.locator("app-details-panel aside").boundingBox())!;
      for (const id of ["draft-button", "commit-button"]) {
        const box = (await page.getByTestId(id).boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(panel.y);
        expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height);
      }
      const panelScrolls = await page.locator("app-details-panel aside").evaluate((aside) => aside.scrollHeight > aside.clientHeight);
      expect(panelScrolls).toBe(false);
      const field = await description(page).evaluate((element) => ({ scroll: element.scrollHeight, client: element.clientHeight }));
      // Twelve lines fit at the tall window and then show no scrollbar; otherwise the field scrolls inside itself.
      if (lines === 12 && height === 900) expect(field.scroll).toBeLessThanOrEqual(field.client);
      if (lines === 60) expect(field.scroll).toBeGreaterThan(field.client);
    });
  }

  test("the description fits its text exactly, with no scrollbar, for 3, 4 and 12 lines", async ({ signedIn: page }) => {
    const repo = staged("fit-exact");
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, repo);
    for (const lines of [3, 4, 12]) {
      await description(page).fill(Array.from({ length: lines }, (_, i) => `Line ${i}`).join("\n"));
      await expect
        .poll(() => description(page).evaluate((element) => element.scrollHeight - element.clientHeight), { message: `${lines} lines` })
        .toBeLessThanOrEqual(0);
    }
  });

  test("the box and the Cancel action show a moving border while a draft runs, and the border ends with it", async ({ signedIn: page, fake }) => {
    const repo = staged("border");
    fake.set({ claude: { delayMs: 60_000 } });
    await open(page, repo);
    const box = page.getByTestId("commit-message");
    await expect(box).not.toHaveClass(/drafting/);
    await expect(box).toHaveCSS("animation-name", "none");

    await draftButton(page).click();

    await expect(cancelButton(page)).toBeVisible();
    await expect(box).toHaveClass(/drafting/);
    await expect(box).not.toHaveCSS("animation-name", "none");
    await expect(cancelButton(page)).not.toHaveCSS("animation-name", "none");
    await cancelButton(page).click();
    await expect(box).not.toHaveClass(/drafting/);
    await expect(box).toHaveCSS("animation-name", "none");
  });

  test("the border stays still under reduced motion", async ({ openApp, fake }) => {
    const repo = staged("border-reduced");
    fake.set({ claude: { delayMs: 60_000 } });
    const page = await openApp(undefined, { reducedMotion: "reduce" });
    await open(page, repo);

    await draftButton(page).click();

    await expect(page.getByTestId("commit-message")).toHaveClass(/drafting/);
    await expect(page.getByTestId("commit-message")).toHaveCSS("animation-name", "none");
    await expect(cancelButton(page)).toHaveCSS("animation-name", "none");
    await cancelButton(page).click();
  });

  test("Ctrl+Enter on an empty box drafts and commits nothing; a second one commits the draft", async ({ signedIn: page }) => {
    const repo = staged("empty-enter");
    const head = repo.git("rev-parse", "HEAD");
    await open(page, repo);
    await expect(draftButton(page)).toBeEnabled();
    await summary(page).focus();

    await page.keyboard.press("ControlOrMeta+Enter");

    await expect(summary(page)).toHaveValue("Add a greeting");
    expect(repo.git("rev-parse", "HEAD")).toBe(head);
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect.poll(() => repo.git("log", "-1", "--format=%s").trim()).toBe("Add a greeting");
  });

  test("Ctrl+Shift+Enter drafts, and with typed text asks first with Replace as the default answer", async ({ signedIn: page }) => {
    const repo = staged("shift-enter");
    await open(page, repo);
    await expect(draftButton(page)).toBeEnabled();
    await summary(page).fill("My own summary");
    await summary(page).focus();

    await page.keyboard.press("ControlOrMeta+Shift+Enter");
    await expect(page.getByTestId("confirmation")).toBeVisible();
    await expect(page.getByTestId("confirmation-confirm")).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(summary(page)).toHaveValue("Add a greeting");
  });

  test("a held Ctrl+Shift+Enter opens the replace question and does not answer it", async ({ signedIn: page }) => {
    const repo = staged("held-key");
    await open(page, repo);
    await expect(draftButton(page)).toBeEnabled();
    await summary(page).fill("My own summary");
    await summary(page).focus();

    const stroke = keysOf("draft");
    for (const key of stroke) await page.keyboard.down(key);
    await expect(page.getByTestId("confirmation")).toBeVisible();
    for (let i = 0; i < 3; i++) await page.keyboard.down("Enter");
    // Proves that the repeated keys do not answer the question.
    await page.waitForTimeout(300);

    await expect(page.getByTestId("confirmation")).toBeVisible();
    await expect(summary(page)).toHaveValue("My own summary");
    // The dialog refuses the repeat of Enter itself, so that no browser can turn it into a click on the focused answer.
    const refused = await page.getByTestId("confirmation-confirm").evaluate((button) => {
      const press = (repeat: boolean) => {
        const event = new KeyboardEvent("keydown", { key: "Enter", repeat, bubbles: true, cancelable: true });
        button.dispatchEvent(event);
        return event.defaultPrevented;
      };
      return { repeat: press(true), fresh: press(false) };
    });
    expect(refused).toEqual({ repeat: true, fresh: false });
    for (const key of [...stroke].reverse()) await page.keyboard.up(key);
    await page.keyboard.press("Enter");
    await expect(summary(page)).toHaveValue("Add a greeting");
  });

  test("a draft started right after clearing the box does not ask to replace the old text", async ({ signedIn: page }) => {
    const repo = staged("clear-then-draft");
    await open(page, repo);
    await draftButton(page).click();
    await expect(summary(page)).toHaveValue("Add a greeting");

    await summary(page).fill("");
    await description(page).fill("");
    await draftButton(page).click();

    await expect(page.getByTestId("confirmation")).toHaveCount(0);
    await expect(summary(page)).toHaveValue("Add a greeting");
  });
});

test.describe("the message box pictures for review", () => {
  const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
  test.skip(!folder, "Review pictures only");

  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${scheme} theme`, () => {
      test.use({ colorScheme: scheme });

      test(`ready, running and the replace question`, async ({ signedIn: page, fake }) => {
        const repo = staged(`pictures-${scheme}`);
        fake.set({ claude: { delayMs: 60_000 } });
        await open(page, repo);
        const panel = page.locator("app-details-panel");
        await panel.screenshot({ path: join(folder!, `dev-006-ready-${scheme}.png`) });
        await page.setViewportSize({ width: 900, height: 700 });
        await expectAligned(page);
        await panel.screenshot({ path: join(folder!, `dev-006-ready-narrow-${scheme}.png`) });
        await page.setViewportSize({ width: 1800, height: 900 });
        await expectAligned(page);
        await panel.screenshot({ path: join(folder!, `dev-006-ready-wide-${scheme}.png`) });
        await page.setViewportSize({ width: 1440, height: 900 });

        await draftButton(page).click();
        await expect(page.getByTestId("commit-message")).toHaveClass(/drafting/);
        // For the picture: the drawing of a running draft has started.
        await page.waitForTimeout(800);
        await panel.screenshot({ path: join(folder!, `dev-006-running-${scheme}.png`) });
        await cancelButton(page).click();

        await summary(page).fill("My own summary");
        await description(page).fill("My own description");
        await draftButton(page).click();
        await expect(page.getByTestId("confirmation")).toBeVisible();
        await expect(page.locator("dialog [data-testid=mascot]")).toHaveAttribute("data-place", "question");
        await expect(page.locator("dialog .figure")).toHaveAttribute("data-phase", "idle");
        // For the picture: the dialog's drawing has finished moving.
        await page.waitForTimeout(1500);
        await page.screenshot({ path: join(folder!, `dev-006-replace-${scheme}.png`) });
        await page.getByTestId("confirmation-cancel").click();
      });
    });
  }
});
