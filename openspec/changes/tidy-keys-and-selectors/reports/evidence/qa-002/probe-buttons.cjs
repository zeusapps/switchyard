// QA probe: computed colors of the buttons of a question, at rest, on hover and while pressed.
// Run from anywhere: node probe-buttons.cjs <worktree>. It uses a temporary folder and a headless Edge.
const { spawn, execFileSync } = require("node:child_process");
const { mkdtempSync, writeFileSync, rmSync, mkdirSync } = require("node:fs");
const { join, delimiter } = require("node:path");
const { tmpdir } = require("node:os");
const { createRequire } = require("node:module");
const root = process.argv[2];
const { chromium } = createRequire(join(root, "ui", "package.json"))("@playwright/test");

(async () => {
  const work = mkdtempSync(join(tmpdir(), "qa002-"));
  const data = join(work, "data"), fakes = join(work, "fakes"), repo = join(work, "repo"), remote = join(work, "origin.git");
  for (const f of [data, fakes, repo, remote]) mkdirSync(f);
  for (const n of ["claude", "codex"]) writeFileSync(join(fakes, n + ".cmd"), "@exit /b 1\r\n");
  const cfg = join(data, "gitconfig");
  writeFileSync(cfg, "[user]\n\tname = Ada Example\n\temail = ada@example.test\n[core]\n\tautocrlf = false\n");
  const env = { ...process.env, GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: "1", SWITCHYARD_BELL_TOWER: join(fakes, "none.exe") };
  const key = Object.keys(env).find((k) => k.toLowerCase() === "path");
  env[key] = fakes + delimiter + env[key];
  const git = (...a) => execFileSync("git", a, { cwd: repo, env, windowsHide: true });
  git("init", "-q", "-b", "main");
  writeFileSync(join(repo, "a.txt"), "a\n"); git("add", "-A"); git("commit", "-qm", "Add a");
  execFileSync("git", ["init", "-q", "--bare", remote], { env, windowsHide: true });
  git("remote", "add", "origin", remote);
  git("push", "-q", "origin", "main", "main:develop", "main:feature/x");
  git("switch", "-q", "-c", "feature/x");
  git("branch", "-q", "--set-upstream-to=origin/develop");
  writeFileSync(join(repo, "b.txt"), "b\n"); git("add", "-A"); git("commit", "-qm", "Add b");
  git("fetch", "-q");
  writeFileSync(join(repo, "todo.txt"), "note\n");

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
    for (const scheme of ["light", "dark"]) {
      const context = await browser.newContext({ baseURL: new URL(url).origin, viewport: { width: 1440, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" });
      const signIn = await context.newPage();
      if (scheme === "light") await signIn.goto(url); else await signIn.goto(url).catch(() => {});
      await signIn.close();
      if (scheme === "dark") await context.addCookies(cookies);
      else cookies = await context.cookies();
      await context.request.put("/api/preferences", { data: { theme: "system", keyHints: true, authorPictures: false } });
      await context.request.post("/api/repositories", { data: { path: repo } });
      const page = await context.newPage();
      await page.goto("/");
      const wip = page.getByTestId("graph").locator("app-graph-row.wip");
      await wip.waitFor();

      const tokens = await page.evaluate(() => {
        const names = ["surface", "ink", "border", "hover", "surface-muted", "accent-bg", "accent", "danger-bg", "danger-border", "danger"];
        const out = {};
        for (const name of names) { const probe = document.body.appendChild(document.createElement("div")); probe.style.color = `var(--${name})`; out[getComputedStyle(probe).color] ??= []; out[getComputedStyle(probe).color].push(name); probe.remove(); }
        return out;
      });
      const word = (color) => (tokens[color] ? tokens[color].join("/") : color);
      const read = async (locator) => {
        // The transitions have ended.
        await page.waitForTimeout(250);
        const s = await locator.evaluate((e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.borderTopColor, c.color, c.flexShrink, e.className]; });
        return `bg=${word(s[0])} border=${word(s[1])} text=${word(s[2])} shrink=${s[3]} class="${s[4]}"`;
      };
      const measure = async (question, id) => {
        const button = page.getByTestId(id);
        await page.mouse.move(0, 899);
        console.log(scheme, question, id, "rest   ", await read(button));
        await button.hover();
        console.log(scheme, question, id, "hover  ", await read(button));
        await page.mouse.down();
        console.log(scheme, question, id, "pressed", await read(button));
        // Away before the release, so that the press is no click.
        await page.mouse.move(0, 899);
        await page.mouse.up();
      };
      const close = async () => {
        await page.getByTestId("confirmation-cancel").click();
        await page.getByTestId("confirmation").waitFor({ state: "detached" });
      };

      await page.getByTestId("toolbar-push").click();
      await page.getByTestId("confirmation-alternate").waitFor();
      for (const id of ["confirmation-cancel", "confirmation-alternate", "confirmation-confirm"]) await measure("push-other-name", id);
      await close();
      for (const [question, item] of [["ignore-untracked", "Ignore the untracked files"], ["discard-all", "Discard all"]]) {
        await wip.click({ button: "right" });
        await page.getByRole("menuitem", { name: item }).click();
        await page.getByTestId("confirmation").waitFor();
        for (const id of ["confirmation-cancel", "confirmation-confirm"]) await measure(question, id);
        await close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
    const ended = new Promise((done) => child.once("exit", done));
    child.stdin.end(); await ended;
    try { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch { console.log("temp folder left"); }
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
let cookies;
