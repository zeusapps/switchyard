import { test as base, type BrowserContextOptions, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";

const executable = process.env["SWITCHYARD_EXECUTABLE"]
  ?? resolve(__dirname, "../../src/ZeusApps.Git.Desktop/bin/Release/net10.0", process.platform === "win32" ? "switchyard.exe" : "switchyard");

interface Running {
  child: ChildProcess;
  connectUrl: string;
}

/** Starts the real backend without a window and a disposable data folder, and ends it by closing its standard input. */
async function start(dataDirectory: string): Promise<Running> {
  const child = spawn(executable, ["--no-window", "--data-dir", dataDirectory], { stdio: ["pipe", "pipe", "inherit"], windowsHide: true });
  const lines = createInterface({ input: child.stdout! });
  const connectUrl = await new Promise<string>((done, fail) => {
    lines.once("line", done);
    child.once("exit", (code) => fail(new Error(`switchyard ended with code ${code} before printing its address`)));
  });
  return { child, connectUrl };
}

async function stop(running: Running): Promise<void> {
  if (running.child.exitCode !== null) return;
  const ended = new Promise<void>((done) => running.child.once("exit", () => done()));
  running.child.stdin!.end();
  await ended;
}

type Session = Exclude<BrowserContextOptions["storageState"], string | undefined>;

export const test = base.extend<{ signedIn: Page }, { backend: Running; session: Session }>({
  backend: [
    async ({}, use) => {
      const dataDirectory = mkdtempSync(join(tmpdir(), "switchyard-e2e-"));
      const running = await start(dataDirectory);
      await use(running);
      await stop(running);
      rmSync(dataDirectory, { recursive: true, force: true });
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
  signedIn: async ({ browser, session, backend }, use) => {
    const context = await browser.newContext({ storageState: session, baseURL: new URL(backend.connectUrl).origin });
    const page = await context.newPage();
    await page.goto("/");
    await use(page);
    await context.close();
  },
});

export { expect } from "@playwright/test";
