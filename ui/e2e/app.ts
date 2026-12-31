import { expect, test as base, type Browser, type BrowserContext, type BrowserContextOptions, type Locator, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { FakeBellTower } from "./fake-bell-tower";
import { FakeClients } from "./fake-clients";
import { gitTestConfig, removeFolder } from "./repository";

export const executable = process.env["SWITCHYARD_EXECUTABLE"]
  ?? resolve(__dirname, "../../src/ZeusApps.Git.Desktop/bin/Release/net10.0", process.platform === "win32" ? "switchyard.exe" : "switchyard");

/** The modifier of the app's Ctrl (Windows) or Cmd (macOS) shortcuts, for events that tests dispatch themselves; key presses use `ControlOrMeta`. */
export const shortcutModifier = process.platform === "darwin" ? { metaKey: true } : { ctrlKey: true };

/**
 * The keys that move the focus to the next and the previous control, buttons included. WebKit on macOS skips buttons with Tab (the system setting
 * "Use keyboard navigation to move focus between controls" is off by default); Option+Tab reaches them. Elsewhere, also in WebKit for Windows, Tab does.
 */
export const focusKeys = process.platform === "darwin" ? { next: "Alt+Tab", previous: "Alt+Shift+Tab" } : { next: "Tab", previous: "Shift+Tab" };

/** The version of the app under test, from the one place that sets it, so that a version bump does not break the specs. */
export const buildVersion = /<Version>([^<]+)<\/Version>/.exec(readFileSync(resolve(__dirname, "../../Directory.Build.props"), "utf8"))![1];

/**
 * The keycaps that something shows. Their accessible name is the key in words, and each cap has what it shows in `data-cap`: a spec
 * reads a key by these and not by the text of the page.
 */
export const keycaps = (locator: Locator): Locator => locator.locator("app-keys");

/** Waits until a scroll has finished, which is four equal readings 100 ms apart, and returns where it rests. */
export async function scrollSettled(scroller: Locator): Promise<number> {
  let last = -1;
  let steady = 0;
  await expect.poll(async () => {
    const top = await scroller.evaluate((element) => element.scrollTop);
    steady = top === last ? steady + 1 : 0;
    last = top;
    return steady;
  }, { intervals: [100] }).toBeGreaterThanOrEqual(4);
  return last;
}

/** Scrolls a virtual list and waits until it has drawn the rows of the new place; it draws them after the scroll event. */
export async function scrollList(list: Locator, top: number): Promise<void> {
  await list.evaluate((element, at) => element.scrollTo({ top: at }), top);
  await expect.poll(() => list.evaluate((element) => {
    const view = element.getBoundingClientRect();
    const drawn = element.querySelector(".cdk-virtual-scroll-content-wrapper")!.getBoundingClientRect();
    const height = Math.min(element.clientHeight, element.scrollHeight - element.scrollTop);
    return drawn.top <= view.top + 2 && drawn.bottom >= view.top + height - 2;
  }), { intervals: [20, 50, 100] }).toBe(true);
}

export interface Running {
  child: ChildProcess;
  connectUrl: string;
  dataDirectory: string;
  /** The fake Claude Code and Codex that this backend finds first on its PATH, so a test never starts a real client. */
  fakeClients: FakeClients;
  /** The stand-in for Bell Tower, the only one that this backend can start. It is not there until a test installs it. */
  bellTower: FakeBellTower;
}

/** Starts the real backend without a window and a disposable data folder, and ends it by closing its standard input. */
export async function start(dataDirectory: string): Promise<Running> {
  // The backend runs git for the tests' repositories, and for the writes of step 6 it commits and restores files: it gets its own
  // git configuration, so that nothing of the user's or the system's applies (identity, line-ending conversion, hooks path).
  const gitConfig = join(dataDirectory, "gitconfig-for-tests");
  writeFileSync(gitConfig, `[user]\n\tname = Ada Example\n\temail = ada@example.test\n[core]\n\tautocrlf = false\n${gitTestConfig}`);
  const fakeClients = new FakeClients(dataDirectory);
  const bellTower = new FakeBellTower(dataDirectory);
  const child = spawn(executable, ["--no-window", "--data-dir", dataDirectory], {
    stdio: ["pipe", "pipe", "inherit"],
    windowsHide: true,
    env: fakeClients.environment({ ...process.env, GIT_CONFIG_GLOBAL: gitConfig, GIT_CONFIG_NOSYSTEM: "1", SWITCHYARD_BELL_TOWER: bellTower.program }),
  });
  const lines = createInterface({ input: child.stdout! });
  const connectUrl = await new Promise<string>((done, fail) => {
    lines.once("line", done);
    child.once("exit", (code) => fail(new Error(`switchyard ended with code ${code} before printing its address`)));
  });
  return { child, connectUrl, dataDirectory, fakeClients, bellTower };
}

export async function stop(running: Running): Promise<void> {
  if (running.child.exitCode !== null) return;
  const ended = new Promise<void>((done) => running.child.once("exit", () => done()));
  running.child.stdin!.end();
  await ended;
}

type Session = Exclude<BrowserContextOptions["storageState"], string | undefined>;

// Pictures of people are off, so that no test asks the backend for one, and the backend never reaches an outside service. author-pictures.spec.ts turns them on and answers /api/avatars/** itself.
const defaults = { theme: "system", lightTheme: "switchyard", darkTheme: "switchyard", calmMode: false, sidebarWidth: 280, detailsWidth: 360, labelsWidth: 220, fileListMode: "path", diffLayout: "unified", ignoreWhitespace: false, markdownView: "rendered", authorPictures: false, keyHints: true, keyLayout: "default", sidebarCollapsed: false, detailsCollapsed: false };

/** Opens the interface in a new signed-in browser context. `prepare` runs before the first page load, for example to intercept requests. */
export type OpenApp = (prepare?: (page: Page) => Promise<void>, options?: BrowserContextOptions, settings?: { withoutEditorStub?: boolean }) => Promise<Page>;

/**
 * Opt-in load mode for finding tests that only pass on a fast machine: `SWITCHYARD_E2E_CPU_THROTTLE=4` slows every page of
 * Chromium down by that factor (CDP `Emulation.setCPUThrottlingRate`). Without the variable, or in WebKit, nothing changes.
 */
const cpuThrottle = Number(process.env["SWITCHYARD_E2E_CPU_THROTTLE"] ?? "1");

function throttleNewPages(context: BrowserContext): void {
  if (!(cpuThrottle > 1)) return;
  const slow = async (page: Page): Promise<void> => {
    const session = await context.newCDPSession(page);
    await session.send("Emulation.setCPUThrottlingRate", { rate: cpuThrottle });
  };
  context.on("page", (page) => void slow(page).catch(() => undefined));
}

function throttleBrowser(browser: Browser): Browser {
  if (!(cpuThrottle > 1)) return browser;
  const create = browser.newContext.bind(browser);
  browser.newContext = async (options) => {
    const context = await create(options);
    throttleNewPages(context);
    return context;
  };
  return browser;
}

export const test = base.extend<{ signedIn: Page; openApp: OpenApp; fake: FakeClients }, { backend: Running; session: Session }>({
  browser: [
    async ({ browser }, use) => {
      await use(throttleBrowser(browser));
    },
    { scope: "worker" },
  ],
  backend: [
    async ({}, use) => {
      const dataDirectory = mkdtempSync(join(tmpdir(), "switchyard-e2e-"));
      const running = await start(dataDirectory);
      await use(running);
      await stop(running);
      await removeFolder(dataDirectory);
    },
    { scope: "worker" },
  ],
  /** The connect address works once, so the first visit signs in and its cookie is reused for every test. */
  session: [
    async ({ browser, backend }, use) => {
      const context = await browser.newContext();
      await (await context.newPage()).goto(backend.connectUrl);
      const session = await context.storageState();
      await context.close();
      await use(session);
    },
    { scope: "worker" },
  ],
  openApp: async ({ browser, session, backend }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (prepare, options, settings) => {
      const context = await browser.newContext({ storageState: session, baseURL: new URL(backend.connectUrl).origin, ...options });
      contexts.push(context);
      // No test may reach the real editor adapter: every request to open a file is answered here. A spec that inspects the requests
      // installs its own page route (`stubEditor`), which runs before this one.
      if (!settings?.withoutEditorStub) await context.route(/\/api\/repositories\/[^/]+\/open-in-editor$/, (route) => route.fulfill({ status: 204 }));
      if (!settings?.withoutEditorStub) await context.route(/\/api\/keymap\/open$/, (route) => route.fulfill({ status: 204 }));
      // The backend lives as long as the worker, so every test starts from the default preferences.
      await context.request.put("/api/preferences", { data: defaults });
      // Tabs are kept by the backend too, so every test starts with none.
      const open = (await (await context.request.get("/api/repositories")).json()) as { tabs: { id: string }[] };
      for (const tab of open.tabs) await context.request.delete(`/api/repositories/${tab.id}`);
      const page = await context.newPage();
      await prepare?.(page);
      await page.goto("/");
      return page;
    });
    // The backend lives as long as the worker. Closing the tabs releases the watchers and git processes on the test's repositories, so that the spec can delete its folder.
    if (contexts.length > 0) {
      const open = (await (await contexts[0].request.get("/api/repositories")).json()) as { tabs: { id: string }[] };
      for (const tab of open.tabs) await contexts[0].request.delete(`/api/repositories/${tab.id}`);
    }
    for (const context of contexts) await context.close();
  },
  /** The fake AI clients of the backend, reset to clients that work before each test. */
  fake: async ({ backend }, use) => {
    backend.fakeClients.set({});
    await use(backend.fakeClients);
    backend.fakeClients.set({});
  },
  signedIn: async ({ openApp }, use) => {
    await use(await openApp());
  },
});

export { expect } from "@playwright/test";
