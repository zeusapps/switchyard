import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./app";
import { menuItem, openPlain, prompt, sidebarRow } from "./branches";
import { conflicting, gitMayFail } from "./integration";
import { Repo, Sandbox } from "./repository";
import { commitAll, entries, entry, group, openWorkingTree } from "./writing";

// Working-tree follow-ups: Discard all, the message draft of a stash, and the commit box at the narrowest panel. The backend of these tests
// finds fake Claude Code and Codex programs first on its PATH (fake-clients.ts), so no real client runs.
const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];

const confirmation = (page: Page) => page.getByTestId("confirmation");
const draftButton = (page: Page) => page.getByTestId("stash-draft-button");
const field = (page: Page) => page.getByTestId("prompt-name");

/** A repository whose Unstaged group holds `modified` modified files and one untracked file. */
function dirty(name: string, modified: number): Repo {
  const repo = sandbox.create(name);
  for (let index = 0; index < modified; index++) repo.write(`file${String(index).padStart(2, "0")}.txt`, "one\n");
  commitAll(repo, "Start");
  for (let index = 0; index < modified; index++) repo.write(`file${String(index).padStart(2, "0")}.txt`, "one\ntwo\n");
  repo.write("fresh.txt", "new\n");
  return repo;
}

test.describe("Discard all", () => {
  test("asks with the number, ten files then the rest, the new file and that it cannot be undone", async ({ signedIn: page }) => {
    const repo = dirty("discard-all-ask", 12);
    await openWorkingTree(page, repo);

    await page.getByTestId("discard-all").click();

    await expect(confirmation(page).getByRole("heading")).toHaveText("Discard changes to 13 files?");
    await expect(confirmation(page)).toContainText("1 new file will be deleted permanently.");
    await expect(confirmation(page)).toContainText("This cannot be undone.");
    const items = confirmation(page).getByTestId("confirmation-items").locator("li");
    await expect(items).toHaveCount(11);
    await expect(items.nth(0)).toHaveText("fresh.txt (new file, will be deleted)");
    await expect(items.nth(10)).toHaveText("and 3 more");
    await page.keyboard.press("Escape");
    await expect(confirmation(page)).toHaveCount(0);
    expect(repo.git("status", "--porcelain").split("\n").filter(Boolean)).toHaveLength(13);
  });

  test("confirming discards every unstaged change, deletes the new file, keeps what is staged and leaves a conflicted file alone", async ({ signedIn: page }) => {
    const repo = conflicting(sandbox, "discard-all-confirm", ["shared.txt"]);
    repo.write("both.txt", "one\n");
    repo.write("plain.txt", "one\n");
    commitAll(repo, "Add files");
    gitMayFail(repo, "merge", "feature");
    repo.write("both.txt", "one\nstaged\n");
    repo.git("add", "both.txt");
    repo.write("both.txt", "one\nstaged\nunstaged\n");
    repo.write("plain.txt", "one\nedited\n");
    repo.write("fresh.txt", "new\n");
    const conflicted = readFileSync(join(repo.path, "shared.txt"), "utf8");
    await openWorkingTree(page, repo);

    await page.getByTestId("discard-all").click();
    await expect(confirmation(page).getByTestId("confirmation-items").locator("li")).toHaveCount(3);
    await confirmation(page).getByTestId("confirmation-confirm").click();

    await expect(group(page, "unstaged")).toHaveCount(0);
    await expect(entry(page, "staged", "both.txt")).toBeVisible();
    await expect(page.getByTestId("conflicted-mark")).toBeVisible();
    expect(existsSync(join(repo.path, "fresh.txt"))).toBe(false);
    expect(readFileSync(join(repo.path, "plain.txt"), "utf8")).toBe("one\n");
    expect(readFileSync(join(repo.path, "both.txt"), "utf8")).toBe("one\nstaged\n");
    expect(readFileSync(join(repo.path, "shared.txt"), "utf8")).toBe(conflicted);
  });

  test("is also in the pinned header while the list scrolls, and in the command panel", async ({ signedIn: page }) => {
    const repo = dirty("discard-all-pinned", 60);
    await openWorkingTree(page, repo);
    await page.getByTestId("file-list").evaluate((element) => {
      element.scrollTop = 600;
    });

    await expect(page.getByTestId("discard-all-sticky")).toBeVisible();
    await page.getByTestId("discard-all-sticky").click();
    await expect(confirmation(page).getByRole("heading")).toHaveText("Discard changes to 61 files?");
    await page.keyboard.press("Escape");

    await page.getByTestId("commands").click();
    await page.getByRole("combobox").fill("Discard all");
    await expect(page.getByRole("option", { name: /^Changes Discard all/ })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(confirmation(page).getByRole("heading")).toHaveText("Discard changes to 61 files?");
    await page.keyboard.press("Escape");
    expect(repo.git("status", "--porcelain").split("\n").filter(Boolean)).toHaveLength(61);
  });

  test("is not offered when nothing is unstaged", async ({ signedIn: page }) => {
    const repo = sandbox.create("discard-all-none");
    repo.write("a.txt", "one\n");
    commitAll(repo, "Start");
    repo.write("a.txt", "one\ntwo\n");
    repo.git("add", "a.txt");
    await openWorkingTree(page, repo);

    await expect(page.getByTestId("discard-all")).toHaveCount(0);
    await page.getByTestId("commands").click();
    await page.getByRole("combobox").fill("Discard all");
    await expect(page.getByRole("option", { name: /^Changes Discard all/ })).toHaveCount(0);
  });
});

/** Opens the stash prompt of a repository whose working tree holds a change and a new file. */
async function openStashPrompt(page: Page, name: string): Promise<Repo> {
  const repo = await openPlain(page, sandbox, name, (r) => {
    r.write("notes.txt", "changed\n");
    r.write("fresh.txt", "new\n");
  });
  await page.getByTestId("toolbar-stash-menu").click();
  await menuItem(page, "Stash with a message…").click();
  await expect(prompt(page)).toBeVisible();
  return repo;
}

test.beforeEach(async ({ backend, openApp, fake }) => {
  fake.set({});
  const page = await openApp();
  await page.request.put("/api/draft/client", { data: { client: null } });
  await page.request.get("/api/draft/clients?refresh=true");
  void backend;
});

for (const client of ["claude", "codex"] as const) {
  test.describe(`drafting a stash message with ${client === "claude" ? "Claude Code" : "Codex"}`, () => {
    test("fills the field with one short line from the working tree and stashes nothing", async ({ signedIn: page, fake }) => {
      await page.request.put("/api/draft/client", { data: { client } });
      fake.set({ [client]: { answer: "Rework the notes and add a fresh file\n\nA body that a stash does not need." } });
      const repo = await openStashPrompt(page, `stash-draft-${client}`);
      const status = repo.git("status", "--porcelain=v2", "--untracked-files=all");

      await draftButton(page).click();

      await expect(field(page)).toHaveValue("Rework the notes and add a fresh file");
      expect(fake.input(client)).toContain("+changed");
      expect(fake.input(client)).toContain("fresh.txt");
      expect(fake.input(client)).toContain("at most 72 characters");
      expect(fake.arguments(client)).not.toContain("changed");
      expect(repo.git("stash", "list").trim()).toBe("");
      expect(repo.git("status", "--porcelain=v2", "--untracked-files=all")).toBe(status);
      await expect(prompt(page)).toBeVisible();
      await page.keyboard.press("Enter");
      await expect(sidebarRow(page, "stash", "stash@{0}").filter({ hasText: "Rework the notes and add a fresh file" })).toBeVisible();
    });
  });
}

test.describe("the stash prompt while a draft runs", () => {
  test("shows Cancel and the thinking raccoon, and Cancel leaves the field as it was and the prompt open", async ({ signedIn: page, fake }) => {
    fake.set({ claude: { delayMs: 60_000 } });
    await openStashPrompt(page, "stash-draft-cancel");
    // The button that has the focus goes away under the click: the dialog takes it, so Enter presses nothing.
    await draftButton(page).focus();

    await draftButton(page).click();

    await expect(page.getByTestId("stash-draft-cancel")).toBeVisible();
    await expect(page.getByTestId("stash-draft-working")).toContainText("Claude Code is drafting a message.");
    const raccoon = prompt(page).getByTestId("mascot");
    await expect(raccoon).toHaveAttribute("data-pose", "think");
    await expect(raccoon).toBeVisible();
    await expect(prompt(page).locator(".figure")).toHaveAttribute("data-phase", "idle");

    await expect(page.locator("dialog")).toBeFocused();

    await page.getByTestId("stash-draft-cancel").click();

    await expect(draftButton(page)).toBeVisible();
    await expect(page.locator("dialog")).toBeFocused();
    await expect(field(page)).toHaveValue("");
    await expect(prompt(page)).toBeVisible();
    await expect(prompt(page).getByTestId("mascot")).toHaveCount(0);
  });

  test("Enter twice on Draft starts the draft and keeps the prompt with its name", async ({ signedIn: page, fake }) => {
    fake.set({ claude: { delayMs: 60_000 } });
    await openStashPrompt(page, "stash-draft-twice");
    await field(page).fill("my name");
    await page.keyboard.press("Tab");
    await expect(draftButton(page)).toBeFocused();

    await page.keyboard.press("Enter");
    // The typed name makes the prompt ask first.
    await page.getByTestId("stash-draft-replace-confirm").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("stash-draft-cancel")).toBeVisible();
    await page.keyboard.press("Enter");

    await expect(page.getByTestId("stash-draft-cancel")).toBeVisible();
    await expect(field(page)).toHaveValue("my name");
    await expect(page.locator("dialog")).toBeFocused();
    await expect(page.locator("dialog app-keys.enter")).toHaveCount(0);
    // Tab still reaches the controls, and Escape still closes.
    await page.keyboard.press("Tab");
    await expect(field(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(prompt(page)).toHaveCount(0);
  });

  test("closing the prompt ends the draft, and the next prompt starts empty", async ({ signedIn: page, fake }) => {
    fake.set({ claude: { delayMs: 60_000 } });
    await openStashPrompt(page, "stash-draft-close");
    await draftButton(page).click();
    await expect(page.getByTestId("stash-draft-cancel")).toBeVisible();

    await page.getByTestId("prompt-cancel").click();
    await expect(prompt(page)).toHaveCount(0);
    await page.getByTestId("toolbar-stash-menu").click();
    await menuItem(page, "Stash with a message…").click();

    await expect(draftButton(page)).toBeEnabled();
    await expect(field(page)).toHaveValue("");
  });

  for (const mode of ["calm", "reduced"] as const) {
    test(`thinks without motion with ${mode === "calm" ? "calm mode" : "reduced motion"}`, async ({ openApp, fake }) => {
      fake.set({ claude: { delayMs: 60_000 } });
      const page = await openApp(undefined, mode === "reduced" ? { reducedMotion: "reduce" } : undefined);
      if (mode === "calm") {
        await page.request.put("/api/preferences", { data: { ...(await (await page.request.get("/api/preferences")).json()), calmMode: true } });
        await page.reload();
      }
      await openStashPrompt(page, `stash-draft-${mode}`);

      await draftButton(page).click();

      const raccoon = prompt(page).getByTestId("mascot");
      await expect(raccoon).toHaveAttribute("data-pose", "think");
      await expect(raccoon.locator("svg")).toHaveClass(/still/);
    });
  }
});

test.describe("the stash prompt's draft rules", () => {
  test("says why Draft is unavailable when the client is signed out, and the stash can still be made", async ({ signedIn: page, fake }) => {
    fake.set({ claude: { signedIn: false } });
    await page.request.get("/api/draft/clients?refresh=true");
    await openStashPrompt(page, "stash-draft-signed-out");

    await expect(draftButton(page)).toBeDisabled();
    await expect(page.getByTestId("stash-draft-reason")).toContainText("Sign in to Claude Code");
    await field(page).fill("typed by hand");
    await page.keyboard.press("Enter");

    await expect(sidebarRow(page, "stash", "stash@{0}").filter({ hasText: "typed by hand" })).toBeVisible();
  });

  test("a failed draft leaves the field as it was, shows the reason and keeps the prompt open", async ({ signedIn: page, fake }) => {
    fake.set({ claude: { fail: true } });
    await openStashPrompt(page, "stash-draft-fail");
    await field(page).fill("");

    await draftButton(page).click();

    await expect(page.getByTestId("stash-draft-error")).toContainText("Claude Code");
    await expect(field(page)).toHaveValue("");
    await expect(prompt(page)).toBeVisible();
    // The commit box of the tab is not told about it.
    await expect(page.getByTestId("draft-error")).toHaveCount(0);
  });
});

test.describe("one draft per tab", () => {
  test("the stash prompt says why Draft is unavailable while a commit draft runs, and the commit box the same while a stash draft runs", async ({ signedIn: page, fake }) => {
    fake.set({ claude: { delayMs: 60_000 } });
    const repo = sandbox.create("one-draft-per-tab");
    repo.write("notes.txt", "one\n");
    commitAll(repo, "Start");
    repo.write("notes.txt", "one\ntwo\n");
    repo.git("add", "notes.txt");
    repo.write("fresh.txt", "new\n");
    await openWorkingTree(page, repo);
    // The review pictures in both themes.
    const pictures = async (name: string) => {
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.screenshot({ path: join(folder!, `followups-${name}-${scheme}.png`) });
      }
    };

    await page.getByTestId("draft-button").click();
    await expect(page.getByTestId("draft-cancel")).toBeVisible();
    await page.getByTestId("toolbar-stash-menu").click();
    await menuItem(page, "Stash with a message…").click();

    await expect(draftButton(page)).toBeDisabled();
    await expect(page.getByTestId("stash-draft-reason")).toHaveText("A commit message draft is running in this tab.");
    await expect(prompt(page).getByTestId("mascot")).toHaveCount(0);
    if (folder) await pictures("stash-while-commit-draft");
    await page.getByTestId("prompt-cancel").click();
    await page.getByTestId("draft-cancel").click();
    await expect(page.getByTestId("draft-button")).toBeEnabled();

    await page.getByTestId("toolbar-stash-menu").click();
    await menuItem(page, "Stash with a message…").click();
    await draftButton(page).click();
    await expect(page.getByTestId("stash-draft-cancel")).toBeVisible();

    await expect(page.getByTestId("draft-button")).toBeDisabled();
    await expect(page.getByTestId("draft-reason")).toHaveText("A stash message draft is running in this tab.");
    if (folder) await pictures("commit-box-while-stash-draft");
    await page.getByTestId("stash-draft-cancel").click();
  });
});

test.describe("the commit box at the narrowest details panel", () => {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${scheme} theme`, () => {
      test.use({ colorScheme: scheme });

      test("every control lies inside the commit box", async ({ signedIn: page }) => {
        const repo = sandbox.create(`narrow-${scheme}`);
        for (let index = 0; index < 12; index++) repo.write(`file${index}.txt`, "one\n");
        commitAll(repo, "Start");
        for (let index = 0; index < 12; index++) repo.write(`file${index}.txt`, "one\ntwo\n");
        repo.git("add", "--all");
        await openWorkingTree(page, repo);
        await expect(page.getByTestId("draft-button")).toBeVisible();
        await expect(entries(page)).toHaveCount(12);
        await page.getByTestId("commit-summary").fill("Say hello");

        const handle = page.getByRole("separator", { name: "Resize details panel" });
        await handle.focus();
        await page.keyboard.press("Home");
        await expect(handle).toHaveAttribute("aria-valuenow", (await handle.getAttribute("aria-valuemin"))!);

        await expectInside(page, boxControls);
        if (folder) await page.locator("app-details-panel").screenshot({ path: join(folder, `followups-commit-box-narrow-${scheme}.png`) });

        // The same at wider panels, where the key hints are shown and the buttons wrap before they run out of the box.
        for (const [key, times] of [["ArrowLeft", 2], ["ArrowLeft", 3], ["Shift+ArrowLeft", 1], ["ArrowLeft", 4]] as const) {
          for (let press = 0; press < times; press++) await page.keyboard.press(key);
          await expectInside(page, boxControls);
        }
      });
    });
  }
});

const boxControls = ["commit-summary", "commit-description", "commit-amend", "draft-settings-open", "draft-button", "commit-button"];

/**
 * Every control lies inside the commit box, and the box does not scroll sideways. All boxes are measured in one step of the page, so a
 * panel that is still being resized cannot give a mix of old and new places; the check retries until the layout is settled.
 */
async function expectInside(page: Page, testIds: string[]): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((ids) => {
        const outer = document.querySelector('[data-testid="commit-box"]')!;
        const box = outer.getBoundingClientRect();
        const outside = ids.filter((id) => {
          const rect = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
          return rect.left < box.left - 0.5 || rect.right > box.right + 0.5 || rect.top < box.top - 0.5 || rect.bottom > box.bottom + 0.5;
        });
        return { outside, sideways: outer.scrollWidth > outer.clientWidth };
      }, testIds),
    )
    .toEqual({ outside: [], sideways: false });
}

test.describe("pictures for review", () => {
  test.skip(!folder, "Review pictures only");

  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`${colorScheme} theme`, () => {
      test.use({ colorScheme });

      test("Discard all's question and the stash prompt idle, drafting, with a draft and unavailable", async ({ signedIn: page, fake }) => {
        const repo = dirty(`pictures-discard-${colorScheme}`, 12);
        await openWorkingTree(page, repo);
        await page.getByTestId("discard-all").click();
        await expect(confirmation(page)).toBeVisible();
        await expect(page.locator("dialog [data-testid=mascot]")).toHaveAttribute("data-place", "question");
        await expect(page.locator("dialog .figure")).toHaveAttribute("data-phase", "idle");
        await page.screenshot({ path: join(folder!, `followups-discard-all-${colorScheme}.png`) });
        await page.keyboard.press("Escape");

        fake.set({ claude: { delayMs: 3000, answer: "Rework the notes and add a fresh file" } });
        await page.getByTestId("toolbar-stash-menu").click();
        await menuItem(page, "Stash with a message…").click();
        await expect(prompt(page)).toBeVisible();
        await page.screenshot({ path: join(folder!, `followups-stash-idle-${colorScheme}.png`) });
        await draftButton(page).click();
        await expect(prompt(page).locator(".figure")).toHaveAttribute("data-phase", "idle");
        // For the picture: the drawing of a running draft has started.
        await page.waitForTimeout(1000);
        await page.screenshot({ path: join(folder!, `followups-stash-drafting-${colorScheme}.png`) });
        await expect(field(page)).toHaveValue("Rework the notes and add a fresh file");
        // For the picture: the reaction to the draft has ended.
        await page.waitForTimeout(1200);
        await page.screenshot({ path: join(folder!, `followups-stash-with-draft-${colorScheme}.png`) });
        await draftButton(page).click();
        await expect(page.getByTestId("stash-draft-replace")).toBeVisible();
        await page.screenshot({ path: join(folder!, `followups-stash-replace-${colorScheme}.png`) });
      });
    });
  }
});
