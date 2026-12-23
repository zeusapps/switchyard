import type { Page, WebSocketRoute } from "@playwright/test";
import { test, expect, start, stop } from "./app";
import { removeFolder, type Repo, Sandbox } from "./repository";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const mascot = (page: Page) => page.getByRole("button", { name: "Raccoon switchman" });
const graph = (page: Page) => page.getByTestId("graph");
const notice = (page: Page) => page.getByTestId("outside-notice");

function fixture(name: string): Repo {
  const repo = sandbox.create(name);
  repo.commit("Start the project");
  return repo;
}

async function open(page: Page, repo: Repo): Promise<string> {
  const response = await page.request.post("/api/repositories", { data: { path: repo.path } });
  expect(response.ok()).toBe(true);
  return (await response.json()).id;
}

async function selectCommit(page: Page): Promise<void> {
  await graph(page).locator("app-graph-row .subject", { hasText: "Start the project" }).click();
  await expect(page.getByTestId("subject")).toHaveText("Start the project");
}

async function expectMascot(page: Page, pose: string, place: string): Promise<void> {
  await expect(mascot(page)).toHaveCount(1);
  await expect(page.locator(place).getByRole("button", { name: "Raccoon switchman" })).toHaveAttribute("data-pose", pose);
  await expect(mascot(page).locator("svg")).toHaveAttribute("aria-hidden", "true");
}

/**
 * Records every pose the mascot takes, from now on, in the page. A short reaction pose can come and go between two polls on
 * a slow machine, so the short poses are checked against this record and not against the pose shown at the moment of the poll.
 */
async function watchPoses(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { __poses: string[] }).__poses = seen;
    const note = () => {
      const pose = document.querySelector('[data-testid="mascot"]')?.getAttribute("data-pose");
      if (pose && seen[seen.length - 1] !== pose) seen.push(pose);
    };
    note();
    new MutationObserver(note).observe(document.body, { attributes: true, attributeFilter: ["data-pose"], childList: true, subtree: true });
  });
}

const poses = (page: Page): Promise<string[]> => page.evaluate(() => [...(window as unknown as { __poses: string[] }).__poses]);

/** The poses taken after the record had `from` entries. */
async function posesSince(page: Page, from: number): Promise<string[]> {
  return (await poses(page)).slice(from);
}

/** Waits until the mascot has taken the pose since the mark, even if it is already gone again. */
async function expectReaction(page: Page, pose: string, from: number): Promise<void> {
  await expect.poll(() => posesSince(page, from), { message: `the mascot takes the pose ${pose}` }).toContain(pose);
}

function gate() {
  let release!: () => void;
  const wait = new Promise<void>((done) => { release = done; });
  return { wait, release };
}

async function prepareFocus(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let active = true;
    document.hasFocus = () => active;
    window.addEventListener("test-foreground", (event) => {
      active = (event as CustomEvent<boolean>).detail;
      window.dispatchEvent(new Event(active ? "focus" : "blur"));
    });
  });
}

function foreground(page: Page, active: boolean): Promise<void> {
  return page.evaluate((detail) => window.dispatchEvent(new CustomEvent("test-foreground", { detail })), active).then(() => undefined);
}

/** Keeps every change notice of the live connection, after the page's own handlers have run for it. */
async function recordChangeNotices(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const notices: string[] = [];
    (window as unknown as { __changes: string[] }).__changes = notices;
    window.WebSocket = class extends WebSocket {
      constructor(...args: ConstructorParameters<typeof WebSocket>) {
        super(...args);
        this.addEventListener("message", ({ data }) => {
          const changes = String(data).split("\u001e").filter((message) => message.includes('"RepositoryChanged"'));
          setTimeout(() => notices.push(...changes));
        });
      }
    };
  });
}

const changeNotices = (page: Page): Promise<string[]> => page.evaluate(() => [...(window as unknown as { __changes: string[] }).__changes]);

const home = "app-sidebar";
const lantern = (page: Page) => page.getByTestId("lantern");

/** Counts the visible mascots at short intervals while `act` runs and returns the largest count. */
async function mostMascots(page: Page, act: () => Promise<void>): Promise<number> {
  await page.evaluate(() => {
    const seen = { most: 0 };
    (window as unknown as { __seen: typeof seen }).__seen = seen;
    const count = () => { seen.most = Math.max(seen.most, document.querySelectorAll('[data-testid="mascot"]').length); };
    new MutationObserver(count).observe(document.body, { childList: true, subtree: true });
  });
  await act();
  return page.evaluate(() => (window as unknown as { __seen: { most: number } }).__seen.most);
}

test("keeps one mascot: in the main view without a repository and at home with one", async ({ openApp }) => {
  const page = await openApp();
  await expectMascot(page, "napping", "main");
  await expect(page.getByTestId("open-repository")).toBeVisible();
  await expect(page.locator(home).getByTestId("mascot")).toHaveCount(0);
  await expect(page.locator(home).getByTestId("lantern")).toBeVisible();
  await expect(page.locator("app-status-bar [data-testid=mascot], app-details-panel [data-testid=mascot]")).toHaveCount(0);
  expect((await page.locator("footer").boundingBox())!.height).toBe(24);
  const before = (await page.getByTestId("git-version").boundingBox())!.x;

  await open(page, fixture("places"));
  await expectMascot(page, "resting", home);
  await expect(lantern(page)).toHaveCount(0);
  await expect(page.getByTestId("mascot")).toHaveAttribute("data-place", "home");
  await selectCommit(page);
  await expectMascot(page, "resting", home);
  expect((await page.getByTestId("git-version").boundingBox())!.x).toBe(before);
});

test("moves in steam, never shows two mascots and leaves the lantern on the track", async ({ openApp }) => {
  const page = await openApp();
  const repo = fixture("moving");
  await expectMascot(page, "napping", "main");
  await expect(page.getByTestId("steam")).toHaveCount(0);

  const opening = await mostMascots(page, async () => {
    const id = await open(page, repo);
    await expect(page.getByTestId("steam")).toHaveCount(1);
    await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
    await expectMascot(page, "resting", home);
    await expect(page.getByTestId("steam")).toHaveCount(0);
    await page.request.delete(`/api/repositories/${id}`);
    // The message and the button appear at once, while he is still leaving.
    await expect(page.getByTestId("open-repository")).toBeVisible();
    await expect(page.getByTestId("steam")).toHaveCount(1);
    await expectMascot(page, "napping", "main");
    await expect(lantern(page)).toBeVisible();
    await expect(page.getByTestId("steam")).toHaveCount(0);
  });
  expect(opening).toBe(1);
});

test("arrives at the newest place when a repository opens during a move", async ({ openApp }) => {
  const page = await openApp();
  const repo = fixture("interrupted");
  const first = await open(page, repo);
  await expectMascot(page, "resting", home);
  const most = await mostMascots(page, async () => {
    await page.request.delete(`/api/repositories/${first}`);
    await expect(page.getByTestId("open-repository")).toBeVisible();
    await open(page, repo);
    await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
    await expectMascot(page, "resting", home);
  });
  expect(most).toBe(1);
  await expect(lantern(page)).toHaveCount(0);
});

test("shows no steam in calm mode and moves at once", async ({ openApp }) => {
  const page = await openApp();
  await page.request.put("/api/preferences", { data: { ...(await (await page.request.get("/api/preferences")).json()), calmMode: true } });
  await page.reload();
  const id = await open(page, fixture("calm-move"));
  await expectMascot(page, "resting", home);
  await expect(page.getByTestId("steam")).toHaveCount(0);
  await page.request.delete(`/api/repositories/${id}`);
  await expectMascot(page, "napping", "main");
  await expect(page.getByTestId("steam")).toHaveCount(0);
  await expect(page.getByTestId("mascot").locator("svg")).toHaveClass(/still/);
});

test("keeps the corner above the status bar, outside the list that scrolls above it", async ({ openApp }) => {
  const repo = fixture("many-branches");
  for (let index = 0; index < 60; index++) repo.git("branch", `feature/branch-${String(index).padStart(2, "0")}`);
  const page = await openApp(undefined, { viewport: { width: 800, height: 500 } });
  await open(page, repo);
  await expectMascot(page, "resting", home);
  await expect(page.getByTestId("steam")).toHaveCount(0);
  const strip = page.getByTestId("mascot-home");
  const tree = page.getByTestId("sidebar-tree");
  await expect(tree).toBeVisible();
  const box = (await strip.boundingBox())!;
  expect(box.height).toBe(130);
  expect(box.y + box.height).toBeLessThanOrEqual(500 - 24 + 1);
  const small = (await mascot(page).boundingBox())!;
  expect(small.width).toBeCloseTo(124, 0);
  expect(small.x).toBeLessThan(box.x + 16);
  expect((await tree.boundingBox())!.height).toBeGreaterThan(96);

  await tree.focus();
  await page.keyboard.press("End");
  const last = tree.locator("[data-testid=sidebar-row]").last();
  await last.scrollIntoViewIfNeeded();
  const lastBox = (await last.boundingBox())!;
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(box.y + 1);
  await expect(strip).toBeVisible();
});

test("keeps the same size in the corner at the narrowest and the widest sidebar", async ({ openApp }) => {
  const page = await openApp(undefined, { viewport: { width: 1200, height: 700 } });
  await open(page, fixture("widths"));
  await expectMascot(page, "resting", home);
  for (const width of [180, 480]) {
    await page.request.put("/api/preferences", { data: { ...(await (await page.request.get("/api/preferences")).json()), sidebarWidth: width } });
    await page.reload();
    await expectMascot(page, "resting", home);
    await expect(page.getByTestId("steam")).toHaveCount(0);
    const box = (await mascot(page).boundingBox())!;
    expect(box.width).toBeCloseTo(124, 0);
    expect((await page.getByTestId("mascot-home").boundingBox())!.width).toBeCloseTo(width - 1, 0);
  }
});

test("shows the lantern only for a long read and keeps the text and graph available", async ({ openApp }) => {
  const history = gate();
  let delayed = false;
  const page = await openApp(async (page) => {
    await page.route(/\/api\/repositories\/[^/]+\/graph\?/, async (route) => {
      if (delayed) await history.wait;
      await route.continue();
    });
  });
  const quick = await open(page, fixture("quick"));
  await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
  await expectMascot(page, "resting", home);
  await page.request.delete(`/api/repositories/${quick}`);

  delayed = true;
  await open(page, fixture("long"));
  try {
    await expectMascot(page, "reading", home);
    await expect(page.getByTestId("graph-loading")).toHaveText("Reading the history");
    await expect(page.getByRole("status").filter({ hasText: "Reading the history" })).toHaveCount(1);
  } finally {
    history.release();
  }
  await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
  await expectMascot(page, "resting", home);
});

test("keeps the minimum-size messages and their actions visible when a folder disappears", async ({ openApp }) => {
  const page = await openApp(undefined, { viewport: { width: 800, height: 500 } });
  await expect(page.getByTestId("open-repository")).toBeInViewport({ ratio: 1 });
  const repo = fixture("missing-folder");
  const id = await open(page, repo);
  await expect(graph(page).locator("app-graph-row").first()).toBeVisible();

  await removeFolder(repo.path);
  await page.request.post(`/api/repositories/${id}/check`);
  await expectMascot(page, "problem", home);
  await expect(page.getByRole("heading", { name: "The folder is gone" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("close-tab")).toBeInViewport({ ratio: 1 });
});

test("gives a live connection problem precedence over a click and recovers", async ({ openApp }) => {
  let offline = false;
  let live: WebSocketRoute | undefined;
  const page = await openApp(async (page) => {
    await page.routeWebSocket("**/api/live", (socket) => {
      if (offline) void socket.close();
      else {
        live = socket;
        const server = socket.connectToServer();
        socket.onClose((code, reason) => server.close({ code, reason }));
      }
    });
  });
  await expect(page.getByTestId("status")).toHaveText("Connected");
  await expectMascot(page, "napping", "main");
  offline = true;
  await live!.close({ code: 1011, reason: "Test disconnection" });
  await expectMascot(page, "problem", "main");
  await mascot(page).click();
  await expectMascot(page, "problem", "main");
  offline = false;
  await expect(page.getByTestId("status")).toHaveText("Connected");
  await expectMascot(page, "napping", "main");
});

test("sees searching and shrugs once after input stops", async ({ openApp }) => {
  const results = gate();
  const page = await openApp(async (page) => {
    await prepareFocus(page);
    await page.route(/\/api\/repositories\/[^/]+\/search\?/, async (route) => {
      if (new URL(route.request().url()).searchParams.get("q") === "slow search") await results.wait;
      await route.continue();
    });
  });
  await open(page, fixture("search-poses"));
  await selectCommit(page);
  await watchPoses(page);
  await graph(page).focus();
  await page.keyboard.press("ControlOrMeta+f");
  const input = page.getByTestId("search-input");
  const result = page.getByTestId("search-result");
  await input.fill("slow search");
  try {
    await expectMascot(page, "searching", home);
    await expect(result).toHaveText("Searching");
    await input.fill("still typing");
    await input.fill("nothing matches");
  } finally {
    results.release();
  }
  await expect(result).toHaveText("Nothing found");
  await expectReaction(page, "shrug", 0);
  await expectMascot(page, "resting", home);
  expect((await poses(page)).filter((pose) => pose === "shrug")).toHaveLength(1);
  await expect(input).toBeFocused();
  await expect(graph(page).locator("app-graph-row.selected")).toHaveCount(1);
});

test("keeps graph focus on cap tip and pauses the art until the window returns", async ({ openApp }) => {
  const page = await openApp(prepareFocus);
  await open(page, fixture("cap-tip"));
  await selectCommit(page);
  await expectMascot(page, "resting", home);
  await watchPoses(page);
  await graph(page).focus();
  await mascot(page).click({ clickCount: 3 });
  await expectReaction(page, "cap-tip", 0);
  await expect(graph(page)).toBeFocused();

  // Leaving the window ends the gesture, so the pose that applies is shown while nothing moves.
  await foreground(page, false);
  await expectMascot(page, "resting", home);
  await foreground(page, true);
  await expectMascot(page, "resting", home);
  await mascot(page).focus();
  await mascot(page).press("Enter");
  // The keyboard command obeys the same cooldown. Its focus stays on the button.
  await expect(mascot(page)).toBeFocused();
  await expect(graph(page).locator("app-graph-row.selected")).toHaveCount(1);
});

test("announces one burst of five files, waits on blur and ignores an inactive tab", async ({ openApp }) => {
  const page = await openApp(async (prepared) => {
    await prepareFocus(prepared);
    await recordChangeNotices(prepared);
  });
  const other = fixture("other-tab");
  const otherId = await open(page, other);
  await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
  const repo = fixture("outside-edits");
  const id = await open(page, repo);
  await selectCommit(page);
  await expectMascot(page, "resting", home);
  await expect(page.getByTestId("steam")).toHaveCount(0);
  await watchPoses(page);
  let mark = (await poses(page)).length;
  for (let index = 0; index < 5; index++) repo.write(`changes/${index}.txt`, "outside");
  await expect(notice(page)).toHaveText("Changed outside Switchyard · 5 files have uncommitted changes");
  await expectReaction(page, "ear-perk", mark);
  await expectMascot(page, "resting", home);
  // One burst of five files is one ear-perk, and no second one follows it.
  expect((await posesSince(page, mark)).filter((pose) => pose === "ear-perk")).toHaveLength(1);

  mark = (await poses(page)).length;
  await foreground(page, false);
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "-m", "Commit in the terminal");
  await expect(graph(page).locator("app-graph-row .subject", { hasText: "Commit in the terminal" })).toBeVisible();
  await expect(notice(page)).not.toContainText("history changed");
  // The mascot waits on blur: no ear-perk while the window is in the background.
  expect(await posesSince(page, mark)).not.toContain("ear-perk");
  await foreground(page, true);
  await expect(notice(page)).toContainText("history changed");
  await expectReaction(page, "ear-perk", mark);
  await expectMascot(page, "resting", home);
  expect((await posesSince(page, mark)).filter((pose) => pose === "ear-perk")).toHaveLength(1);
  repo.git("branch", "topic-for-notice");
  // The earlier notice is still shown, and the second burst joins it.
  await expect(notice(page)).toHaveText("Changed outside Switchyard · history changed · branches, tags or other references changed");
  const current = await notice(page).innerText();
  const noticed = (await changeNotices(page)).length;
  other.commit("Commit on the inactive tab");
  // Without this wait the assertions below could pass before the page has heard of the change.
  await expect.poll(async () => (await changeNotices(page)).slice(noticed).some((message) => message.includes(otherId))).toBe(true);
  await foreground(page, false);
  await foreground(page, true);
  await page.request.post(`/api/repositories/${id}/check`);
  await expect(notice(page)).toHaveText(current);
});

test("remembers calm mode after a backend restart and still changes pose", async ({ browser }) => {
  const data = sandbox.folder("calm-mode");
  const first = await start(data);
  const context = await browser.newContext({ baseURL: new URL(first.connectUrl).origin });
  try {
    const page = await context.newPage();
    await page.goto(first.connectUrl);
    await expectMascot(page, "napping", "main");
    await mascot(page).press("Shift+F10");
    await page.getByRole("menuitem", { name: "Turn calm mode on" }).click();
    await expect.poll(async () => (await (await page.request.get("/api/preferences")).json()).calmMode).toBe(true);
    await expect(mascot(page).locator("svg")).toHaveClass(/still/);
  } finally {
    await context.close();
    await stop(first);
  }
  const second = await start(data);
  const restarted = await browser.newContext({ baseURL: new URL(second.connectUrl).origin });
  try {
    const page = await restarted.newPage();
    await page.goto(second.connectUrl);
    await expectMascot(page, "napping", "main");
    await expect(mascot(page).locator("svg")).toHaveClass(/still/);
    await open(page, fixture("calm-repository"));
    await selectCommit(page);
    await expectMascot(page, "resting", home);
    await expect(mascot(page).locator("svg")).toHaveClass(/still/);
    await expect(mascot(page).locator("svg")).not.toHaveAttribute("data-gesture", /.+/);
    await page.keyboard.press("ControlOrMeta+p");
    await page.getByRole("option", { name: /Turn calm mode off/ }).click();
    await expect(mascot(page).locator("svg")).not.toHaveClass(/still/);
  } finally {
    await restarted.close();
    await stop(second);
  }
});

test("honors reduced motion with calm mode off", async ({ openApp }) => {
  const page = await openApp(undefined, { reducedMotion: "reduce" });
  await expectMascot(page, "napping", "main");
  await expect(mascot(page).locator("svg")).toHaveClass(/still/);
  expect((await (await page.request.get("/api/preferences")).json()).calmMode).toBe(false);
});

test("rests in short gestures with still pauses and stops them in the background", async ({ openApp }) => {
  const page = await openApp(prepareFocus);
  await open(page, fixture("gestures"));
  await selectCommit(page);
  await expectMascot(page, "resting", home);
  const art = mascot(page).locator("svg");
  await expect(art).toHaveAttribute("data-gesture", /.+/);
  await expect(art).not.toHaveAttribute("data-gesture", /.+/);
  const animations = await page.evaluate(() => document.getAnimations().filter((a) => a.effect && (a.effect as KeyframeEffect).iterations === Infinity).length);
  expect(animations).toBe(0);

  await foreground(page, false);
  await expect(art).not.toHaveAttribute("data-gesture", /.+/);
  await expect(art).not.toHaveAttribute("data-gesture", /.+/);
  await foreground(page, true);
  await expect(art).toHaveAttribute("data-gesture", /.+/);
});

test("holds the red signal in the main view when the chosen folder cannot be opened", async ({ openApp }) => {
  const plain = sandbox.folder("plain-folder");
  const page = await openApp(async (page) => {
    await page.route("**/api/repositories/dialog", async (route) => {
      const response = await page.context().request.post("/api/repositories", { data: { path: plain } });
      await route.fulfill({ response });
    });
  });
  await expectMascot(page, "napping", "main");
  await page.getByTestId("open-repository").click();
  await expect(page.getByTestId("open-message")).toContainText("not a git repository");
  await expectMascot(page, "problem", "main");
  await expect(page.getByTestId("steam")).toHaveCount(0);
  await expect(page.getByTestId("open-repository")).toBeVisible();
});

test("shows the raccoon icon in the top bar and as the page icon in both themes", async ({ openApp }) => {
  for (const scheme of ["light", "dark"] as const) {
    const page = await openApp(undefined, { colorScheme: scheme });
    const icon = page.getByTestId("app-icon");
    await expect(icon).toBeVisible();
    await expect(icon).toHaveAttribute("aria-hidden", "true");
    await expect(icon).toHaveAttribute("alt", "");
    expect(await icon.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    await expect(page.getByTestId("app-name")).toHaveText("Switchyard");
    const name = (await page.getByTestId("app-name").boundingBox())!;
    const logo = (await icon.boundingBox())!;
    expect(logo.x + logo.width).toBeLessThanOrEqual(name.x);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/favicon.svg");
    expect((await page.request.get("/favicon.svg")).ok()).toBe(true);
  }
});

/** Where the bottom of the drawn feet and of the drawn lantern base are, against the top edge of the rail. */
async function railGaps(page: Page): Promise<{ feet: number | null; lantern: number | null }> {
  return page.evaluate(() => {
    const rail = document.querySelector("[data-testid=mascot-home] .rail")!.getBoundingClientRect().top;
    const gap = (selector: string) => {
      const part = document.querySelector(selector);
      return part ? part.getBoundingClientRect().bottom - rail : null;
    };
    return { feet: gap("[data-place=home] ellipse[cx='160'][cy='408']"), lantern: gap("[data-testid=lantern] rect[width='30']") };
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`stands on the rail and leaves the lantern on it, in ${scheme}`, async ({ openApp }) => {
    const page = await openApp(prepareFocus, { colorScheme: scheme, viewport: { width: 1200, height: 700 } });
    const created = fixture(`rail-${scheme}`);
    const lanternOnly = await railGaps(page);
    expect(lanternOnly.feet).toBeNull();
    expect(Math.abs(lanternOnly.lantern!)).toBeLessThanOrEqual(0.5);

    const id = await open(page, created);
    await expectMascot(page, "resting", home);
    await expect(page.getByTestId("steam")).toHaveCount(0);
    for (const width of [180, 480]) {
      await page.request.put("/api/preferences", { data: { ...(await (await page.request.get("/api/preferences")).json()), sidebarWidth: width } });
      await page.reload();
      await expectMascot(page, "resting", home);
      await expect(page.getByTestId("steam")).toHaveCount(0);
      const gaps = await railGaps(page);
      expect(Math.abs(gaps.feet!)).toBeLessThanOrEqual(0.5);
      expect(gaps.lantern).toBeNull();
    }

    await mascot(page).click();
    await expectMascot(page, "cap-tip", home);
    expect(Math.abs((await railGaps(page)).feet!)).toBeLessThanOrEqual(0.5);
    await expectMascot(page, "resting", home);

    await removeFolder(created.path);
    await page.request.post(`/api/repositories/${id}/check`);
    await expectMascot(page, "problem", home);
    expect(Math.abs((await railGaps(page)).feet!)).toBeLessThanOrEqual(0.5);

    await page.request.delete(`/api/repositories/${id}`);
    await expectMascot(page, "napping", "main");
    await expect(page.getByTestId("steam")).toHaveCount(0);
    const away = await railGaps(page);
    expect(away.feet).toBeNull();
    expect(Math.abs(away.lantern!)).toBeLessThanOrEqual(0.5);
  });
}

test("stands on the rail in calm mode and after arriving in steam", async ({ openApp }) => {
  const page = await openApp();
  const id = await open(page, fixture("rail-arrival"));
  await expectMascot(page, "resting", home);
  await expect(page.getByTestId("steam")).toHaveCount(0);
  expect(Math.abs((await railGaps(page)).feet!)).toBeLessThanOrEqual(0.5);
  await page.request.delete(`/api/repositories/${id}`);
  await expectMascot(page, "napping", "main");
  await page.request.put("/api/preferences", { data: { ...(await (await page.request.get("/api/preferences")).json()), calmMode: true } });
  await page.reload();
  await open(page, fixture("rail-calm"));
  await expectMascot(page, "resting", home);
  expect(Math.abs((await railGaps(page)).feet!)).toBeLessThanOrEqual(0.5);
});

const question = (page: Page) => page.getByRole("dialog");
const inQuestion = (page: Page) => question(page).getByTestId("mascot");

/** True when two boxes share any area. */
function overlap(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function expectCompany(page: Page): Promise<void> {
  const figure = (await inQuestion(page).boundingBox())!;
  for (const part of [question(page).getByRole("heading"), question(page).locator(".path"), question(page).getByText("The repository itself will not change."),
    question(page).getByRole("button", { name: "Cancel" }), page.getByTestId("confirm-close")]) {
    expect(overlap(figure, (await part.boundingBox())!)).toBe(false);
  }
  const box = (await question(page).boundingBox())!;
  expect(figure.x).toBeGreaterThanOrEqual(box.x);
  expect(figure.x + figure.width).toBeLessThanOrEqual(box.x + box.width);
  expect(figure.y + figure.height).toBeLessThanOrEqual(box.y + box.height);
}

test("keeps the raccoon company in the question about closing a tab, leaves only the lantern at home, and returns on Cancel", async ({ openApp }) => {
  const page = await openApp();
  await open(page, fixture("question-cancel"));
  await expectMascot(page, "resting", home);
  await expect(graph(page).locator("app-graph-row").first()).toBeVisible();
  await graph(page).focus();
  await expect(graph(page)).toBeFocused();

  const most = await mostMascots(page, async () => {
    await page.keyboard.press("ControlOrMeta+w");
    // The question and its buttons are there at once, while he is still leaving the corner.
    await expect(question(page)).toContainText("Close question-cancel?");
    await expect(page.getByTestId("confirm-close")).toBeFocused();
    await expect(page.getByTestId("steam")).toHaveCount(1);
    await expect(inQuestion(page)).toHaveCount(1);
    await expect(page.getByTestId("steam")).toHaveCount(0);
    await expect(lantern(page)).toBeVisible();
    // One light only: the lantern stays on the rail, and the raccoon in the question is drawn without his.
    await expect(inQuestion(page).locator(".sy-swing")).toHaveCount(0);
    await expect(page.locator(home).getByTestId("mascot")).toHaveCount(0);
    await expect(inQuestion(page)).toHaveAttribute("data-pose", "resting");
    await expectCompany(page);
    // He is no control: the focus stays on the buttons, and Tab cycles only through them.
    await page.keyboard.press("Tab");
    await expect(question(page).getByRole("button", { name: "Cancel" })).toBeFocused();
    await expect(question(page).getByRole("button")).toHaveCount(2);

    await page.keyboard.press("Escape");
    await expect(question(page)).toBeHidden();
    await expect(page.getByTestId("steam")).toHaveCount(1);
    await expectMascot(page, "resting", home);
    await expect(page.getByTestId("steam")).toHaveCount(0);
  });
  expect(most).toBe(1);
  await expect(lantern(page)).toHaveCount(0);
  await expect(graph(page)).toBeFocused();
  await expect(page.getByTestId("tab")).toHaveCount(1);
});

test("moves from the question to the main view when the last tab is closed", async ({ openApp }) => {
  const page = await openApp();
  await open(page, fixture("question-last"));
  await expectMascot(page, "resting", home);
  await page.keyboard.press("ControlOrMeta+w");
  await expect(inQuestion(page)).toHaveCount(1);
  const most = await mostMascots(page, async () => {
    await page.getByTestId("confirm-close").click();
    await expect(question(page)).toBeHidden();
    await expect(page.getByTestId("open-repository")).toBeVisible();
    await expectMascot(page, "napping", "main");
    await expect(page.getByTestId("steam")).toHaveCount(0);
  });
  expect(most).toBe(1);
  await expect(page.locator(home).getByTestId("mascot")).toHaveCount(0);
  await expect(lantern(page)).toBeVisible();
});

test("returns to the corner when one of two tabs is closed", async ({ openApp }) => {
  const page = await openApp();
  await open(page, fixture("question-first"));
  await open(page, fixture("question-second"));
  await expect(page.getByTestId("tab")).toHaveCount(2);
  await expectMascot(page, "resting", home);
  await page.keyboard.press("ControlOrMeta+w");
  await expect(inQuestion(page)).toHaveCount(1);
  await page.getByTestId("confirm-close").click();
  await expect(page.getByTestId("tab")).toHaveCount(1);
  await expectMascot(page, "resting", home);
  await expect(lantern(page)).toHaveCount(0);
});

test("shows the raccoon in the question at once without steam in calm mode, and with reduced motion", async ({ openApp }) => {
  const page = await openApp(undefined, { reducedMotion: "reduce" });
  await page.request.put("/api/preferences", { data: { ...(await (await page.request.get("/api/preferences")).json()), calmMode: true } });
  await page.reload();
  await open(page, fixture("question-calm"));
  await expectMascot(page, "resting", home);
  await page.keyboard.press("ControlOrMeta+w");
  await expect(inQuestion(page)).toHaveCount(1);
  await expect(page.getByTestId("steam")).toHaveCount(0);
  await expect(inQuestion(page).locator("svg")).toHaveClass(/still/);
  await expect(lantern(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expectMascot(page, "resting", home);
  await expect(page.getByTestId("steam")).toHaveCount(0);
});

/** How far the question's content overflows a box that scrolls, sampled on every frame. */
async function watchOverflow(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen = { worst: 0, frames: 0, stop: false };
    (window as unknown as { __overflow: typeof seen }).__overflow = seen;
    const tick = () => {
      const box = document.querySelector("dialog");
      if (box?.open) {
        seen.frames++;
        // Content that drifts out over a visible edge is no scrollbar; only a box that scrolls or clips counts.
        const scrolls = !["visible", "clip"].includes(getComputedStyle(box).overflowX);
        if (scrolls) seen.worst = Math.max(seen.worst, box.scrollWidth - box.clientWidth);
      }
      if (!seen.stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function overflow(page: Page): Promise<{ worst: number; frames: number }> {
  return page.evaluate(() => {
    const seen = (window as unknown as { __overflow: { worst: number; frames: number; stop: boolean } }).__overflow;
    seen.stop = true;
    return { worst: seen.worst, frames: seen.frames };
  });
}

for (const scheme of ["light", "dark"] as const) {
  for (const size of [{ width: 800, height: 500 }, { width: 1920, height: 1080 }]) {
    for (const calm of [false, true]) {
      test(`shows no horizontal scrollbar in the question while he moves in and out (${scheme}, ${size.width} by ${size.height}${calm ? ", calm" : ""})`, async ({ openApp }) => {
        const page = await openApp(undefined, { colorScheme: scheme, viewport: size });
        if (calm) await page.request.put("/api/preferences", { data: { ...(await (await page.request.get("/api/preferences")).json()), calmMode: true } });
        if (calm) await page.reload();
        await open(page, fixture(`overflow-${scheme}-${size.width}-${calm}`));
        await expectMascot(page, "resting", home);
        await graph(page).focus();
        await watchOverflow(page);
        await page.keyboard.press("ControlOrMeta+w");
        await expect(question(page)).toContainText("Close overflow-");
        await expect(inQuestion(page)).toHaveCount(1);
        await expect(page.getByTestId("steam")).toHaveCount(0);
        await page.keyboard.press("Escape");
        await expect(question(page)).toBeHidden();
        await expectMascot(page, "resting", home);
        await expect(page.getByTestId("steam")).toHaveCount(0);
        const seen = await overflow(page);
        expect(seen.frames).toBeGreaterThan(0);
        expect(seen.worst).toBe(0);
      });
    }
  }
}
