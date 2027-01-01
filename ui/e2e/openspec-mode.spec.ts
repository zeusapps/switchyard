import type { Locator, Page } from "@playwright/test";
import { mkdtempSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, keycaps, start, stop, test } from "./app";
import { keyOf } from "./keys";
import { drawn, screenshotPng, writeBytes } from "./pictures";
import { addWorktree, createProject } from "./removal";
import { Repo, Sandbox, removeFolder } from "./repository";
import { graph, openRepo, selectWorkingTree } from "./writing";

// The mode OpenSpec of the file list (spec openspec-changes, and the scenario "Switch to OpenSpec" of changed-files). A comment or a
// title names the scenarios of a test. Every repository, link and target is made here, in a temporary folder.
const sandbox = new Sandbox();
const links: string[] = [];
test.afterAll(async () => {
  // The links first, each without what it points at.
  for (const link of links) unlinkSync(link);
  await sandbox.dispose();
});

const list = (page: Page) => page.getByTestId("openspec-list");
const files = (page: Page) => page.getByTestId("file-list");
const modes = (page: Page) => page.getByRole("group", { name: "File list mode" }).getByRole("button");
const mode = (page: Page, name: "path" | "tree" | "openspec" | "all") => page.getByTestId(`mode-${name}`);
/** A row of the list by its path below the OpenSpec folder: a change, a section, a folder or a file. */
const row = (page: Page, path: string) => list(page).locator(`.row[data-path="${path}"]`);
const cursor = (page: Page) => list(page).locator(".row.cursor");
const header = (page: Page) => page.getByTestId("diff-path");
const prompt = (page: Page) => page.getByTestId("prompt-name");
/** The entries of the command panel: the rows of the lists are options too. */
const commands = (page: Page) => page.locator("#choices").getByRole("option");

/** The rows from the top: each by its path, or by its kind where it has none. */
const rows = (page: Page) =>
  list(page).locator(".row").evaluateAll((elements) => elements.map((element) => element.getAttribute("data-path") ?? element.getAttribute("data-testid")!.replace("openspec-", "")));

/** A link to a folder: a junction on Windows, a symbolic link elsewhere. */
function link(target: string, path: string): void {
  symlinkSync(target, path, "junction");
  links.push(path);
}

const tasks = (done: number, open: number, heading = "1. Work") =>
  `## ${heading}\n\n${"- [x] Done\n".repeat(done)}${"- [ ] Open\n".repeat(open)}`;

/** A repository whose one commit holds these files; with `dirty`, a new file makes the row of the uncommitted changes. */
function project(name: string, content: Record<string, string>, dirty = true): Repo {
  const repo = sandbox.create(name);
  repo.commitFiles(`Plans of ${name}`, { "readme.md": "The application.\n", ...content });
  if (dirty) repo.write("notes.txt", "one\n");
  return repo;
}

/** Opens the folder of a repository made by `project` and selects its uncommitted changes. */
async function open(page: Page, repo: Repo, subject: string): Promise<void> {
  await openRepo(page, repo);
  await expect(graph(page).getByText(subject, { exact: true })).toBeVisible();
  await selectWorkingTree(page);
}

async function command(page: Page, title: string): Promise<void> {
  await page.keyboard.press(keyOf("command-panel"));
  await page.getByRole("combobox").fill(title);
  await expect(commands(page).first()).toContainText(title);
  await page.getByRole("combobox").press("Enter");
}

async function setPlace(page: Page, place: string): Promise<void> {
  await command(page, "Set the OpenSpec folder");
  await prompt(page).fill(place);
  await prompt(page).press("Enter");
}

async function showMode(page: Page): Promise<void> {
  await mode(page, "openspec").click();
  await expect(list(page)).toBeVisible();
}

const offered = async (page: Page, names: string[]) => expect(modes(page)).toHaveText(names);
/** The mode that the app has saved. It saves a choice after a short pause, so a test that restarts the app waits for it. */
const saved = (page: Page, value: string) => expect.poll(async () => (await (await page.request.get("/api/preferences")).json()).fileListMode).toBe(value);
const WITH = ["List", "Tree", "OpenSpec", "All files"];
const WITHOUT = ["List", "Tree", "All files"];

test("the mode is offered between Tree and All files where the checkout has the folder, and a tab without it shows Tree", async ({ signedIn: page }) => {
  // Scenarios "A checkout with the folder", "A checkout without the folder", "A folder of that name with other content",
  // "To a tab without the folder and back" and "Another mode is chosen".
  const plans = project("with-plans", { "openspec/changes/dep-123/proposal.md": "# Proposal\n" });
  const bare = project("without-plans", { "src/app.txt": "code\n" });
  const other = project("other-content", { "openspec/readme.md": "Nothing to plan.\n" });

  await open(page, plans, "Plans of with-plans");
  await offered(page, WITH);
  await expect(keycaps(mode(page, "openspec"))).toHaveAttribute("aria-label", "O");
  await showMode(page);
  await expect(row(page, "changes/dep-123")).toBeVisible();

  await open(page, bare, "Plans of without-plans");
  await offered(page, WITHOUT);
  await expect(mode(page, "tree")).toHaveAttribute("aria-pressed", "true");
  await expect(files(page)).toBeVisible();
  await expect(list(page)).toHaveCount(0);

  await open(page, other, "Plans of other-content");
  await offered(page, WITHOUT);

  await page.getByTestId("tab").filter({ hasText: "with-plans" }).click();
  await expect(mode(page, "openspec")).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "changes/dep-123")).toBeVisible();

  await page.getByTestId("tab").filter({ hasText: "without-plans" }).click();
  await expect(mode(page, "tree")).toHaveAttribute("aria-pressed", "true");
  await mode(page, "path").click();
  await page.getByTestId("tab").filter({ hasText: "with-plans" }).click();
  await offered(page, WITH);
  await expect(mode(page, "path")).toHaveAttribute("aria-pressed", "true");
  await expect(files(page)).toBeVisible();
});

test("an ignored folder is listed with no badge, All files leaves it out, and another commit shows the same rows", async ({ signedIn: page }) => {
  // Scenarios "An ignored folder" (of the mode and of the badges) and "Another commit is chosen".
  const repo = project("ignored", { ".gitignore": "openspec/\n" });
  repo.write("openspec/changes/dep-123/tasks.md", tasks(1, 1));

  await open(page, repo, "Plans of ignored");
  await showMode(page);
  await expect(page.getByTestId("openspec-caption")).toHaveText("Shows the disk as it is now.");
  await row(page, "changes/dep-123").click();
  await expect(row(page, "changes/dep-123/tasks.md")).toBeVisible();
  await expect(row(page, "changes/dep-123/tasks.md").locator("app-file-status-badge")).toHaveCount(0);
  const shown = await rows(page);

  await graph(page).getByText("Plans of ignored", { exact: true }).click();
  await expect(page.getByTestId("working-tree-summary")).toBeHidden();
  await expect(page.getByTestId("openspec-caption")).toBeVisible();
  await expect.poll(() => rows(page)).toEqual(shown);

  await mode(page, "all").click();
  await expect(files(page).locator(".row").filter({ hasText: "readme.md" })).toHaveCount(1);
  await expect(files(page).locator(".row").filter({ hasText: "openspec" })).toHaveCount(0);
});

test("a link to the folder is offered and read, and its files have no badge", async ({ signedIn: page }) => {
  // Scenario "A link to the folder".
  const repo = createProject(sandbox, "linked-plans");
  repo.commitFiles("Ignore the shared folder", { ".gitignore": "openspec\nopenspec/\n" });
  const worktree = addWorktree(sandbox, repo, "linked-work");
  repo.write("../linked-plans-shared/changes/dep-123/proposal.md", "# Shared proposal\n");
  link(join(sandbox.root, "linked-plans-shared"), join(worktree, "openspec"));
  writeFileSync(join(worktree, "notes.txt"), "one\n");

  await openRepo(page, new Repo(worktree, () => 0));
  await expect(page.getByTestId("tab")).toHaveCount(1);
  await selectWorkingTree(page);
  await offered(page, WITH);
  await showMode(page);
  await row(page, "changes/dep-123").click();
  await row(page, "changes/dep-123/proposal.md").click();
  await expect(header(page)).toHaveText("openspec/changes/dep-123/proposal.md");
  await expect(page.getByTestId("markdown-document")).toContainText("Shared proposal");
  await expect(row(page, "changes/dep-123/proposal.md").locator("app-file-status-badge")).toHaveCount(0);
});

test("the command of the place takes a path inside the checkout, refuses one that leaves it, and writes nothing into the repository", async ({ signedIn: page }) => {
  // Scenarios "A place with nothing there", "A path that leaves the checkout", "Back to the default" and "Nothing is written into the repository".
  const repo = project("placed", { "openspec/changes/dep-123/proposal.md": "# Proposal\n", "docs/openspec/changes/elsewhere/proposal.md": "# Elsewhere\n" });
  const state = () => [repo.git("status", "--porcelain", "--ignored"), repo.git("config", "--local", "--list")];
  await open(page, repo, "Plans of placed");
  await showMode(page);
  const before = state();

  await setPlace(page, "docs/openspec");
  await expect(prompt(page)).toBeHidden();
  await expect(row(page, "changes/elsewhere")).toBeVisible();
  await expect(row(page, "changes/dep-123")).toHaveCount(0);

  await setPlace(page, "../plans");
  await expect(page.getByTestId("prompt-problem")).toContainText("must be inside the checkout");
  await expect(prompt(page)).toHaveValue("../plans");
  await page.keyboard.press("Escape");
  await expect(prompt(page)).toBeHidden();
  await expect(row(page, "changes/elsewhere")).toBeVisible();
  await command(page, "Set the OpenSpec folder");
  await expect(prompt(page)).toHaveValue("docs/openspec");

  await prompt(page).fill("no/such/folder");
  await prompt(page).press("Enter");
  await expect(prompt(page)).toBeHidden();
  await expect(mode(page, "openspec")).toHaveCount(0);
  await expect(mode(page, "tree")).toHaveAttribute("aria-pressed", "true");
  await command(page, "Set the OpenSpec folder");
  await expect(prompt(page)).toHaveValue("no/such/folder");

  await prompt(page).fill("");
  await prompt(page).press("Enter");
  await expect(prompt(page)).toBeHidden();
  await expect(row(page, "changes/dep-123")).toBeVisible();
  await expect(mode(page, "openspec")).toHaveAttribute("aria-pressed", "true");
  expect(state()).toEqual(before);
});

test("another place holds for every worktree, and it and the mode OpenSpec are there after a restart", async ({ browser }) => {
  // Scenarios "Another place" and, of changed-files, "Switch to OpenSpec".
  const repo = project("restarted", { "docs/openspec/changes/dep-123/proposal.md": "# Proposal\n" }, false);
  const worktree = addWorktree(sandbox, repo, "second");
  const dataDirectory = mkdtempSync(join(tmpdir(), "switchyard-e2e-openspec-"));
  let running = await start(dataDirectory);
  const visit = async () => {
    const context = await browser.newContext({ baseURL: new URL(running.connectUrl).origin });
    const page = await context.newPage();
    await page.goto(running.connectUrl);
    return { context, page };
  };
  const look = async (page: Page, tab: "restarted" | "second") => {
    const chosen = page.getByTestId("tab").filter({ hasText: tab === "second" ? "second" : "main" });
    await chosen.click();
    // Both graphs have this row, so a click before the app has switched selects the commit in the tab that was shown.
    await expect(chosen.getByRole("tab")).toHaveAttribute("aria-selected", "true");
    await graph(page).getByText("Plans of restarted", { exact: true }).click();
  };
  try {
    let { context, page } = await visit();
    await page.request.put("/api/preferences", { data: { authorPictures: false } });
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await page.request.post("/api/repositories", { data: { path: worktree } });
    await expect(page.getByTestId("tab")).toHaveCount(2);
    await look(page, "second");
    await offered(page, WITHOUT);

    await setPlace(page, "docs/openspec");
    await showMode(page);
    await expect(row(page, "changes/dep-123")).toBeVisible();
    await look(page, "restarted");
    await expect(row(page, "changes/dep-123")).toBeVisible();

    await saved(page, "openspec");
    await context.close();
    await stop(running);
    running = await start(dataDirectory);
    ({ context, page } = await visit());
    await look(page, "second");
    await expect(mode(page, "openspec")).toHaveAttribute("aria-pressed", "true");
    await expect(row(page, "changes/dep-123")).toBeVisible();
    await look(page, "restarted");
    await expect(row(page, "changes/dep-123")).toBeVisible();
    await context.close();
  } finally {
    await stop(running);
    await removeFolder(dataDirectory);
  }
});

test("the change of the worktree stands open first, then the other changes in one row, the specs and the archive", async ({ signedIn: page }) => {
  // Scenarios "A worktree with its change" and "The archive is read when it is opened".
  const content: Record<string, string> = { "openspec/specs/search/spec.md": "# Search\n" };
  for (const name of ["rows-mine", "alpha", "beta", "gamma"]) content[`openspec/changes/${name}/proposal.md`] = "# Proposal\n";
  for (let index = 1; index <= 60; index++) content[`openspec/changes/archive/done-${String(index).padStart(2, "0")}/proposal.md`] = "# Done\n";
  const repo = project("rows-mine", content);

  await open(page, repo, "Plans of rows-mine");
  await showMode(page);
  await expect.poll(() => rows(page)).toEqual(["changes/rows-mine", "changes/rows-mine/proposal.md", "others", "specs", "changes/archive"]);
  await expect(page.getByTestId("openspec-others")).toContainText("3 other changes");

  await row(page, "changes/archive").click();
  await expect(row(page, "changes/archive/done-01")).toBeVisible();
  await page.getByTestId("openspec-others").click();
  await expect(row(page, "changes/alpha")).toBeVisible();

  // The list is virtual: the cursor is kept in view to its end.
  await list(page).press("End");
  await expect(cursor(page)).toHaveAttribute("data-path", "changes/archive/done-60");
  await expect(cursor(page)).toBeInViewport({ ratio: 1 });
});

test("with no change of its own the changes are listed, the last edited first, and an empty folder says that there is none", async ({ signedIn: page }) => {
  // Scenarios "No change of its own" and "No open change".
  const content: Record<string, string> = {};
  for (const name of ["alpha", "beta", "gamma"]) content[`openspec/changes/${name}/proposal.md`] = "# Proposal\n";
  const repo = project("no-own", content);
  for (const [name, day] of [["alpha", 2], ["beta", 3], ["gamma", 1]] as const) {
    const time = new Date(Date.UTC(2026, 9, day));
    utimesSync(join(repo.path, "openspec", "changes", name, "proposal.md"), time, time);
  }
  const empty = project("no-open", { "openspec/changes/archive/done/proposal.md": "# Done\n", "openspec/specs/search/spec.md": "# Search\n" });

  await open(page, repo, "Plans of no-own");
  await showMode(page);
  await expect.poll(() => rows(page)).toEqual(["changes/beta", "changes/alpha", "changes/gamma", "specs", "changes/archive"]);
  await expect(list(page).locator('.row[aria-expanded="true"]')).toHaveCount(0);

  await open(page, empty, "Plans of no-open");
  await expect(list(page)).toContainText("There is no open change.");
  await expect.poll(() => rows(page)).toEqual(["note", "specs", "changes/archive"]);
});

test("a change lists its planning files in reading order, a folder its pictures by name, and a link is not followed", async ({ signedIn: page }) => {
  // Scenarios "Reading order", "A folder of screenshots" and "A link inside the folder".
  const content: Record<string, string> = {};
  for (const file of ["brief.md", "design.md", "proposal.md", "tasks.md", "reports/ledger.md", "specs/search/spec.md", "screenshots/b.png", "screenshots/a.png"]) {
    content[`openspec/changes/reading/${file}`] = "text\n";
  }
  const repo = project("reading", content);

  await open(page, repo, "Plans of reading");
  await showMode(page);
  const inChange = (name: string) => `changes/reading/${name}`;
  await expect(row(page, inChange("brief.md"))).toBeVisible();
  const order = ["proposal.md", "design.md", "specs", "tasks.md", "reports", "screenshots", "brief.md"].map(inChange);
  await expect.poll(() => rows(page)).toEqual(["changes/reading", ...order, "specs", "changes/archive"]);

  await row(page, inChange("screenshots")).click();
  await expect(row(page, inChange("screenshots/a.png"))).toBeVisible();
  await expect.poll(async () => (await rows(page)).filter((path) => path.endsWith(".png"))).toEqual(["a.png", "b.png"].map((name) => inChange(`screenshots/${name}`)));

  link(sandbox.folder("reading-elsewhere"), join(repo.path, "openspec", "changes", "reading", "shared"));
  await row(page, "changes/reading").click();
  await expect(row(page, "changes/reading")).toHaveAttribute("aria-expanded", "false");
  await row(page, "changes/reading").click();
  const linked = row(page, inChange("shared"));
  await expect(linked.getByTestId("link-target")).toContainText("reading-elsewhere");
  await expect(linked).toContainText("link");
  await expect(linked).not.toHaveAttribute("aria-expanded");
});

test("the change of the worktree is found by the folder's name or by the branch", async ({ signedIn: page }) => {
  // The six scenarios of "The change of a worktree".
  const cases: { folder: string; branch: string; changes: string[]; own: string | null }[] = [
    // "The folder is named like the change"
    { folder: "DEP-123", branch: "main", changes: ["dep-123", "other"], own: "dep-123" },
    // "The branch has a prefix and a description"
    { folder: "described", branch: "feature/DEP-123-add-openspec-support", changes: ["dep-123", "dep-12"], own: "dep-123" },
    // "Another prefix"
    { folder: "prefixed", branch: "bugfix/DEP-123-fix-tree-scroll", changes: ["dep-123", "other"], own: "dep-123" },
    // "The branch ends with the change's name"
    { folder: "ending", branch: "change/zoom-images", changes: ["zoom-images", "other"], own: "zoom-images" },
    // "Several changes fit the branch"
    { folder: "several", branch: "feature/DEP-123-followup-texts", changes: ["dep-123", "dep-123-followup"], own: "dep-123-followup" },
    // "Nothing fits"
    { folder: "unfitting", branch: "feature/search", changes: ["dep-123", "other"], own: null },
  ];
  for (const { folder, branch, changes, own } of cases) {
    const repo = project(folder, Object.fromEntries(changes.map((name) => [`openspec/changes/${name}/proposal.md`, "# Proposal\n"])));
    if (branch !== "main") repo.git("switch", "--quiet", "-c", branch);
    await open(page, repo, `Plans of ${folder}`);
    if (await mode(page, "openspec").getAttribute("aria-pressed") !== "true") await showMode(page);
    // The list of this repository: its own change is the first row and open; without one, every change is listed and folded.
    for (const name of changes.filter((name) => name !== own)) {
      if (own === null) await expect(row(page, `changes/${name}`)).toHaveAttribute("aria-expanded", "false");
    }
    if (own === null) await expect(page.getByTestId("openspec-others")).toHaveCount(0);
    else {
      await expect(list(page).locator(".row").first()).toHaveAttribute("data-path", `changes/${own}`);
      await expect(row(page, `changes/${own}`)).toHaveAttribute("aria-expanded", "true");
      await expect(page.getByTestId("openspec-others")).toContainText("1 other change");
    }
    await page.getByTestId("tab").getByRole("button", { name: /close/i }).click();
    await expect(page.getByTestId("confirm-close")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("tab")).toHaveCount(0);
  }
});

test("each change shows its task progress and, from a ledger of format 1, its status line", async ({ signedIn: page }) => {
  // The scenarios of "Task progress" ("Work in progress", "No tasks yet", "All tasks checked", "Forms of a checkbox") and of
  // "The status line of a change" ("A change with a ledger", "A change without a ledger", "A ledger of another format").
  const ledger = (first: string) => `${first}\n\n## Now\n\n- Stage: Gate A\n- Waiting for the user: the approval of the plan\n`;
  const repo = project("progress", {
    "openspec/changes/working/tasks.md": `${tasks(7, 0, "1. Plan")}${tasks(0, 5, "3. Reviews")}`,
    "openspec/changes/working/reports/ledger.md": ledger("Ledger format: 1"),
    "openspec/changes/planned/proposal.md": "# Proposal\n",
    "openspec/changes/finished/tasks.md": tasks(12, 0),
    "openspec/changes/forms/tasks.md": "## 1. Forms\n\n- [x] one\n- [X] two\n  * [x] three\n  - [ ] four\n",
    "openspec/changes/foreign/tasks.md": tasks(1, 1),
    "openspec/changes/foreign/reports/ledger.md": ledger("Ledger format: 2"),
  });
  await open(page, repo, "Plans of progress");
  await showMode(page);
  const progress = (name: string) => row(page, `changes/${name}`).getByTestId("openspec-progress");

  await expect(progress("working")).toHaveText("7 of 12");
  await expect(row(page, "changes/working").getByTestId("openspec-heading")).toHaveText("3. Reviews");
  await expect(progress("planned")).toHaveText("planning");
  await expect(progress("finished")).toHaveText("✓ 12 of 12");
  await expect(progress("finished")).toHaveAttribute("title", "All tasks are done");
  await expect(progress("forms")).toHaveText("3 of 4");

  await expect(page.getByTestId("openspec-status")).toHaveText(["Gate A · Waiting for you: the approval of the plan"]);
  // The line stands under the name of its change.
  const shown = await rows(page);
  expect(shown[shown.indexOf("changes/working") + 1]).toBe("status");

  await row(page, "changes/foreign").click();
  await row(page, "changes/foreign/reports").click();
  await row(page, "changes/foreign/reports/ledger.md").click();
  await expect(header(page)).toHaveText("openspec/changes/foreign/reports/ledger.md");
  await expect(page.getByTestId("markdown-document")).toContainText("Ledger format: 2");
});

test("a chosen file is shown read only as it is on the disk, and a changed file that git tracks has its badge", async ({ signedIn: page }) => {
  // Scenarios "A plan as a document", "A screenshot", "A file with an uncommitted change", "A file that is too large",
  // "A changed file that git tracks" and "A new file".
  const repo = project("opened", {
    "openspec/changes/opened/proposal.md": "# Proposal\n\nThe **plan**.\n",
    "openspec/changes/opened/tasks.md": tasks(1, 3),
    "openspec/changes/opened/large.txt": "",
    "openspec/changes/opened/screenshots/before.png": "",
    "openspec/changes/opened/reports/first.md": "# First\n",
  }, false);
  writeBytes(repo, "openspec/changes/opened/screenshots/before.png", await screenshotPng(page, 900, 600, "Picture"));
  repo.write("openspec/changes/opened/large.txt", `${"x".repeat(99)}\n`.repeat(60_000));
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Add the large files");
  // What an agent did since the last commit: two more tasks checked, and a new report.
  repo.write("openspec/changes/opened/tasks.md", tasks(3, 1));
  repo.write("openspec/changes/opened/reports/second.md", "# Second\n");

  await open(page, repo, "Add the large files");
  await showMode(page);
  const file = (name: string) => row(page, `changes/opened/${name}`);

  await expect(file("tasks.md").locator("app-file-status-badge [data-status]")).toHaveAttribute("data-status", "modified");
  await expect(file("proposal.md").locator("app-file-status-badge")).toHaveCount(0);
  await file("reports").click();
  await expect(file("reports/second.md").locator("app-file-status-badge [data-status]")).toHaveAttribute("data-status", "added");

  const readOnly = async () => {
    await expect(page.getByTestId("diff-target")).toHaveText("On disk now");
    await expect(page.getByTestId("diff-status")).toHaveCount(0);
    await expect(list(page).getByRole("button")).toHaveCount(0);
    for (const id of ["stage-file", "unstage-file", "discard-file", "stage-hunk", "discard-hunk"]) await expect(page.getByTestId(id)).toHaveCount(0);
  };

  await file("proposal.md").click();
  await expect(header(page)).toHaveText("openspec/changes/opened/proposal.md");
  await expect(page.getByTestId("markdown-document").locator("strong")).toHaveText("plan");
  await expect(page.getByTestId("markdown-document").locator("[data-change-id]")).toHaveCount(0);
  await readOnly();

  await file("tasks.md").click();
  await expect(header(page)).toHaveText("openspec/changes/opened/tasks.md");
  await expect(page.getByTestId("markdown-document").getByRole("checkbox", { checked: true })).toHaveCount(3);
  await expect(page.getByTestId("markdown-document").locator("[data-change-id]")).toHaveCount(0);
  await readOnly();

  await file("screenshots").click();
  await file("screenshots/before.png").click();
  await expect(page.getByTestId("raster-previews").locator("img")).toBeVisible();
  const level = page.getByTestId("zoom-level");
  await expect(level).toHaveText(/%$/);
  const fitted = await level.textContent();
  await page.getByTestId("zoom-in").click();
  await expect(level).not.toHaveText(fitted!);
  await readOnly();

  await file("large.txt").click();
  await expect(page.getByTestId("diff-special")).toHaveAttribute("data-kind", "tooLarge");
  await expect(page.getByTestId("show-anyway")).toBeVisible();
  await readOnly();
});

test("the mode, its rows and its files are used by the keys alone", async ({ signedIn: page }) => {
  // Scenarios "Switch by key", "Read the files of a change by the arrows", "Fold and unfold" and "The panel keys".
  const repo = project("by-keys", {
    "openspec/changes/by-keys/proposal.md": "# Proposal\n",
    "openspec/changes/by-keys/design.md": "# Design\n",
    "openspec/changes/archive/done/proposal.md": "# Done\n",
  });
  await open(page, repo, "Plans of by-keys");
  // The key of the mode finds the folder only once it is read.
  await offered(page, WITH);
  await page.getByTestId("file-entry").click();
  await expect(files(page)).toBeFocused();

  await page.keyboard.press(keyOf("show-openspec"));
  await expect(list(page)).toBeFocused();
  await expect(mode(page, "openspec")).toHaveAttribute("aria-pressed", "true");
  await expect(cursor(page)).toHaveAttribute("data-path", "changes/by-keys");

  await expect(row(page, "changes/by-keys/design.md")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(cursor(page)).toHaveAttribute("data-path", "changes/by-keys/proposal.md");
  await expect(header(page)).toHaveText("openspec/changes/by-keys/proposal.md");
  await page.keyboard.press("ArrowDown");
  await expect(cursor(page)).toHaveAttribute("data-path", "changes/by-keys/design.md");
  await expect(header(page)).toHaveText("openspec/changes/by-keys/design.md");
  await expect(list(page)).toBeFocused();

  // Into the file and back to its row, as from the changed files.
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("markdown-document")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(list(page)).toBeFocused();
  await expect(cursor(page)).toHaveAttribute("data-path", "changes/by-keys/design.md");

  await page.keyboard.press("End");
  await expect(cursor(page)).toHaveAttribute("data-path", "changes/archive");
  await page.keyboard.press("ArrowRight");
  await expect(row(page, "changes/archive/done")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(row(page, "changes/archive/done")).toHaveCount(0);
  await expect(list(page)).toBeFocused();

  await page.keyboard.press(keyOf("panel-sidebar"));
  await expect(list(page)).not.toBeFocused();
  await page.keyboard.press(keyOf("panel-files"));
  await expect(list(page)).toBeFocused();

  // The key of tree or flat list leaves the mode, and the keyboard stays with the files. The command brings it back.
  await page.keyboard.press(keyOf("toggle-tree"));
  await expect(mode(page, "path")).toHaveAttribute("aria-pressed", "true");
  await expect(files(page)).toBeFocused();
  await command(page, "Show OpenSpec");
  await expect(list(page)).toBeFocused();
});

test("without the folder the command panel does not list the mode", async ({ signedIn: page }) => {
  // Scenario "No folder".
  const repo = project("unlisted", { "src/app.txt": "code\n" });
  await open(page, repo, "Plans of unlisted");

  await page.keyboard.press(keyOf("command-panel"));
  await page.getByRole("combobox").fill("Show OpenSpec");
  // The search for commits is listed for every text, so the panel has drawn its entries.
  await expect(commands(page).filter({ hasText: "Find commits for" })).toBeVisible();
  await expect(commands(page).locator(".title").getByText("Show OpenSpec", { exact: true })).toHaveCount(0);
});

test("without the folder the key of the mode says why and leaves the list", async ({ signedIn: page }) => {
  // Scenario "The key without a folder".
  const repo = project("keyless", { "src/app.txt": "code\n" });
  await open(page, repo, "Plans of keyless");

  await page.getByTestId("file-entry").click();
  await expect(files(page)).toBeFocused();
  await page.keyboard.press(keyOf("show-openspec"));
  await expect(page.locator(".toast")).toHaveText("This checkout has no OpenSpec folder.");
  await expect(files(page)).toBeFocused();
  await expect(mode(page, "path")).toHaveAttribute("aria-pressed", "true");
  await expect(list(page)).toHaveCount(0);
});

test("a task that another program checks and a change that it makes show without an action of the user", async ({ signedIn: page }) => {
  // Scenarios "A task is checked" and "A new change" of "The list follows the disk".
  const repo = project("followed", { "openspec/changes/followed/tasks.md": tasks(7, 5) });
  await open(page, repo, "Plans of followed");
  await showMode(page);
  const progress = row(page, "changes/followed").getByTestId("openspec-progress");
  await expect(progress).toHaveText("7 of 12");
  await row(page, "changes/followed/tasks.md").click();

  repo.write("openspec/changes/followed/tasks.md", tasks(8, 4));
  await expect(progress).toHaveText("8 of 12");
  await expect(cursor(page)).toHaveAttribute("data-path", "changes/followed/tasks.md");
  await expect(header(page)).toHaveText("openspec/changes/followed/tasks.md");

  repo.write("openspec/changes/later/proposal.md", "# Later\n");
  await expect(page.getByTestId("openspec-others")).toContainText("1 other change");
  await page.getByTestId("openspec-others").click();
  await expect(row(page, "changes/later")).toBeVisible();
  await expect(row(page, "changes/followed/tasks.md")).toBeVisible();
});

test("a task checked where the link of an ignored folder points shows in the tab of the worktree", async ({ signedIn: page }) => {
  // Scenario "Behind a link, in an ignored folder" of "The list follows the disk".
  const repo = createProject(sandbox, "far-plans");
  repo.commitFiles("Ignore the shared folder", { ".gitignore": "openspec\nopenspec/\n" });
  const worktree = addWorktree(sandbox, repo, "far-work");
  repo.write("../far-plans-shared/changes/dep-123/tasks.md", tasks(1, 2));
  link(join(sandbox.root, "far-plans-shared"), join(worktree, "openspec"));

  writeFileSync(join(worktree, "notes.txt"), "one\n");

  await openRepo(page, new Repo(worktree, () => 0));
  await expect(page.getByTestId("tab")).toHaveCount(1);
  await selectWorkingTree(page);
  await showMode(page);
  const progress = row(page, "changes/dep-123").getByTestId("openspec-progress");
  await expect(progress).toHaveText("1 of 3");

  repo.write("../far-plans-shared/changes/dep-123/tasks.md", tasks(2, 1));
  await expect(progress).toHaveText("2 of 3");
});

const uncommitted = (page: Page) => page.keyboard.press(keyOf("go-uncommitted"));
const changedCursor = (page: Page) => files(page).locator(".row.cursor");

/** Opens a repository with the folder whose two tracked files are changed, and shows the mode with the keyboard on its list. */
async function openChanged(page: Page, name: string): Promise<Repo> {
  const repo = project(name, { "openspec/changes/dep-123/proposal.md": "# Proposal\n", "src/one.txt": "one\n", "src/two.txt": "two\n" }, false);
  repo.write("src/one.txt", "one more\n");
  repo.write("src/two.txt", "two more\n");
  await open(page, repo, `Plans of ${name}`);
  await showMode(page);
  await list(page).focus();
  return repo;
}

async function expectFirstChanged(page: Page, path: string): Promise<void> {
  await expect(mode(page, "tree")).toHaveAttribute("aria-pressed", "true");
  await expect(list(page)).toHaveCount(0);
  await expect(files(page)).toBeFocused();
  await expect(changedCursor(page)).toContainText(path.split("/").at(-1)!);
  await expect(header(page)).toHaveText(path);
}

test("the key for the uncommitted changes goes from the mode to the tree, onto the first changed file, and the key of the mode brings the mode back", async ({ signedIn: page }) => {
  // Scenarios "The command" and "Back to the mode" of "To the uncommitted changes from the mode".
  await openChanged(page, "to-changes");

  await uncommitted(page);
  await expectFirstChanged(page, "src/one.txt");

  await page.keyboard.press(keyOf("show-openspec"));
  await expect(mode(page, "openspec")).toHaveAttribute("aria-pressed", "true");
  await expect(list(page)).toBeFocused();
});

test("after a commit that leaves changes the list goes from the mode to the tree, onto the file that is left", async ({ signedIn: page }) => {
  // Scenario "After a commit".
  const repo = project("committed", { "openspec/changes/dep-123/proposal.md": "# Proposal\n", "staged.txt": "one\n", "left.txt": "one\n" }, false);
  repo.write("staged.txt", "two\n");
  repo.git("add", "staged.txt");
  repo.write("left.txt", "two\n");
  await open(page, repo, "Plans of committed");
  await showMode(page);
  await expect(row(page, "changes/dep-123")).toBeVisible();

  await page.getByTestId("commit-summary").fill("Take the staged file");
  // The staged file is read: before that the commit key has nothing to commit.
  await expect(page.getByTestId("commit-button")).toBeEnabled();
  await page.getByTestId("commit-summary").press(keyOf("commit"));

  await expectFirstChanged(page, "left.txt");
  expect(repo.git("log", "-1", "--format=%s").trim()).toBe("Take the staged file");
});

test("with a clean working tree the key for the uncommitted changes leaves the mode as it is", async ({ signedIn: page }) => {
  // Scenario "Nothing to review".
  const repo = project("nothing-to-review", { "openspec/changes/dep-123/proposal.md": "# Proposal\n" }, false);
  await openRepo(page, repo);
  await graph(page).getByText("Plans of nothing-to-review", { exact: true }).click();
  // The status is read: before that the key says that the repository is still being read.
  await expect(page.getByTestId("toolbar-stash")).toHaveAttribute("title", "There are no changes to stash.");
  await showMode(page);
  await list(page).focus();

  await uncommitted(page);

  await expect(page.locator(".toast")).toHaveText("There are no changes.");
  await expect(mode(page, "openspec")).toHaveAttribute("aria-pressed", "true");
  await expect(list(page)).toBeVisible();
});

test("All files is shown by its key, keeps the keyboard in the list, and is there after a restart", async ({ browser }) => {
  // Scenario "All files by its key" of changed-files, from the folder tree and from the mode.
  const repo = project("by-key", { "openspec/changes/dep-123/proposal.md": "# Proposal\n" });
  const dataDirectory = mkdtempSync(join(tmpdir(), "switchyard-e2e-openspec-"));
  let running = await start(dataDirectory);
  const visit = async () => {
    const context = await browser.newContext({ baseURL: new URL(running.connectUrl).origin });
    const page = await context.newPage();
    await page.goto(running.connectUrl);
    return { context, page };
  };
  const all = async (page: Page) => {
    await expect(mode(page, "all")).toHaveAttribute("aria-pressed", "true");
    await expect(files(page).locator(".row").filter({ hasText: "readme.md" })).toHaveCount(1);
  };
  try {
    let { context, page } = await visit();
    await page.request.put("/api/preferences", { data: { authorPictures: false } });
    await page.request.post("/api/repositories", { data: { path: repo.path } });
    await expect(page.getByTestId("tab")).toHaveCount(1);
    await selectWorkingTree(page);

    await mode(page, "tree").click();
    await files(page).focus();
    await page.keyboard.press(keyOf("show-all-files"));
    await all(page);
    await expect(files(page)).toBeFocused();

    await offered(page, WITH);
    await page.keyboard.press(keyOf("show-openspec"));
    await expect(list(page)).toBeFocused();
    await page.keyboard.press(keyOf("show-all-files"));
    await all(page);
    await expect(files(page)).toBeFocused();

    await saved(page, "all");
    await context.close();
    await stop(running);
    running = await start(dataDirectory);
    ({ context, page } = await visit());
    await selectWorkingTree(page);
    await all(page);
    await context.close();
  } finally {
    await stop(running);
    await removeFolder(dataDirectory);
  }
});

test("every mode's button shows its key, also at the smallest width of the details panel", async ({ signedIn: page }) => {
  // Scenario "The hint of the key" of changed-files.
  await page.request.put("/api/preferences", { data: { detailsWidth: 260 } });
  await page.reload();
  const repo = project("hints", { "openspec/changes/dep-123/proposal.md": "# Proposal\n" });
  await open(page, repo, "Plans of hints");
  await offered(page, WITH);
  // The saved width is in use; the default is wider.
  await expect.poll(async () => (await page.getByTestId("changes").boundingBox())!.width).toBeLessThanOrEqual(260);

  await expect(keycaps(mode(page, "all"))).toHaveAttribute("aria-label", "L");
  await expect(keycaps(mode(page, "openspec"))).toHaveAttribute("aria-label", "O");
  const group = page.getByRole("group", { name: "File list mode" });
  await expect(keycaps(group.locator('app-key-hint[data-command="toggle-tree"]'))).toHaveAttribute("aria-label", "T");
  // Nothing is cut: the modes and their keys lie inside the panel, on one line each.
  const panel = (await page.getByTestId("changes").boundingBox())!;
  const box = (await group.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(panel.x);
  expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width);
  expect(await group.locator("button").evaluateAll((buttons) => buttons.filter((button) => button.scrollWidth > button.clientWidth).length)).toBe(0);
});

/** The icon of a row, by the name of its file in the icon set. */
const hasIcon = (target: Locator, name: string) => expect(target.locator("app-file-icon img")).toHaveAttribute("src", `file-icons/${name}.svg`);

test("the specs, the archive and the other changes have the icons of their folder names, and every change the plain folder", async ({ signedIn: page }) => {
  // Scenarios "A change named like a known folder" and "The sections" of "Icons of the mode".
  const repo = project("sections", {
    "openspec/changes/sections/proposal.md": "# Proposal\n",
    "openspec/changes/docs/proposal.md": "# Proposal\n",
    "openspec/changes/add-search/proposal.md": "# Proposal\n",
    "openspec/changes/archive/src/proposal.md": "# Done\n",
    "openspec/specs/search/spec.md": "# Search\n",
  });
  await open(page, repo, "Plans of sections");
  await showMode(page);
  const others = page.getByTestId("openspec-others");

  await hasIcon(others, "folder-delta");
  await hasIcon(row(page, "specs"), "folder-test");
  await hasIcon(row(page, "changes/archive"), "folder-archive");
  await hasIcon(row(page, "changes/sections"), "folder-open");

  await others.click();
  await hasIcon(others, "folder-delta-open");
  for (const name of ["docs", "add-search"]) await hasIcon(row(page, `changes/${name}`), "folder");
  await row(page, "changes/docs").click();
  await hasIcon(row(page, "changes/docs"), "folder-open");

  await row(page, "specs").click();
  await hasIcon(row(page, "specs"), "folder-test-open");
  await row(page, "changes/archive").click();
  await hasIcon(row(page, "changes/archive"), "folder-archive-open");
  await hasIcon(row(page, "changes/archive/src"), "folder");
});

test("the proposal, the design and the tasks of a change have icons of their own, which All files does not use", async ({ signedIn: page }) => {
  // Scenarios "The main documents" and "The other modes" of "Icons of the mode".
  const content: Record<string, string> = {};
  for (const name of ["brief.md", "design.md", "proposal.md", "tasks.md"]) content[`openspec/changes/documents/${name}`] = "# Text\n";
  const repo = project("documents", content);
  repo.write("openspec/changes/documents/proposal.md", "# Proposal\n");
  await open(page, repo, "Plans of documents");
  await showMode(page);
  const file = (name: string) => row(page, `changes/documents/${name}`);
  // The change of the worktree, which stands open.
  await hasIcon(file("proposal.md"), "document");
  await hasIcon(file("design.md"), "architecture");
  await hasIcon(file("tasks.md"), "todo");
  await hasIcon(file("brief.md"), "markdown");

  await mode(page, "all").click();
  await hasIcon(files(page).locator(".row").filter({ hasText: "proposal.md" }), "markdown");
});

/** The line of the main view that holds this text, rendered Markdown. */
const documentText = (page: Page, text: string) => page.getByTestId("markdown-document").getByText(text, { exact: true });

const paragraphs = (changed: number | null) =>
  `# Design\n\n${Array.from({ length: 80 }, (_, index) => `Paragraph ${index + 1}${index === changed ? ", changed" : ""}.\n`).join("\n")}`;

test("an open plan that another program changes shows the new line, at the same scroll place", async ({ signedIn: page }) => {
  // Scenario "A plan is edited while it is open" of "The open file follows the disk".
  const repo = project("edited", { "openspec/changes/edited/design.md": paragraphs(null) });
  await open(page, repo, "Plans of edited");
  await showMode(page);
  await row(page, "changes/edited/design.md").click();
  const view = page.getByTestId("markdown-document");
  await expect(documentText(page, "Paragraph 40.")).toBeAttached();
  await documentText(page, "Paragraph 40.").evaluate((element) => element.scrollIntoView({ block: "center" }));
  const place = await view.evaluate((element) => element.scrollTop);
  expect(place).toBeGreaterThan(0);

  repo.write("openspec/changes/edited/design.md", paragraphs(39));

  await expect(documentText(page, "Paragraph 40, changed.")).toBeInViewport();
  expect(await view.evaluate((element) => element.scrollTop)).toBe(place);
});

test("an open file of a tracked folder follows the disk while a commit is selected, also after another mode is chosen", async ({ signedIn: page }) => {
  // Scenario "A commit is selected" of "The open file follows the disk".
  const repo = project("committed-open", { "openspec/changes/dep-123/proposal.md": "# Proposal\n\nFirst text.\n" }, false);
  await openRepo(page, repo);
  await graph(page).getByText("Plans of committed-open", { exact: true }).click();
  await showMode(page);
  await row(page, "changes/dep-123").click();
  await row(page, "changes/dep-123/proposal.md").click();
  await expect(documentText(page, "First text.")).toBeVisible();

  repo.write("openspec/changes/dep-123/proposal.md", "# Proposal\n\nSecond text.\n");
  await expect(documentText(page, "Second text.")).toBeVisible();

  await mode(page, "tree").click();
  repo.write("openspec/changes/dep-123/proposal.md", "# Proposal\n\nThird text.\n");
  await expect(documentText(page, "Third text.")).toBeVisible();
});

test("an open file behind the link of an ignored folder follows the place that the link points at", async ({ signedIn: page }) => {
  // Scenario "An open file behind a link" of "The open file follows the disk".
  const repo = createProject(sandbox, "open-far");
  repo.commitFiles("Ignore the shared folder", { ".gitignore": "openspec\nopenspec/\n" });
  const worktree = addWorktree(sandbox, repo, "open-far-work");
  repo.write("../open-far-shared/changes/dep-123/tasks.md", tasks(1, 2));
  link(join(sandbox.root, "open-far-shared"), join(worktree, "openspec"));
  writeFileSync(join(worktree, "notes.txt"), "one\n");

  await openRepo(page, new Repo(worktree, () => 0));
  await expect(page.getByTestId("tab")).toHaveCount(1);
  await selectWorkingTree(page);
  await showMode(page);
  await row(page, "changes/dep-123").click();
  await row(page, "changes/dep-123/tasks.md").click();
  const checked = page.getByTestId("markdown-document").getByRole("checkbox", { checked: true });
  await expect(checked).toHaveCount(1);

  repo.write("../open-far-shared/changes/dep-123/tasks.md", tasks(2, 1));
  await expect(checked).toHaveCount(2);
});

test("the row of the cursor stays in view when the commit message box takes room from the list", async ({ signedIn: page }) => {
  // Of changed-files, "The list follows a change of its size", for this list.
  const content: Record<string, string> = {};
  for (let index = 1; index <= 60; index++) content[`openspec/changes/archive/done-${String(index).padStart(2, "0")}/proposal.md`] = "# Done\n";
  const repo = project("resized", content);
  await open(page, repo, "Plans of resized");
  await showMode(page);
  await row(page, "changes/archive").click();
  await expect(row(page, "changes/archive/done-01")).toBeVisible();
  await list(page).press("End");
  await expect(cursor(page)).toHaveAttribute("data-path", "changes/archive/done-60");
  await expect(cursor(page)).toBeInViewport({ ratio: 1 });
  const height = async () => (await list(page).boundingBox())!.height;
  const before = await height();

  // As a draft that arrives does: the message comes and the keyboard stays on the list.
  await page.getByTestId("commit-description").evaluate((field: HTMLTextAreaElement, value) => {
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }, Array.from({ length: 12 }, (_, index) => `Line ${index + 1}`).join("\n"));

  await expect.poll(height).toBeLessThan(before);
  // By how many whole pixels the row reaches below the list: a height that is no whole number can leave a part of one.
  await expect.poll(() => list(page).evaluate((element) => Math.round(element.querySelector(".row.cursor")?.getBoundingClientRect().bottom! - element.getBoundingClientRect().top - element.clientHeight))).toBeLessThanOrEqual(0);
});

const fileButton = (page: Page, which: "previous" | "next") => page.getByTestId(`${which}-file`);
const chosen = (page: Page) => list(page).locator('.row[aria-selected="true"]');

/** The row of this file is marked and has the cursor, and the header names it. */
async function expectShown(page: Page, path: string): Promise<void> {
  await expect(header(page)).toHaveText(`openspec/${path}`);
  await expect(chosen(page)).toHaveAttribute("data-path", path);
  await expect(cursor(page)).toHaveAttribute("data-path", path);
}

test("the next and the previous file go through the pictures of a folder, by key and by button, at one zoom", async ({ signedIn: page }) => {
  // Scenario "A series of screenshots" of "The next file in the OpenSpec view", with "The zoom stays between pictures".
  const names = ["a.png", "b.png", "c.png"];
  const inFolder = (name: string) => `changes/series/screenshots/${name}`;
  const repo = project("series", { "openspec/changes/series/proposal.md": "# Proposal\n", ...Object.fromEntries(names.map((name) => [`openspec/${inFolder(name)}`, ""])) });
  for (const name of names) writeBytes(repo, `openspec/${inFolder(name)}`, await screenshotPng(page, 1920, 3000, name));
  repo.git("add", "openspec");
  repo.git("commit", "--quiet", "--message", "Pictures");

  await open(page, repo, "Pictures");
  await showMode(page);
  await row(page, "changes/series/screenshots").click();
  await row(page, inFolder("a.png")).click();
  const level = page.getByTestId("zoom-level");
  const fromTop = async () => {
    const now = await drawn(page, "after");
    return Math.round(now.picture.y - now.frame.y);
  };
  await expectShown(page, inFolder("a.png"));
  await expect(fileButton(page, "previous")).toBeDisabled();
  await page.getByTestId("zoom-actual").click();
  await expect(level).toHaveText("100%");
  // Down to the end of the picture, so that the next one has a place to leave.
  await page.getByTestId("diff-special").focus();
  for (let press = 0; press < 30; press++) await page.keyboard.press("ArrowDown");
  await expect.poll(fromTop).toBeLessThan(-300);

  // By the key, twice: the third picture, and there is no further one.
  for (const name of ["b.png", "c.png"]) {
    await page.keyboard.press(keyOf("next-file"));
    await expectShown(page, inFolder(name));
    await expect(level).toHaveText("100%");
    await expect.poll(fromTop).toBe(0);
  }
  await expect(fileButton(page, "next")).toBeDisabled();
  await page.keyboard.press(keyOf("next-file"));
  await expect(header(page)).toHaveText(`openspec/${inFolder("c.png")}`);

  // By the button, and the keyboard goes back to the list, where the keys work as well.
  await fileButton(page, "previous").click();
  await expectShown(page, inFolder("b.png"));
  await expect(level).toHaveText("100%");
  await list(page).focus();
  await page.keyboard.press(keyOf("previous-file"));
  await expectShown(page, inFolder("a.png"));
  await expect(list(page)).toBeFocused();
  await expect(level).toHaveText("100%");
  await expect(fileButton(page, "previous")).toBeDisabled();
  await fileButton(page, "next").click();
  await expectShown(page, inFolder("b.png"));

  // The fit to the width stays as well, and the step to the next change goes on to the next picture.
  await page.getByTestId("zoom-width").click();
  // The fit is drawn after the click: the level is read once it has left the actual size.
  await expect(level).not.toHaveText("100%");
  const width = await level.textContent();
  await page.keyboard.press(keyOf("next-change"));
  await expectShown(page, inFolder("c.png"));
  await expect(level).toHaveText(width!);
  await expect.poll(fromTop).toBe(0);
});

test("the next file passes over folders and links, and there is none while the folder is folded", async ({ signedIn: page }) => {
  // Scenario "A folder beside the files" of "The next file in the OpenSpec view".
  const content: Record<string, string> = {};
  for (const name of ["proposal.md", "design.md", "specs/search/spec.md", "tasks.md"]) content[`openspec/changes/beside/${name}`] = `# ${name}\n`;
  const repo = project("beside", content);
  link(sandbox.folder("beside-elsewhere"), join(repo.path, "openspec", "changes", "beside", "shared"));
  const inChange = (name: string) => `changes/beside/${name}`;

  await open(page, repo, "Plans of beside");
  await showMode(page);
  await row(page, inChange("design.md")).click();
  await expectShown(page, inChange("design.md"));
  await page.keyboard.press(keyOf("next-file"));
  await expectShown(page, inChange("tasks.md"));
  await expect(fileButton(page, "next")).toBeDisabled();
  await page.keyboard.press(keyOf("previous-file"));
  await expectShown(page, inChange("design.md"));
  await page.keyboard.press(keyOf("previous-file"));
  await expectShown(page, inChange("proposal.md"));
  await expect(fileButton(page, "previous")).toBeDisabled();

  await row(page, "changes/beside").click();
  await expect(row(page, inChange("proposal.md"))).toHaveCount(0);
  await expect(header(page)).toHaveText(`openspec/${inChange("proposal.md")}`);
  for (const which of ["previous", "next"] as const) await expect(fileButton(page, which)).toBeDisabled();
});

test("the change of the worktree is marked as current, also when a ticket finds it, and no other row is", async ({ signedIn: page }) => {
  // The scenarios of "The current change is marked" and "A longer name of the change".
  const names = ["dep-123-add-support-for-the-openspec-folders-of-a-checkout", "alpha", "beta", "gamma"];
  const content = Object.fromEntries(names.map((name) => [`openspec/changes/${name}/tasks.md`, tasks(1, 1, "1. A long heading of the next task")]));
  await page.request.put("/api/preferences", { data: { detailsWidth: 260 } });
  await page.reload();
  const repo = project("marked", content);
  repo.git("switch", "--quiet", "-c", "feature/DEP-123");
  const none = project("unmarked", content);

  await open(page, repo, "Plans of marked");
  await showMode(page);
  const marks = page.getByTestId("openspec-current");
  const own = row(page, `changes/${names[0]}`);
  await page.getByTestId("openspec-others").click();
  await expect(row(page, "changes/gamma")).toBeVisible();
  await expect(marks).toHaveText(["current"]);
  await expect(own.getByTestId("openspec-current")).toBeVisible();
  await expect(own).toHaveAccessibleName(/\bcurrent\b/);
  await expect(row(page, "changes/alpha")).not.toHaveAccessibleName(/\bcurrent\b/);
  // In the narrow panel the name gives way and the tag stays whole, inside the list.
  const tag = (await marks.boundingBox())!;
  const box = (await list(page).boundingBox())!;
  expect(tag.x + tag.width).toBeLessThanOrEqual(box.x + box.width);
  expect(await marks.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await own.locator(".change-name").evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);

  await open(page, none, "Plans of unmarked");
  await expect(row(page, "changes/alpha")).toBeVisible();
  await expect(marks).toHaveCount(0);
});
