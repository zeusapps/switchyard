import type { Locator, Page } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { ADA, LEE, SAM, Sandbox, createDemoRepository, git, createGraphShapes, createLongHistory, shallowClone } from "./repository";
import { selectWorkingTree } from "./writing";

const sandbox = new Sandbox();
test.afterAll(async () => {
  await sandbox.dispose();
});

const graph = (page: Page) => page.getByTestId("graph");
const row = (page: Page, subject: string) => graph(page).locator("app-graph-row", { has: page.locator(".subject", { hasText: new RegExp(`^${subject}$`) }) });
const stashRow = (page: Page) => graph(page).locator('app-graph-row[data-kind="stash"]');
const selected = (page: Page) => graph(page).locator("app-graph-row.selected");
const nodeX = async (rowLocator: Locator) => Number(await rowLocator.locator("circle").first().getAttribute("cx"));

async function open(page: Page, path: string) {
  await page.request.post("/api/repositories", { data: { path } });
}

async function openDemo(page: Page, name: string) {
  const repo = createDemoRepository(sandbox, name);
  await open(page, repo.path);
  await expect(row(page, "Prepare version 1.1")).toBeVisible();
  return repo;
}

test.describe("the commit graph", () => {
  test("two branches that were merged run side by side from the split to the merge commit", async ({ signedIn: page }) => {
    await openDemo(page, "graph-branches");

    const merge = row(page, "Merge the login branch");
    const login = row(page, "Add the login form");
    const onMain = row(page, "Speed up the start of the application");
    await expect.poll(async () => (await nodeX(login)) - (await nodeX(onMain))).toBeGreaterThan(0);
    await expect.poll(async () => (await nodeX(merge)) - (await nodeX(onMain))).toBe(0);
    await expect(merge.locator("path.line[d*='A']")).not.toHaveCount(0); // a line with a rounded corner from the merge to its second parent
    // Every row has a node, and the commits are newest first.
    await expect.poll(async () => (await graph(page).locator('[data-testid="node"]').count()) - (await graph(page).locator("app-graph-row:not(.wip)").count())).toBe(0);
    await expect.poll(() => graph(page).locator("app-graph-row:not(.wip):not(.stash) .date").count()).toBeGreaterThan(5);
  });

  test("labels are styled by kind, joined to the node, and the checked-out branch comes first and is marked", async ({ signedIn: page }) => {
    await openDemo(page, "graph-labels");

    const main = row(page, "Prepare version 1.1");
    const chips = main.getByTestId("label");
    await expect(chips.first()).toContainText("main");
    await expect(chips.first()).toHaveAttribute("aria-current", "true");
    await expect(chips.first()).toHaveAttribute("data-kind", "local");
    await expect(chips.nth(1)).toHaveAttribute("data-kind", "tag");
    await expect(chips.nth(1)).toContainText("v1.1");
    await expect(main.locator(".join")).toBeVisible();
    await expect(main.locator("path.join-line")).toHaveCount(1);

    await expect(row(page, "Add the settings page").getByTestId("label")).toHaveAttribute("data-kind", "remote");
    await expect(row(page, "Add the settings page").getByTestId("label")).toContainText("origin/release/1.0");
    await expect(row(page, "Fix the layout of the header").getByTestId("label")).toHaveAttribute("data-kind", "tag");
    // The marker of a branch that is not checked out is absent.
    await expect(row(page, "Validate the password length").getByTestId("label")).not.toHaveAttribute("aria-current", "true");
  });

  test("a local branch and its upstream at the same commit share one label with both markers", async ({ signedIn: page }) => {
    await openDemo(page, "graph-joined");

    const main = row(page, "Prepare version 1.1").getByTestId("label").first();
    await expect(main.locator(".local-icon")).toHaveCount(1);
    await expect(main.locator(".remote-icon")).toHaveCount(1);
    await expect(graph(page).getByTestId("label").filter({ hasText: "origin/main" })).toHaveCount(0);
  });

  test("labels that do not fit show a +N count and list all of them on hover", async ({ signedIn: page }) => {
    await openDemo(page, "graph-more");
    const first = row(page, "Start the project");

    const more = first.getByTestId("labels-more");
    await expect(more).toHaveText("+4");
    await more.hover();
    const popover = page.getByTestId("labels-popover");
    for (const name of ["wip-ideas", "v0.1", "v0.2", "v0.3", "release-candidate-with-a-long-name"]) await expect(popover).toContainText(name);
    await page.mouse.move(700, 700);
    await expect(popover).toHaveCount(0);

    // A wider labels column shows more of them.
    await page.getByRole("separator", { name: "Resize labels column" }).focus();
    await page.keyboard.press("End");
    await expect(first.getByTestId("labels-more")).not.toHaveText("+4");
    await expect.poll(() => first.getByTestId("label").count()).toBeGreaterThan(1);
  });

  test("a message shows its subject and then the start of its body in a dimmer style on one line", async ({ signedIn: page }) => {
    await openDemo(page, "graph-messages");

    const message = row(page, "Fix the layout of the header").locator(".message");
    const subject = message.locator(".subject");
    const body = message.locator(".body");
    await expect(body).toContainText("The header grew taller");
    await expect(async () => {
      const [subjectBox, bodyBox] = [(await subject.boundingBox())!, (await body.boundingBox())!];
      expect(bodyBox.x).toBeGreaterThan(subjectBox.x + subjectBox.width - 1);
      expect(Math.abs(bodyBox.y - subjectBox.y)).toBeLessThan(3);
      const colors = await Promise.all([subject, body].map((part) => part.evaluate((element) => getComputedStyle(element).color)));
      expect(colors[0]).not.toBe(colors[1]);
    }).toPass();
    await expect(row(page, "Add the settings page").locator(".body")).toHaveCount(0);
  });

  test("the node shows the author's initials, and the author and short hash on hover", async ({ signedIn: page }) => {
    await openDemo(page, "graph-hover");

    const node = row(page, "Fix the layout of the header").getByTestId("node");
    await expect(node.locator("text")).toHaveText("LT");
    await expect(node.locator("title")).toHaveText(/^Lee Tester · [0-9a-f]{7}$/);
  });

  test("a detached HEAD gets a HEAD label", async ({ signedIn: page }) => {
    const repo = sandbox.create("graph-detached");
    repo.commit("First");
    repo.commit("Second");
    repo.git("checkout", "--quiet", "--detach", "HEAD~1");
    await open(page, repo.path);

    const labels = row(page, "First").getByTestId("label");
    await expect(labels.first()).toContainText("HEAD");
    await expect(labels.first()).toHaveAttribute("data-kind", "head");
    await expect(row(page, "Second").getByTestId("label")).toContainText("main");
  });

  test("an empty repository says it has no commits", async ({ signedIn: page }) => {
    await open(page, sandbox.create("graph-empty").path);

    await expect(page.getByTestId("empty-repository")).toHaveText("This repository has no commits yet.");
    await expect(graph(page)).toBeHidden();
  });

  test("a shallow clone shows its commit and ends the line without an error", async ({ signedIn: page }) => {
    const source = createDemoRepository(sandbox, "graph-source");
    await open(page, shallowClone(sandbox, source, "graph-shallow"));

    await expect(row(page, "Prepare version 1.1")).toBeVisible();
    await expect(page.getByTestId("graph-failed")).toHaveCount(0);
    await expect(graph(page).locator("app-graph-row:not(.wip):not(.stash)")).toHaveCount(1);
  });

  test("commits reachable only from notes or other references are not shown", async ({ signedIn: page }) => {
    const repo = sandbox.create("graph-hidden");
    repo.commit("Visible commit");
    const hidden = repo.git("commit-tree", "HEAD^{tree}", "-p", "HEAD", "-m", "Hidden commit").trim();
    repo.git("update-ref", "refs/custom/only-here", hidden);
    repo.git("notes", "add", "-m", "A note", "HEAD");
    await open(page, repo.path);

    await expect(row(page, "Visible commit")).toBeVisible();
    await expect(graph(page).locator("app-graph-row")).toHaveCount(1);
    await expect(graph(page).getByText("Hidden commit")).toHaveCount(0);
    await expect(graph(page).getByText("Notes added")).toHaveCount(0);
  });
});

test.describe("stashes in the graph", () => {
  test("a stash row has a dashed node and a dashed line, above the commit it was made on", async ({ signedIn: page }) => {
    await openDemo(page, "stash-row");

    const stash = stashRow(page);
    await expect(stash).toHaveCount(1);
    await expect(stash.locator(".message")).toContainText("Try a different parser");
    await expect(stash.locator("g.stash-node circle")).toHaveAttribute("stroke-dasharray", /\d/);
    await expect(stash.locator("path.line[stroke-dasharray]")).not.toHaveCount(0);
    await expect(stash.locator("g.stash-node text")).toHaveCount(0);
    // It sits directly above its base commit, so it is the row just before it.
    await expect
      .poll(async () => {
        const items = await graph(page).locator("app-graph-row").evaluateAll((rows) => rows.map((element) => element.getAttribute("data-kind") + ":" + (element.querySelector(".subject")?.textContent ?? "")));
        const stash = items.indexOf("stash:On main: Try a different parser");
        return stash >= 0 && stash + 1 === items.indexOf("commit:Prepare version 1.1");
      })
      .toBe(true);
  });

  test("several stashes each have their own row", async ({ signedIn: page }) => {
    const repo = sandbox.create("stash-several");
    repo.commit("Base commit");
    repo.write("notes.txt", "one\n");
    repo.stash("First stash");
    repo.write("notes.txt", "two\n");
    repo.stash("Second stash");
    const firstGraphPage = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname.endsWith("/graph") && url.searchParams.get("start") === "0" && response.status() === 200;
    });
    await open(page, repo.path);
    await firstGraphPage;

    await expect(stashRow(page)).toHaveCount(2);
    await expect(stashRow(page).nth(0).locator(".subject")).toContainText("Second stash");
    await expect(stashRow(page).nth(1).locator(".subject")).toContainText("First stash");
  });

  test("selecting a stash shows its name, message, date and the commit it was made on", async ({ signedIn: page }) => {
    await openDemo(page, "stash-select");

    await stashRow(page).click();

    const summary = page.getByTestId("summary");
    await expect(summary).toHaveAttribute("data-kind", "stash");
    await expect(page.getByTestId("stash-name")).toHaveText("stash@{0}");
    await expect(page.getByTestId("subject")).toContainText("Try a different parser");
    await expect(page.getByTestId("author")).toContainText("Nov");
    await expect(page.getByTestId("parent")).toHaveCount(1); // only the commit it was made on, not the index and untracked commits
    await page.getByTestId("parent").click();
    await expect(selected(page).locator(".subject")).toHaveText("Prepare version 1.1");
  });
});

test.describe("the uncommitted changes row", () => {
  test("shows separate counts above every other row, and is joined to the HEAD commit", async ({ signedIn: page }) => {
    await openDemo(page, "wip-dirty");

    const wip = graph(page).locator("app-graph-row").first();
    await expect(wip).toHaveAttribute("data-kind", "wip");
    await expect(wip.getByTestId("wip-modified")).toHaveText("1");
    await expect(wip.getByTestId("wip-added")).toHaveText("1");
    await expect(wip.getByTestId("wip-deleted")).toHaveText("1");
    await expect(wip.locator("path.line[stroke-dasharray]")).not.toHaveCount(0);
    await expect(row(page, "Prepare version 1.1").locator("path.line[stroke-dasharray]")).not.toHaveCount(0); // the dashed line ends at the HEAD commit
  });

  test("runs down the checked-out commit's lane when HEAD is not the top commit: the lanes above it move right and a parallel lane steps back at its row", async ({ signedIn: page }) => {
    const repo = sandbox.create("wip-below-top");
    repo.commit("Base one");
    repo.commit("Base two");
    repo.git("branch", "test");
    repo.git("switch", "--quiet", "--create", "feature", "HEAD~1");
    repo.commit("Feature work", { file: "feature.txt" });
    repo.git("switch", "--quiet", "--create", "topic", "test");
    repo.commit("Topic newest", { file: "topic.txt" });
    repo.commit("Topic newer", { file: "topic2.txt" });
    repo.git("switch", "--quiet", "test");
    repo.write("notes.txt", "changed\n");
    await open(page, repo.path);

    const wip = graph(page).locator("app-graph-row.wip");
    const topic = [row(page, "Topic newest"), row(page, "Topic newer")];
    const feature = row(page, "Feature work");
    const head = row(page, "Base two");
    const root = row(page, "Base one");
    await expect(wip).toBeVisible();
    await expect(root).toBeVisible();
    const headX = await nodeX(head);
    const rootX = await nodeX(root);
    const featureX = await nodeX(feature);
    const dashed = (r: Locator) => r.locator("svg path.line[stroke-dasharray='3 3']");
    const shape = (r: Locator) => dashed(r).evaluateAll((paths) => paths.map((p) => p.getAttribute("d") ?? ""));
    // The dashed line is a straight run down HEAD's lane in the WIP row and in every row above HEAD, and ends in HEAD's node.
    const above = [...topic, feature];
    for (const r of [wip, ...above]) expect((await shape(r)).filter((d) => d.startsWith(`M${headX} `) && !d.includes("H"))).not.toEqual([]);
    expect((await shape(head)).some((d) => d.startsWith(`M${headX} `))).toBe(true);
    // No node sits in HEAD's lane above HEAD: the lanes above it are all right of it, and the chain above bends into HEAD's lane.
    for (const r of above) expect(await nodeX(r)).toBeGreaterThan(headX);
    await expect(head.locator("path.line:not([stroke-dasharray])").first()).toBeAttached();
    expect(await topic[1].locator("path.line:not([stroke-dasharray])").count()).toBeGreaterThan(0);
    // The parallel lane is one lane further right above HEAD than usual; at HEAD's row it steps back, and below it nothing moved.
    expect(await nodeX(root)).toBe(rootX);
    if (process.env["SY_SHOTS"]) {
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.screenshot({ path: join(process.env["SY_SHOTS"], `${process.env["SY_TAG"] ?? "after"}-${scheme}.png`) });
      }
    }

    // Without uncommitted changes the layout is the usual one: the commits above HEAD share its lane, and the parallel lane is back.
    repo.git("checkout", "--quiet", "--", ".");
    repo.git("clean", "--quiet", "--force");
    await expect(wip).toHaveCount(0);
    await expect.poll(async () => (await nodeX(topic[0])) - (await nodeX(head))).toBe(0);
    expect(await nodeX(root)).toBe(rootX);
    expect(await nodeX(feature)).toBe(featureX - 20);
  });

  test("the focus ring of the list is a 1px line inside it, for keyboard focus only", async ({ signedIn: page }) => {
    await openDemo(page, "graph-focus");
    const ring = () => graph(page).evaluate((element) => getComputedStyle(element.parentElement!, "::after").boxShadow);
    await row(page, "Prepare version 1.1").click();
    expect(await ring()).toBe("none");
    await page.keyboard.press("ArrowDown");
    await expect.poll(ring).toMatch(/inset/);
    expect(await ring()).toMatch(/0px 0px 0px 1px inset|inset 0px 0px 0px 1px/);
    if (process.env["SY_SHOTS"]) {
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.screenshot({ path: join(process.env["SY_SHOTS"], `${process.env["SY_TAG"] ?? "after"}-focus-${scheme}.png`), clip: { x: 280, y: 30, width: 800, height: 220 } });
      }
    }
  });

  test("is not shown for a clean working tree", async ({ signedIn: page }) => {
    const repo = sandbox.create("wip-clean");
    repo.commit("Only commit");
    await open(page, repo.path);

    await expect(row(page, "Only commit")).toBeVisible();
    await expect(graph(page).locator("app-graph-row.wip")).toHaveCount(0);
  });
});

test.describe("a long history", () => {
  test("scrolling to the bottom and back shows every row with its content, and renders only the rows near the view", async ({ signedIn: page }) => {
    await open(page, createLongHistory(sandbox, "long-scroll", 1200).path);
    await expect(row(page, "Commit 1200")).toBeVisible();
    const viewport = graph(page);
    const rendered = () => viewport.locator("app-graph-row").count();
    await expect.poll(rendered).toBeLessThan(80);

    await viewport.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
    await expect(row(page, "Commit 1")).toBeVisible();
    await expect(viewport.locator("app-graph-row.placeholder")).toHaveCount(0);
    await expect(viewport.locator(".body").last()).toContainText("The body of commit");
    await expect.poll(rendered).toBeLessThan(80);

    // The middle, which is on a page that was never asked for before.
    await viewport.evaluate((element) => element.scrollTo({ top: element.scrollHeight / 2 }));
    await expect(viewport.locator("app-graph-row.placeholder")).toHaveCount(0);
    await expect(viewport.locator("app-graph-row .subject").first()).toContainText("Commit");

    await viewport.evaluate((element) => element.scrollTo({ top: 0 }));
    await expect(row(page, "Commit 1200")).toBeVisible();
    await expect(viewport.locator("app-graph-row.placeholder")).toHaveCount(0);
  });

  test("a page that answers that the history changed is read again from the new snapshot", async ({ openApp }) => {
    const repo = createLongHistory(sandbox, "long-stale", 600);
    let refused = 0;
    const page = await openApp(async (page) => {
      await page.route(/\/graph\?start=200/, (route) => {
        if (refused++ === 0) return route.fulfill({ status: 409, json: { code: "staleSnapshot", currentVersion: 99, rowCount: 600 } });
        return route.continue();
      });
    });
    await open(page, repo.path);
    await expect(row(page, "Commit 600")).toBeVisible();

    await graph(page).evaluate((element) => element.scrollTo({ top: 250 * 26 }));

    await expect(row(page, "Commit 350")).toBeVisible(); // row 250 of 600, from the page that was refused once
    expect(refused).toBeGreaterThan(1);
    await expect(page.getByTestId("graph-failed")).toHaveCount(0);
  });
});

test.describe("selecting a commit", () => {
  test("says nothing is selected, then shows the commit that is clicked", async ({ signedIn: page }) => {
    await openDemo(page, "select-click");
    await expect(page.getByTestId("nothing-selected")).toBeVisible();

    await row(page, "Fix the layout of the header").click();

    await expect(selected(page)).toHaveCount(1);
    await expect(selected(page).locator(".subject")).toHaveText("Fix the layout of the header");
    await expect(page.getByTestId("subject")).toHaveText("Fix the layout of the header");
    await expect(page.getByTestId("details-toggle")).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByTestId("body")).toHaveCount(0);
    await page.getByTestId("details-toggle").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("details-toggle")).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByTestId("body")).toContainText("The header grew taller than the page on narrow windows.");
    await expect(page.getByTestId("author")).toContainText("Lee Tester <lee@example.test>");
    await expect(page.getByTestId("committer")).toHaveCount(0); // the same person is named once
    await expect(page.getByTestId("hash")).toHaveText(/^[0-9a-f]{7}$/);
    await expect(page.getByTestId("full-hash")).toHaveText(/^[0-9a-f]{40}$/);
    await expect(page.getByTestId("nothing-selected")).toHaveCount(0);
  });

  test("the arrow keys, Page Up and Down, Home and End move the selection and keep it in view", async ({ signedIn: page }) => {
    await open(page, createLongHistory(sandbox, "select-keys", 1200).path);
    await expect(row(page, "Commit 1200")).toBeVisible();
    const subject = () => selected(page).locator(".subject");

    await graph(page).focus();
    await page.keyboard.press("ArrowDown");
    await expect(subject()).toHaveText("Commit 1200");
    await page.keyboard.press("ArrowDown");
    await expect(subject()).toHaveText("Commit 1199");
    await page.keyboard.press("ArrowDown");
    await expect(subject()).toHaveText("Commit 1198");
    await page.keyboard.press("ArrowUp");
    await expect(subject()).toHaveText("Commit 1199");

    await page.keyboard.press("PageDown");
    await expect.poll(async () => Number((await subject().innerText()).replace("Commit ", ""))).toBeLessThan(1199 - 10);
    await page.keyboard.press("PageUp");
    await expect(subject()).toHaveText("Commit 1199");

    await page.keyboard.press("End");
    await expect(subject()).toHaveText("Commit 1");
    await expect(page.getByTestId("subject")).toHaveText("Commit 1");
    await page.keyboard.press("ArrowDown"); // already at the end
    await expect(subject()).toHaveText("Commit 1");

    await page.keyboard.press("Home");
    await expect(subject()).toHaveText("Commit 1200");
    await expect(async () => {
      const box = (await subject().boundingBox())!;
      const area = (await graph(page).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(area.y);
    }).toPass();
  });

  test("choosing a parent in the details panel selects it and scrolls it into view", async ({ signedIn: page }) => {
    await openDemo(page, "select-parent");
    await row(page, "Merge the login branch").click();
    await page.getByTestId("details-toggle").click();
    await expect(page.getByTestId("parent")).toHaveCount(2);

    await page.getByTestId("parent").nth(1).click();

    await expect(selected(page).locator(".subject")).toHaveText("Validate the password length");
    await expect(page.getByTestId("subject")).toHaveText("Validate the password length");
  });

  test("commit details start compact and expand without losing the open file or tree position", async ({ openApp }) => {
    const page = await openApp(undefined, { viewport: { width: 1440, height: 900 } });
    const subject = "Review a wide change that touches many folders and needs a subject long enough to wrap in the panel";
    const repo = sandbox.create("details-compact-14-files");
    for (let index = 0; index < 14; index++) repo.write(`folder${String(index).padStart(2, "0")}/file.txt`, `before ${index}\n`);
    repo.git("add", "--all");
    repo.git("commit", "--quiet", "-m", "Start");
    const body = [...Array.from({ length: 22 }, (_, line) => `Review detail ${line + 1}.`), "Co-Authored-By: Pat Example <pat@example.test>", "Co-Authored-By: Robin Reviewer <robin@example.test>", "Co-Authored-By: Alex Example <alex@example.test>", "Co-Authored-By: Jo Tester <jo@example.test>"].join("\n");
    for (let index = 0; index < 14; index++) repo.write(`folder${String(index).padStart(2, "0")}/file.txt`, `after ${index}\n`);
    repo.git("add", "--all");
    repo.git("commit", "--quiet", "-m", subject, "-m", body);
    await open(page, repo.path);
    await row(page, subject).click();
    await expect(page.getByTestId("details-toggle")).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByTestId("subject")).toHaveText(subject);
    await expect(page.getByTestId("body")).toHaveCount(0);
    await expect(page.getByTestId("file-entry")).toHaveCount(14);

    const panel = page.getByRole("complementary", { name: "Details" });
    const changes = page.getByTestId("changes");
    const panelHeight = (await panel.boundingBox())!.height;
    expect((await changes.boundingBox())!.height).toBeGreaterThanOrEqual(panelHeight / 2);
    await page.getByTestId("mode-tree").click();
    const list = page.getByTestId("file-list");
    const lastFile = page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText("file.txt", { exact: true }) }).last();
    await lastFile.click();
    await expect(page.getByTestId("diff-path")).toHaveText("folder13/file.txt");
    const beforeToggle = await list.evaluate((element) => element.scrollTop);
    expect(beforeToggle).toBeGreaterThan(0);

    await page.getByTestId("details-toggle").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("body")).toContainText("Review detail 22.");
    await expect(page.getByTestId("body")).toContainText("Co-Authored-By: Pat Example");
    const expandedScroll = await list.evaluate((element) => element.scrollTop);
    expect(expandedScroll).toBe(beforeToggle);
    await expect(page.getByTestId("diff-path")).toHaveText("folder13/file.txt");
    const assertVisibleFileArea = async (minimumHeight: number) => {
      const bounds = await panel.evaluate((element) => {
        const outer = element.getBoundingClientRect();
        const files = element.querySelector<HTMLElement>("[data-testid='changes']")!.getBoundingClientRect();
        return {
          panelHeight: outer.height,
          visibleFilesHeight: Math.max(0, Math.min(outer.bottom, files.bottom) - Math.max(outer.top, files.top)),
          filesInsidePanel: files.top >= outer.top && files.bottom <= outer.bottom,
          panelScrollTop: element.scrollTop,
        };
      });
      expect(bounds.visibleFilesHeight).toBeGreaterThanOrEqual(minimumHeight);
      expect(bounds.filesInsidePanel).toBe(true);
      expect(bounds.panelScrollTop).toBe(0);
      expect(bounds.panelHeight).toBeGreaterThanOrEqual(minimumHeight * 2);
    };
    await assertVisibleFileArea(panelHeight / 2);
    for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(viewport);
      await expect.poll(() => panel.evaluate((element) => {
        const outer = element.getBoundingClientRect();
        const files = element.querySelector<HTMLElement>("[data-testid='changes']")!.getBoundingClientRect();
        return Math.min(outer.bottom, files.bottom) - Math.max(outer.top, files.top) >= outer.height / 2 - 1
          && files.top >= outer.top
          && files.bottom <= outer.bottom
          && element.scrollTop === 0;
      })).toBe(true);
      await assertVisibleFileArea((await panel.boundingBox())!.height / 2);
    }
    const screenshotDir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    if (screenshotDir) await panel.screenshot({ path: join(screenshotDir, "d13-commit-details.png") });

    await page.getByTestId("details-toggle").click();
    await expect(page.getByTestId("body")).toHaveCount(0);
    await expect(list).toHaveJSProperty("scrollTop", beforeToggle);
    await expect(page.getByTestId("diff-path")).toHaveText("folder13/file.txt");
  });

  test("the commit details disclosure stays reachable beside a long compact summary", async ({ openApp }) => {
    const page = await openApp(undefined, { viewport: { width: 800, height: 500 } });
    const repo = sandbox.create("details-long-compact-summary");
    const subject = "A very long commit subject ".repeat(12).trim();
    repo.commit(subject, {
      body: "The full body remains available after expanding details.",
      author: { name: "A wrapped author name ".repeat(8).trim(), email: "very-long-author-address@example.test" },
    });
    await open(page, repo.path);
    await row(page, subject).click();
    await expect(page.getByTestId("details-toggle")).toHaveAttribute("aria-expanded", "false");
    const toggle = page.getByTestId("details-toggle");
    await toggle.scrollIntoViewIfNeeded();
    await expect(toggle).toBeInViewport();
    const copy = page.getByTestId("copy-hash");
    await copy.scrollIntoViewIfNeeded();
    await expect(copy).toBeInViewport();
    await toggle.focus();
    await page.keyboard.press("Enter"); // by keyboard
    await expect(page.getByTestId("body")).toContainText("full body remains available");
    await page.getByTestId("body").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("body")).toBeInViewport();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("copy hash puts the full hash on the clipboard", async ({ openApp, browserName }) => {
    // WebKit has no clipboard permissions to grant (Playwright rejects them as unknown) and refuses a script that reads the clipboard
    // (NotAllowedError), so there the test records what the page writes through the clipboard API, which still passes the call on.
    // Chromium reads the real clipboard.
    const page = await openApp(
      browserName === "chromium"
        ? undefined
        : async (p) => {
            await p.addInitScript(() => {
              const written: string[] = [];
              (window as unknown as { written: string[] }).written = written;
              const write = navigator.clipboard.writeText.bind(navigator.clipboard);
              navigator.clipboard.writeText = (text: string) => {
                written.push(text);
                return write(text);
              };
            });
          },
      browserName === "chromium" ? { permissions: ["clipboard-read", "clipboard-write"] } : undefined,
    );
    await open(page, createDemoRepository(sandbox, "select-copy").path);
    await row(page, "Speed up the start of the application").click();
    await expect(page.getByTestId("hash")).toHaveText(/^[0-9a-f]{7}$/);
    const hash = (await page.getByTestId("hash").getAttribute("data-hash"))!;
    expect(hash).toMatch(/^[0-9a-f]{40}$/);

    await page.getByTestId("copy-hash").click();

    await expect(page.getByTestId("copy-hash")).toHaveText("Copied");
    if (browserName === "chromium") await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(hash);
    else await expect.poll(() => page.evaluate(() => (window as unknown as { written: string[] }).written)).toEqual([hash]);
  });

  test("the labels column can be resized and the width is remembered", async ({ signedIn: page }) => {
    await openDemo(page, "labels-width");
    const handle = page.getByRole("separator", { name: "Resize labels column" });
    await expect(handle).toHaveAttribute("aria-valuenow", "220");

    await handle.focus();
    await page.keyboard.press("ArrowRight");
    await expect(handle).toHaveAttribute("aria-valuenow", "236"); // a step is computed from the rendered width, so the next key waits for it
    await page.keyboard.press("ArrowRight");

    await expect(handle).toHaveAttribute("aria-valuenow", "252");
    await expect.poll(async () => (await page.request.get("/api/preferences").then((r) => r.json())).labelsWidth).toBe(252);
    await page.reload();
    await expect(page.getByRole("separator", { name: "Resize labels column" })).toHaveAttribute("aria-valuenow", "252");
  });
});

test.describe("small windows and popups", () => {
  test("the message keeps a usable width in the smallest window", async ({ openApp }) => {
    const page = await openApp(undefined, { viewport: { width: 800, height: 500 } });
    await open(page, createDemoRepository(sandbox, "small-window").path);
    await row(page, "Fix the layout of the header").click();

    await expect.poll(async () => (await row(page, "Fix the layout of the header").locator(".message").boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(120);
    await expect(row(page, "Fix the layout of the header").locator(".subject")).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("the short hash and, when expanded, the full hash of a commit fit on one line at the default panel width", async ({ signedIn: page }) => {
    await openDemo(page, "hash-line");
    const fits = async (hash: Locator) => {
      await expect(async () => {
        const box = (await hash.boundingBox())!;
        expect(box.height).toBeLessThan(24);
        const panel = (await page.getByRole("complementary", { name: "Details" }).boundingBox())!;
        expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width);
      }).toPass();
    };
    await row(page, "Prepare version 1.1").click();
    await expect(page.getByTestId("summary")).toHaveAttribute("data-kind", "commit");
    await expect(page.getByTestId("hash")).toHaveText(/^[0-9a-f]{7}$/);
    await fits(page.getByTestId("hash"));
    await page.getByTestId("details-toggle").click();
    await expect(page.getByTestId("full-hash")).toHaveText(/^[0-9a-f]{40}$/);
    await fits(page.getByTestId("full-hash"));

    await stashRow(page).click();
    await expect(page.getByTestId("summary")).toHaveAttribute("data-kind", "stash"); // the panel shows this item, not the one before
    await expect(page.getByTestId("hash")).toHaveText(/^[0-9a-f]{7}$/);
    await fits(page.getByTestId("hash"));
  });

  test("the +N list stays inside the window for the last row and closes with Escape", async ({ openApp }) => {
    const page = await openApp(undefined, { viewport: { width: 1000, height: 400 } });
    await open(page, createDemoRepository(sandbox, "popover-bottom").path);
    const last = row(page, "Start the project");
    await graph(page).evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
    await expect(last).toBeVisible();

    await last.getByTestId("labels-more").hover();
    const popover = page.getByTestId("labels-popover");
    await expect(popover).toContainText("release-candidate-with-a-long-name");
    await expect(async () => {
      const box = (await popover.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(400);
    }).toPass();

    await page.keyboard.press("Escape");
    await expect(popover).toHaveCount(0);
  });
});

test.describe("a new snapshot", () => {
  test("shows the outside commit at the top and keeps the selected commit, without scrolling back to it", async ({ signedIn: page }) => {
    const repo = createLongHistory(sandbox, "refresh-place", 800);
    await open(page, repo.path);
    await expect(row(page, "Commit 800")).toBeVisible();
    await graph(page).focus();
    await page.keyboard.press("ArrowDown");
    for (let press = 0; press < 8; press++) await page.keyboard.press("PageDown");
    await expect(page.getByTestId("subject")).not.toHaveText("Commit 800");
    await expect(page.getByTestId("hash")).toHaveText(/^[0-9a-f]{7}$/);
    const hash = await page.getByTestId("hash").innerText();
    await graph(page).evaluate((element) => element.scrollTo({ top: 0 }));

    repo.commit("Commit from outside");

    await expect(row(page, "Commit from outside")).toBeVisible();
    await expect.poll(() => graph(page).evaluate((element) => element.scrollTop)).toBeLessThan(5);
    await expect(page.getByTestId("hash")).toHaveText(hash);
    await expect(selected(page)).toHaveCount(0); // the selected row is far below and not in the document
  });
});

test.describe("the details panel with a very long commit", () => {
  test("scrolls on its own to the end of the message and the parents, and the window does not scroll", async ({ openApp }) => {
    const page = await openApp(undefined, { viewport: { width: 800, height: 500 } });
    const repo = sandbox.create("details-long");
    repo.commit("A commit with a very long message", { body: Array.from({ length: 120 }, (_, line) => `Line ${line + 1} of the long body.`).join("\n") });
    await open(page, repo.path);
    await row(page, "A commit with a very long message").click();
    await expect(page.getByTestId("summary")).toBeVisible();
    await page.getByTestId("details-toggle").click();

    const panel = page.getByTestId("commit-details");
    const metrics = () => panel.evaluate((element) => ({ top: element.scrollTop, scroll: element.scrollHeight, client: element.clientHeight }));
    await expect.poll(async () => {
      const found = await metrics();
      return found.scroll - found.client;
    }).toBeGreaterThan(500);
    const before = await metrics();
    await expect(page.getByTestId("parent")).toHaveCount(0);

    await panel.hover();
    await page.mouse.wheel(0, 100_000);
    await expect.poll(async () => (await metrics()).top).toBeGreaterThanOrEqual(before.scroll - before.client - 1);
    // The last line of the message is reached by scrolling the expanded details region itself.
    await page.getByText("Line 120 of the long body.").scrollIntoViewIfNeeded();
    await expect(page.getByText("Line 120 of the long body.")).toBeInViewport();
    await expect
      .poll(() =>
        page.evaluate(() => ({
          page: document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollTop === 0,
          status: document.querySelector("app-status-bar")!.getBoundingClientRect().bottom <= innerHeight,
        })),
      )
      .toEqual({ page: true, status: true });
  });
});

test.describe("screenshots for review", () => {
  test.skip(!process.env["SWITCHYARD_SCREENSHOT_DIR"], "Set SWITCHYARD_SCREENSHOT_DIR to write the review screenshots.");

  for (const theme of ["light", "dark"] as const) {
    test(`the graph in the ${theme} theme`, async ({ signedIn: page }) => {
      await openDemo(page, `${theme}/demo-app`);
      await page.getByTestId(`theme-${theme}`).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.mouse.move(700, 700);
      await page.screenshot({ path: `${process.env["SWITCHYARD_SCREENSHOT_DIR"]}/dev-d7-graph-${theme}.png` });

      if (theme === "dark") {
        await row(page, "Merge the login branch").click();
        await expect(page.getByTestId("summary")).toBeVisible();
        await page.screenshot({ path: `${process.env["SWITCHYARD_SCREENSHOT_DIR"]}/dev-d7-graph-details-dark.png` });
      } else {
        await stashRow(page).click();
        await expect(page.getByTestId("stash-name")).toBeVisible();
        await page.screenshot({ path: `${process.env["SWITCHYARD_SCREENSHOT_DIR"]}/dev-d7-graph-stash-details-light.png` });
      }
    });
  }

  for (const theme of ["light", "dark"] as const) {
    test(`the smallest window in the ${theme} theme`, async ({ openApp }) => {
      const page = await openApp(undefined, { viewport: { width: 800, height: 500 }, colorScheme: theme });
      await open(page, createDemoRepository(sandbox, `${theme}-small/demo-app`).path);
      await page.getByTestId(`theme-${theme}`).click();
      await row(page, "Fix the layout of the header").click();
      await expect(page.getByTestId("summary")).toBeVisible();
      await page.mouse.move(400, 450);
      await page.screenshot({ path: `${process.env["SWITCHYARD_SCREENSHOT_DIR"]}/dev-d8-min-window-${theme}.png` });
    });
  }

  for (const theme of ["light", "dark"] as const) {
    test(`line corners: forks, an octopus merge, a stash and the page boundary in the ${theme} theme`, async ({ openApp }) => {
      const page = await openApp(undefined, { viewport: { width: 1440, height: 560 }, colorScheme: theme });
      await open(page, createGraphShapes(sandbox, `${theme}-shapes/shapes-app`, 10).path);
      await page.getByTestId(`theme-${theme}`).click();
      await expect(row(page, "Latest 3")).toBeVisible();
      const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
      const viewport = graph(page);
      const show = async (name: string, index: number) => {
        await viewport.evaluate((element, top) => element.scrollTo({ top }), index * 26);
        await expect(viewport.locator("app-graph-row.placeholder")).toHaveCount(0);
        await page.mouse.move(1300, 5);
        await page.screenshot({ path: `${dir}/dev-d15-${name}-${theme}.png` });
      };
      await show("octopus-stash", 0);
      await show("page-boundary", 188);
    });
  }

  test("the details panel with a commit and with a stash, and the +N list on the last row", async ({ openApp }) => {
    const page = await openApp(undefined, { viewport: { width: 1000, height: 420 } });
    await open(page, createDemoRepository(sandbox, "d8-details/demo-app").path);
    const dir = process.env["SWITCHYARD_SCREENSHOT_DIR"];
    await row(page, "Prepare version 1.1").click();
    await expect(page.getByTestId("hash")).toBeVisible();
    await page.screenshot({ path: `${dir}/dev-d8-details-commit.png` });
    await stashRow(page).click();
    await expect(page.getByTestId("stash-name")).toBeVisible();
    await page.screenshot({ path: `${dir}/dev-d8-details-stash.png` });
    await graph(page).evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
    await row(page, "Start the project").getByTestId("labels-more").hover();
    await expect(page.getByTestId("labels-popover")).toBeVisible();
    await page.screenshot({ path: `${dir}/dev-d8-popover-last-row.png` });
  });
});

test.describe("the nodes of merges and stashes", () => {
  test("a merge commit has a smaller node without initials, in its lane color, with the same hover text", async ({ signedIn: page }) => {
    await openDemo(page, "node-merge");
    const merge = row(page, "Merge the login branch").getByTestId("node");
    const ordinary = row(page, "Prepare version 1.1").getByTestId("node");
    await expect(merge).toHaveAttribute("data-node", "merge");
    await expect(ordinary).toHaveAttribute("data-node", "commit");
    const radius = async (node: Locator) => Number(await node.locator("circle").getAttribute("r"));
    expect(await radius(merge)).toBeLessThan(await radius(ordinary));
    await expect(merge.locator("text")).toHaveCount(0);
    await expect(ordinary.locator("text")).toHaveText("AE");
    expect(await merge.locator("circle").getAttribute("fill")).toMatch(/^var\(--lane-[0-7]\)$/); // a lane color
    await expect(merge.locator("title")).toHaveText(/^Ada Example · [0-9a-f]{7}$/);
    await expect(ordinary.locator("title")).toHaveText(/^Ada Example · [0-9a-f]{7}$/);
  });

  test("a stash has a dull dashed node with a stash icon, unlike the uncommitted changes node", async ({ signedIn: page }) => {
    await openDemo(page, "node-stash");
    const stash = stashRow(page).getByTestId("node");
    await expect(stash).toHaveAttribute("data-node", "stash");
    await expect(stash.locator(".stash-icon")).toHaveCount(1);
    await expect(stash.locator("circle")).toHaveAttribute("stroke-dasharray", "3 2");
    await expect(stash.locator("title")).toHaveText(/^stash@\{0\} · [0-9a-f]{7}$/);
    const wip = graph(page).locator("app-graph-row.wip");
    await expect(wip.locator(".stash-icon")).toHaveCount(0);
    await expect(wip.locator("circle.node-wip")).toHaveCount(1);
  });
});

test.describe("the details of a commit", () => {
  const trailers = (...lines: string[]) => ["The reasons for the change.", "", ...lines].join("\n");

  test("co-authors get a badge each, in any letter case, once per person, with the email on hover", async ({ signedIn: page }) => {
    const repo = sandbox.create("details-co-authors");
    repo.commit("Pair on the parser", {
      body: trailers("Co-Authored-By: Sam Sample <sam@example.test>", "co-authored-by: Lee Tester <lee@example.test>", "CO-AUTHORED-BY: Sam S. <SAM@example.test>", "Co-Authored-By: Pat Example"),
    });
    await open(page, repo.path);
    await row(page, "Pair on the parser").click();

    const badges = page.getByTestId("co-author");
    await expect(badges).toHaveCount(3);
    await expect(badges.nth(0)).toContainText("Co-author");
    await expect(badges.nth(0)).toContainText("Sam Sample");
    await expect(badges.nth(0)).toHaveAttribute("title", "sam@example.test");
    await expect(badges.nth(1)).toContainText("Lee Tester");
    await expect(badges.nth(2)).toContainText("Pat Example"); // no email: the name alone
    await expect(badges.nth(2)).not.toHaveAttribute("title", /./);
    await page.getByTestId("details-toggle").click();
    await expect(page.getByTestId("body")).toContainText("Co-Authored-By: Pat Example"); // the message keeps its lines
  });

  test("a commit without co-authors shows no badge and the compact summary names author, date and short hash", async ({ signedIn: page }) => {
    await openDemo(page, "details-no-co-authors");
    await row(page, "Prepare version 1.1").click();
    await expect(page.getByTestId("co-author")).toHaveCount(0);
    await expect(page.getByTestId("compact-author")).toHaveText("Ada Example");
    await expect(page.getByTestId("hash")).toHaveText(/^[0-9a-f]{7}$/);
    await expect(page.getByTestId("copy-hash")).toBeVisible();
  });

  test("the author and the committer are named once when they are the same person, and both when they are not", async ({ signedIn: page }) => {
    const repo = sandbox.create("details-people");
    repo.commit("Written by Lee", { author: LEE });
    repo.write("other.txt", "x\n");
    repo.git("add", "--all");
    const identity = (person: { name: string; email: string }, date: string) => ({
      GIT_AUTHOR_NAME: person.name, GIT_AUTHOR_EMAIL: person.email, GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_NAME: SAM.name, GIT_COMMITTER_EMAIL: SAM.email, GIT_COMMITTER_DATE: "2026-11-20T09:00:00Z",
    });
    git(repo.path, ["commit", "--quiet", "--message", "Applied by Sam"], identity(ADA, "2026-11-10T09:00:00Z"));
    await open(page, repo.path);

    await row(page, "Written by Lee").click();
    await page.getByTestId("details-toggle").click();
    await expect(page.getByTestId("author")).toContainText("Lee Tester <lee@example.test>");
    await expect(page.getByTestId("committer")).toHaveCount(0);

    await row(page, "Applied by Sam").click();
    await page.getByTestId("details-toggle").click();
    await expect(page.getByTestId("author")).toContainText("Ada Example <ada@example.test>");
    await expect(page.getByTestId("author")).toContainText("Nov 10, 2026");
    await expect(page.getByTestId("committer")).toContainText("Sam Sample <sam@example.test>");
    await expect(page.getByTestId("committer")).toContainText("Nov 20, 2026");
  });

  test("message, people, parents and changed files each have a heading", async ({ signedIn: page }) => {
    await openDemo(page, "details-headings");
    await row(page, "Fix the layout of the header").click();
    await page.getByTestId("details-toggle").click();
    const panel = page.getByRole("complementary", { name: "Details" });
    for (const name of ["Message", "People", "Parent", "Changed files"]) await expect(panel.getByRole("heading", { name })).toBeVisible();
  });

  test("a stash, the working tree and a comparison keep their content in the new panel", async ({ signedIn: page }) => {
    await openDemo(page, "details-kinds");
    await stashRow(page).click();
    await expect(page.getByTestId("stash-name")).toHaveText("stash@{0}");
    await expect(page.getByTestId("author")).toContainText("Sam Sample <sam@example.test>"); // the helper makes stashes as Sam
    await expect(page.getByTestId("full-hash")).toHaveText(/^[0-9a-f]{40}$/);
    expect(await page.getByTestId("full-hash").innerText()).toBe(await page.getByTestId("hash").getAttribute("data-hash"));
    await expect(page.getByTestId("copy-hash")).toBeVisible();

    await selectWorkingTree(page);
    await expect(page.getByTestId("working-tree-summary")).toContainText("Uncommitted changes");
    await expect(page.getByTestId("changes")).toBeVisible();

    await row(page, "Prepare version 1.1").click();
    await row(page, "Add the settings page").click({ modifiers: ["ControlOrMeta"] });
    const comparison = page.getByTestId("comparison-panel");
    await expect(comparison).toBeVisible();
    await expect(page.getByTestId("comparison-sides")).toContainText("Prepare version 1.1");
    await expect(page.getByTestId("comparison-sides")).toContainText("Add the settings page");
    await expect(page.getByTestId("comparison-ancestor")).toContainText("Common ancestor:");
    await expect(comparison.getByTestId("comparison-swap")).toBeVisible();
    await expect(comparison.getByTestId("comparison-end")).toBeVisible();
    await expect(page.getByTestId("changes")).toBeVisible();
    await expect(page.getByTestId("file-entry").first()).toBeVisible();
  });
});
