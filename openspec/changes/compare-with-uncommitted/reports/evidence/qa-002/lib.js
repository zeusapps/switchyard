const { createRequire } = require("node:module");
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const W = "<worktree>";
const { chromium } = createRequire(W + "/ui/package.json")("@playwright/test");
const S = "<scratch>";
const EXE = W + "/src/ZeusApps.Git.Desktop/bin/Release/net10.0/switchyard.exe";
const GITCONFIG = S + "/gitconfig";
fs.writeFileSync(GITCONFIG, "[user]\n name = Ada Example\n email = ada@example.test\n[core]\n autocrlf = false\n[maintenance]\n auto = false\n[protocol \"file\"]\n allow = always\n");
const env = { ...process.env, GIT_CONFIG_GLOBAL: GITCONFIG, GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0", SWITCHYARD_BELL_TOWER: S + "/no-such-program.exe" };
function git(cwd, ...args) { return execFileSync("git", args, { cwd, env, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["pipe", "pipe", "pipe"] }); }
function tryGit(cwd, ...args) { try { return { ok: true, out: git(cwd, ...args) }; } catch (e) { return { ok: false, out: String(e.stderr || e.message) }; } }
function repo(name) {
  const root = fs.mkdtempSync(S + "/r-" + name + "-");
  const dir = root + "/repo"; fs.mkdirSync(dir); git(dir, "init", "-q", "-b", "main");
  const r = {
    dir, root,
    git: (...a) => git(dir, ...a), tryGit: (...a) => tryGit(dir, ...a),
    write(f, t) { fs.mkdirSync(path.dirname(dir + "/" + f), { recursive: true }); fs.writeFileSync(dir + "/" + f, t); },
    rm(f) { fs.rmSync(dir + "/" + f, { recursive: true, force: true }); },
    commit(m) { git(dir, "add", "-A"); git(dir, "commit", "-q", "--allow-empty", "-m", m); return git(dir, "rev-parse", "HEAD").trim(); },
  };
  return r;
}
const sha = (b) => crypto.createHash("sha1").update(b).digest("hex").slice(0, 10);
function tree(dir, base = "") { const out = []; for (const e of fs.readdirSync(dir + "/" + base, { withFileTypes: true })) { if (e.name === ".git") continue; const p = base ? base + "/" + e.name : e.name; if (e.isDirectory()) out.push(...tree(dir, p)); else out.push(p + ":" + sha(fs.readFileSync(dir + "/" + p))); } return out.sort(); }
/** Git's state, read without writing: no optional locks, no diff (which would refresh the index). */
function state(r) {
  const g = (...a) => execFileSync("git", a, { cwd: r.dir, env: { ...env, GIT_OPTIONAL_LOCKS: "0" }, encoding: "utf8" });
  return JSON.stringify({ head: g("rev-parse", "HEAD"), refs: g("for-each-ref"), idx: g("ls-files", "--stage"), indexFile: sha(fs.readFileSync(r.dir + "/.git/index")), stash: g("stash", "list"), status: g("status", "--porcelain=v2", "--untracked-files=all"), files: tree(r.dir), merge: fs.existsSync(r.dir + "/.git/MERGE_HEAD") });
}
const prefs = { theme: "light", lightTheme: "switchyard", darkTheme: "switchyard", calmMode: false, sidebarWidth: 280, detailsWidth: 360, labelsWidth: 220, fileListMode: "path", diffLayout: "unified", ignoreWhitespace: false, markdownView: "rendered", authorPictures: false, keyHints: true, keyLayout: "default", sidebarCollapsed: false, detailsCollapsed: false };
let edgeArgs;
async function launchOptions() {
  const b = await chromium.launch({ channel: "msedge", headless: true, args: ["--enable-automation"] });
  const s = await b.newBrowserCDPSession(); const { arguments: c } = await s.send("Browser.getBrowserCommandLine"); await b.close();
  const own = c.filter((a) => a.startsWith("--disable-features="))[0];
  return { channel: "msedge", headless: true, ignoreDefaultArgs: [own], args: [own + ",msWindowTabManagerPublic"] };
}
async function start(name) {
  const data = fs.mkdtempSync(S + "/data-" + name + "-");
  const child = spawn(EXE, ["--no-window", "--data-dir", data], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true, env });
  let errors = ""; child.stderr.on("data", (d) => (errors += d));
  const url = await new Promise((ok, no) => { let buf = ""; child.stdout.on("data", (d) => { buf += d; if (buf.includes("\n")) ok(buf.split("\n")[0].trim()); }); child.on("exit", (c) => no(new Error("exit " + c))); });
  const browser = await chromium.launch(await launchOptions());
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(url);
  await context.route(/\/(open-in-editor|keymap\/open)$/, (r) => r.fulfill({ status: 204 }));
  await context.request.put(new URL("/api/preferences", url).href, { data: prefs });
  const writes = [], consoleErrors = [], requests = [];
  page.on("request", (q) => { const u = new URL(q.url()); if (u.pathname.startsWith("/api/")) { requests.push({ t: Date.now(), m: q.method(), u: u.pathname + u.search, q }); if (q.method() !== "GET" && /(stage|unstage|discard|commit|operation|stash|resolve|integrat|checkout|branch)/.test(u.pathname)) writes.push(q.method() + " " + u.pathname); } });
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  await page.reload();
  return {
    page, context, writes, consoleErrors, requests, data, child, errors: () => errors,
    async open(r) { const res = await context.request.post(new URL("/api/repositories", url).href, { data: { path: r.dir } }); await page.reload(); return res; },
    async stop() { await browser.close(); const done = new Promise((d) => child.once("exit", d)); child.stdin.end(); await done; },
  };
}
const ui = (page) => ({
  row: (s) => page.getByTestId("graph").locator("app-graph-row", { has: page.getByText(s, { exact: true }) }).first(),
  wip: () => page.getByTestId("graph").locator("app-graph-row.wip"),
  side: (name) => page.locator(`[data-testid="sidebar-row"][data-name="${name}"]`),
  file: (n) => page.getByTestId("file-entry").filter({ has: page.getByTestId("file-name").getByText(n, { exact: true }) }).first(),
  names: () => page.getByTestId("file-entry").getByTestId("file-name").allInnerTexts(),
  async ready() { await page.getByTestId("graph").locator("app-graph-row.wip").waitFor(); await page.getByTestId("graph-loading").waitFor({ state: "detached" }); },
});
const sleep = (ms) => new Promise((d) => setTimeout(d, ms));
let failures = 0;
function check(name, ok, extra) { if (!ok) failures++; console.log((ok ? "PASS " : "FAIL ") + name + (extra !== undefined ? "  " + (typeof extra === "string" ? extra : JSON.stringify(extra)) : "")); }
module.exports = { fs, path, S, W, repo, git, env, start, state, ui, sleep, check, sha, failures: () => failures };
