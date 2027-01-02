const { spawn, execFileSync } = require("node:child_process");
const { mkdtempSync, writeFileSync, rmSync, mkdirSync } = require("node:fs");
const { join, delimiter } = require("node:path");
const { tmpdir } = require("node:os");
const { createRequire } = require("node:module");
const root = process.argv[2];
const req = createRequire(join(root, "ui", "package.json"));
const { chromium } = req("@playwright/test");

(async () => {
  const work = mkdtempSync(join(tmpdir(), "qa001-"));
  const data = join(work, "data"), fakes = join(work, "fakes"), repo = join(work, "repo");
  for (const f of [data, fakes, repo]) mkdirSync(f);
  for (const n of ["claude", "codex"]) writeFileSync(join(fakes, n + ".cmd"), "@exit /b 1\r\n");
  const cfg = join(data, "gitconfig");
  writeFileSync(cfg, "[user]\n\tname = Ada Example\n\temail = ada@example.test\n[core]\n\tautocrlf = false\n");
  const env = { ...process.env, GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: "1", SWITCHYARD_BELL_TOWER: join(fakes, "none.exe") };
  const key = Object.keys(env).find((k) => k.toLowerCase() === "path");
  env[key] = fakes + delimiter + env[key];
  const git = (...a) => execFileSync("git", a, { cwd: repo, env, windowsHide: true });
  git("init", "-q", "-b", "main"); writeFileSync(join(repo, "a.txt"), "a\n"); git("add", "-A"); git("commit", "-qm", "Add a"); git("branch", "feature/one");
  const exe = join(root, "src/ZeusApps.Git.Desktop/bin/Release/net10.0/switchyard.exe");
  const child = spawn(exe, ["--no-window", "--data-dir", data], { stdio: ["pipe", "pipe", "inherit"], windowsHide: true, env });
  const url = await new Promise((done) => require("node:readline").createInterface({ input: child.stdout }).once("line", done));
  // The same Edge switch as the suite, so that headless pages are not registered with the shell.
  const first = await chromium.launch({ channel: "msedge", headless: true, args: ["--enable-automation"] });
  const cdp = await first.newBrowserCDPSession();
  const own = (await cdp.send("Browser.getBrowserCommandLine")).arguments.find((a) => a.startsWith("--disable-features="));
  await first.close();
  const browser = await chromium.launch({ channel: "msedge", headless: true, ignoreDefaultArgs: [own], args: [own + ",msWindowTabManagerPublic"] });
  try {
    const context = await browser.newContext({ baseURL: new URL(url).origin, viewport: { width: 1440, height: 900 } });
    const signIn = await context.newPage(); await signIn.goto(url); await signIn.close();
    for (const platform of ["Win32", "MacIntel"]) {
      await context.request.put("/api/preferences", { data: { keyHints: true, authorPictures: false } });
      for (const tab of (await (await context.request.get("/api/repositories")).json()).tabs) await context.request.delete("/api/repositories/" + tab.id);
      const page = await context.newPage();
      await page.addInitScript((p) => Object.defineProperty(Navigator.prototype, "platform", { get: () => p }), platform);
      await page.goto("/");
      const mod = platform === "MacIntel" ? "Meta" : "Control";
      const open = page.getByRole("main").getByRole("button", { name: "Open repository", exact: true });
      await open.waitFor();
      await open.hover();
      const badge = page.getByRole("main").locator("app-key-hint");
      console.log(platform, "empty view title:", await open.getAttribute("title"), "| tab bar title:", await page.getByRole("banner").locator("[data-testid=open-tab]").first().getAttribute("title").catch(() => "n/a"));
      console.log(platform, "badge words:", await badge.locator("app-keys").getAttribute("aria-label"), "visible", await badge.isVisible(), "aria-hidden", await badge.getAttribute("aria-hidden"));
      await page.keyboard.down(mod);
      await page.waitForTimeout(700);
      console.log(platform, "lit with", mod, "held:", await badge.locator("app-keys").evaluate((e) => e.classList.contains("lit")));
      await page.keyboard.up(mod);
      await context.request.put("/api/preferences", { data: { keyHints: false } });
      await page.reload(); await open.waitFor(); await page.waitForTimeout(500);
      console.log(platform, "hints off: visible badges", await page.locator("app-key-hint:visible").count(), "| title", await open.getAttribute("title"));
      await context.request.put("/api/preferences", { data: { keyHints: true } });
      await context.request.post("/api/repositories", { data: { path: repo } });
      await page.reload();
      await page.getByTestId("graph").locator("app-graph-row").first().waitFor();
      await page.keyboard.press(mod + "+f");
      for (const id of ["search-previous", "search-next", "search-close"]) console.log(platform, id, await page.getByTestId(id).getAttribute("title"));
      await page.getByTestId("search-close").click();
      await page.locator("app-repo-toolbar").getByRole("button", { name: /^Branch/ }).click({ timeout: 10000 }).catch(() => {}); await page.waitForTimeout(500);
      const name = page.getByTestId("prompt-completion");
      if (await name.count()) {
        await page.getByTestId("prompt-name").fill("fea");
        await page.waitForTimeout(600);
        console.log(platform, "prompt status:", await name.textContent());
        await page.keyboard.press("Escape");
      } else console.log(platform, "prompt not opened");
      await page.close();
    }
    await context.close();
  } finally {
    await browser.close();
    const ended = new Promise((done) => child.once("exit", done));
    child.stdin.end(); await ended;
    try { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch { console.log("temp folder left"); }
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
