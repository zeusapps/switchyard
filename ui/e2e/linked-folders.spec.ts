import type { Page } from "@playwright/test";
import { readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { Repo, Sandbox } from "./repository";
import { notice, sidebarRow, toolbar } from "./branches";
import { bar, gitMayFail, open } from "./integration";

// Step 9e: an action that would make git write behind a junction is refused, and the tab shows the whole message. Every
// repository, link and target is made here, in a temporary folder.
test.skip(process.platform !== "win32", "Only Windows has junctions");

const sandbox = new Sandbox();
const links: string[] = [];
test.afterAll(async () => {
  // The links first, each without what it points at.
  for (const link of links) unlinkSync(link);
  await sandbox.dispose();
});

/** `main` holds `docs/a.md`; `other` changes it. */
function withDocs(name: string): Repo {
  const repo = sandbox.create(name);
  repo.commit("First commit");
  repo.commit("Add the documents", { file: "docs/a.md" });
  repo.git("switch", "--quiet", "-c", "other");
  repo.commit("Change the documents", { file: "docs/a.md" });
  repo.git("switch", "--quiet", "main");
  return repo;
}

/** Puts a junction in place of `docs`, to a folder that holds work of its own. */
function link(repo: Repo, name: string): { target: string } {
  const target = sandbox.folder(`${name}-shared`);
  writeFileSync(join(target, "a.md"), "local work\n");
  const path = join(repo.path, "docs");
  rmSync(path, { recursive: true });
  symlinkSync(target, path, "junction");
  links.push(path);
  return { target };
}

const message = (action: string, target: string) =>
  `${action} did not run, and nothing was changed. 'docs' in this worktree is a link to ${target}, but the repository has committed files under 'docs'. `
  + "Git would write and delete files in that folder. To fix it, remove the link 'docs' (the files in that folder stay) and try again.";

const abortMessage = (target: string) =>
  `${message("Abort", target)} Do not abort in a terminal while the link stands: that would overwrite the files in that folder.`;

/** The notice holds the whole message, and none of it is cut off. */
async function expectRefusal(page: Page, text: string): Promise<void> {
  await expect(notice(page)).toHaveText(text);
  expect(await notice(page).evaluate((element) => element.scrollHeight <= element.clientHeight + 1 && element.scrollWidth <= element.clientWidth + 1)).toBe(true);
}

test("a refused check-out shows the whole message and changes nothing", async ({ signedIn: page }) => {
  const repo = withDocs("linked-checkout");
  const { target } = link(repo, "linked-checkout");
  await open(page, repo);

  await sidebarRow(page, "local", "other").dblclick();

  await expectRefusal(page, message("Check out", target));
  expect(repo.git("branch", "--show-current").trim()).toBe("main");
});

test("a refused stash shows the whole message and makes no stash", async ({ signedIn: page }) => {
  const repo = withDocs("linked-stash");
  const { target } = link(repo, "linked-stash");
  await open(page, repo);

  await toolbar(page, "stash").click();

  await expectRefusal(page, message("Stash", target));
  expect(repo.git("stash", "list")).toBe("");
});

/** A rebase of `feature` onto `main` that has stopped on `notes.txt`, with a junction put in place of `docs` afterwards. */
function stoppedRebase(name: string): { repo: Repo; target: string } {
  const repo = withDocs(name);
  repo.git("switch", "--quiet", "-c", "feature");
  repo.commit("Feature notes and documents", { file: "docs/a.md" });
  repo.commit("Feature notes");
  repo.git("switch", "--quiet", "main");
  repo.commit("Main notes");
  repo.git("switch", "--quiet", "feature");
  gitMayFail(repo, "rebase", "main");
  return { repo, target: link(repo, name).target };
}

async function abort(page: Page): Promise<void> {
  await page.getByTestId("operation-abort").click();
  await page.getByTestId("confirmation-confirm").click();
}

test("a refused Abort leaves the rebase stopped and the file behind the link as it was", async ({ signedIn: page }) => {
  const { repo, target } = stoppedRebase("linked-abort");
  await open(page, repo, "main");
  await expect(bar(page)).toBeVisible();

  await abort(page);

  await expectRefusal(page, abortMessage(target));
  await expect(bar(page)).toBeVisible();
  expect(readFileSync(join(target, "a.md"), "utf8")).toBe("local work\n");
});

// The pictures of one refusal in both themes. They are written only when SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
for (const theme of ["light", "dark"] as const) {
  test(`picture of a refused Abort in the ${theme} theme`, async ({ openApp }) => {
    test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");
    const page = await openApp(async (page) => {
      await page.context().request.put("/api/preferences", { data: { theme } });
    }, { colorScheme: theme });
    const { repo, target } = stoppedRebase(`linked-picture-${theme}`);
    await open(page, repo, "main");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await abort(page);
    await expectRefusal(page, abortMessage(target));

    await page.screenshot({ path: join(folder!, `linked-folder-refusal-${theme}.png`) });
  });
}
