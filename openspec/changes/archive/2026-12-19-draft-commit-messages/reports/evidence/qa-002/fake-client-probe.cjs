// QA 2: functional rechecks through the interface of the package, with the fake clients of the browser tests (no paid draft).
// usage: node fake-client-probe.cjs <exe> <work-dir> <fake-client.mjs> <out-log>
const { spawn, execFileSync } = require("node:child_process");
const { createInterface } = require("node:readline");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const [exe, work, fakeScript, outLog] = process.argv.slice(2);
const log = (m) => { const l = `[${new Date().toISOString().slice(11, 23)}] ${m}`; console.log(l); fs.appendFileSync(outLog, l + "\n"); };
fs.writeFileSync(outLog, "");
const data = path.join(work, "data"), fakeDir = path.join(work, "fake"), repos = path.join(work, "repos");
for (const d of [data, fakeDir, repos]) fs.mkdirSync(d, { recursive: true });
for (const n of ["claude", "codex"]) fs.writeFileSync(path.join(fakeDir, `${n}.cmd`), `@echo off\r\nnode "${fakeScript}" ${n} %*\r\n`);
const control = (o) => { for (const n of ["claude", "codex"]) for (const k of ["input", "arguments"]) fs.rmSync(path.join(fakeDir, `${k}-${n}.txt`), { force: true }); fs.writeFileSync(path.join(fakeDir, "control.json"), JSON.stringify(o)); };
const input = (n = "claude") => { try { return fs.readFileSync(path.join(fakeDir, `input-${n}.txt`), "utf8"); } catch { return null; } };
const git = (r, ...a) => execFileSync("git", ["-C", r, ...a], { encoding: "utf8", env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" } });
function mk(name) { const r = path.join(repos, name); fs.mkdirSync(r, { recursive: true }); git(r, "init", "-q", "-b", "main"); git(r, "config", "user.name", "Ada Example"); git(r, "config", "user.email", "ada@example.test"); git(r, "config", "core.longpaths", "true"); git(r, "config", "core.autocrlf", "false"); return r; }
let serverPid = 0;
function procs() {
  const out = execFileSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | ForEach-Object { \"$($_.ProcessId)|$($_.ParentProcessId)|$($_.Name)\" }"], { encoding: "utf8", maxBuffer: 1 << 26 });
  const rows = out.split(/\r?\n/).filter(Boolean).map((l) => { const [p, pp, n] = l.split("|"); return { p: +p, pp: +pp, n }; });
  const kids = []; const q = [serverPid];
  while (q.length) { const x = q.shift(); for (const r of rows) if (r.pp === x && r.p !== x) { kids.push(r); q.push(r.p); } }
  return kids.filter((k) => /^(node|cmd|claude|codex)(\.exe)?$/i.test(k.n));
}
(async () => {
  control({ claude: {}, codex: { signedIn: true } });
  const env = { ...process.env, FAKE_CLIENT_DIR: fakeDir, PATH: fakeDir + path.delimiter + process.env.PATH };
  const child = spawn(exe, ["--no-window", "--data-dir", data], { stdio: ["pipe", "pipe", "inherit"], env, windowsHide: true });
  serverPid = child.pid;
  const url = await new Promise((d) => createInterface({ input: child.stdout }).once("line", d));
  const base = new URL(url).origin;
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const boot = await browser.newContext(); await (await boot.newPage()).goto(url); const state = await boot.storageState(); await boot.close();
  const ctx = await browser.newContext({ storageState: state, viewport: { width: 1200, height: 760 } });
  const page = await ctx.newPage();
  const open = async (r) => {
    await ctx.request.post(base + "/api/repositories", { data: { path: r } });
    await page.goto(base + "/"); await page.locator("app-graph-row.wip").click(); await page.getByTestId("working-tree-summary").waitFor();
  };
  const tabs = async () => (await (await ctx.request.get(base + "/api/repositories")).json()).tabs;
  const closeAll = async () => { for (const t of await tabs()) await ctx.request.delete(base + `/api/repositories/${t.id}`); };
  const sum = page.getByTestId("commit-summary"), desc = page.getByTestId("commit-description"), draft = page.getByTestId("draft-button");
  const pose = () => page.getByRole("button", { name: "Raccoon switchman" }).getAttribute("data-pose");
  try {
    await ctx.request.put(base + "/api/draft/client", { data: { client: "claude" } });
    // A. ANALYSIS-001 / ANALYSIS-009: 1,100 staged files with long paths
    let r = mk("many"); fs.writeFileSync(path.join(r, "z.txt"), "z\n"); git(r, "add", "-A"); git(r, "commit", "-q", "-m", "first");
    for (let i = 0; i < 1100; i++) { const d = path.join(r, "generated-assets", `with-a-long-folder-name-number-${i % 40}`); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, `and-a-long-file-name-${i}.txt`), `line ${i}\n`.repeat(3)); }
    git(r, "add", "-A");
    await open(r); await sum.fill(""); await desc.fill("");
    await draft.click(); await sum.waitFor(); await page.waitForFunction(() => document.querySelector('[data-testid="commit-summary"]').value !== "", null, { timeout: 60000 }).catch(() => {});
    const i1 = input();
    const err = await page.getByTestId("draft-error").innerText().catch(() => "none");
    const text = i1 ?? ""; const list = (text.split("Files:\n")[1] ?? "").split("\n<staged-diff>")[0]; const diffPart = text.split("<staged-diff>")[1] ?? "";
    log(`A 1,100 files: summary="${await sum.inputValue()}"; error=${err}; input ${Buffer.byteLength(text)} bytes; file list ${Buffer.byteLength(list)} bytes; diff part ${Buffer.byteLength(diffPart)} bytes; says partial: ${/partial/i.test(text)}; "more files (+" present: ${text.includes("more files (+")}`);
    await closeAll();
    // B. ANALYSIS-002: type change
    r = mk("typechange"); fs.writeFileSync(path.join(r, "a.txt"), "a\n"); fs.writeFileSync(path.join(r, "b.txt"), "b\n"); fs.writeFileSync(path.join(r, "c.txt"), "c\n"); git(r, "add", "-A"); git(r, "commit", "-q", "-m", "first");
    fs.writeFileSync(path.join(r, "b.txt"), "b\nsecond b\n"); fs.writeFileSync(path.join(r, "c.txt"), "c\nsecond c\n"); fs.writeFileSync(path.join(r, "t.tmp"), "a-target");
    const blob = git(r, "hash-object", "-w", "t.tmp").trim(); fs.rmSync(path.join(r, "t.tmp")); git(r, "update-index", "--cacheinfo", `120000,${blob},a.txt`); git(r, "add", "b.txt", "c.txt");
    control({}); await open(r); await sum.fill(""); await desc.fill("");
    await draft.click(); await page.waitForFunction(() => document.querySelector('[data-testid="commit-summary"]').value !== "", null, { timeout: 30000 });
    const t2 = input(); fs.writeFileSync(path.join(work, "typechange-input.txt"), t2);
    log("B type change: input diff part follows");
    for (const l of (t2.split("<staged-diff>")[1] ?? "").split("\n").filter((l) => /^(diff --git|\+\+\+|---|[+-][a-z])/.test(l))) log("   " + l);
    log("   file list: " + (t2.split("Files:\n")[1] ?? "").split("\n<staged-diff>")[0].replace(/\n/g, " | "));
    await closeAll();
    // E. Amend: last commit plus staged
    r = mk("amend"); fs.writeFileSync(path.join(r, "one.txt"), "one\n"); git(r, "add", "-A"); git(r, "commit", "-q", "-m", "Add one"); fs.writeFileSync(path.join(r, "two.txt"), "two\n"); git(r, "add", "-A"); git(r, "commit", "-q", "-m", "Add two"); fs.writeFileSync(path.join(r, "three.txt"), "three\n"); git(r, "add", "-A");
    await open(r); await sum.fill(""); await desc.fill("");
    control({}); await page.getByTestId("commit-amend").check(); await sum.fill(""); await desc.fill("");
    await draft.click(); await page.waitForFunction(() => document.querySelector('[data-testid="commit-summary"]').value !== "", null, { timeout: 30000 });
    const t5 = input(); log(`E amend: input holds two.txt (last commit): ${t5.includes("two.txt")}, three.txt (staged): ${t5.includes("three.txt")}, one.txt (older, must be absent): ${t5.includes("one.txt")}; summary filled; commits still ${git(r, "rev-list", "--count", "HEAD").trim()}`);
    await page.getByTestId("commit-amend").uncheck();
    // F. typed text asks first; Cancel keeps; confirm replaces
    await sum.fill("my own summary"); control({});
    await draft.click(); await page.getByTestId("confirmation").waitFor();
    log("F replace question text: " + (await page.getByTestId("confirmation").innerText()).replace(/\s+/g, " ").slice(0, 160));
    await page.getByTestId("confirmation-cancel").click();
    log(`F after Cancel: summary="${await sum.inputValue()}"; input to client captured: ${input() !== null}`);
    await closeAll();
    // C. Cancel; QA-001 / ANALYSIS-004: no draft fills the box after Cancel
    r = mk("cancel"); fs.writeFileSync(path.join(r, "a.txt"), "a\n"); git(r, "add", "-A"); git(r, "commit", "-q", "-m", "first"); fs.writeFileSync(path.join(r, "a.txt"), "a\nb\n"); git(r, "add", "-A");
    control({ claude: { delayMs: 4000 } }); await open(r); await sum.fill(""); await desc.fill("");
    await draft.click(); await page.getByTestId("draft-cancel").waitFor(); await page.waitForTimeout(1500);
    const before = procs().length; const tc = Date.now();
    await page.getByTestId("draft-cancel").click(); await draft.waitFor();
    log(`C cancel: Draft offered again after ${Date.now() - tc} ms; fake-client processes before cancel ${before}`);
    await page.waitForTimeout(8000);
    log(`C after 8 s (past the fake's 4 s delay): summary="${await sum.inputValue()}" description="${await desc.inputValue()}"; error shown: ${await page.getByTestId("draft-error").isVisible()}; pose=${await pose()}; fake-client processes ${procs().length}`);
    // failure message holds no paths and no client output
    control({ claude: { fail: true } }); await draft.click(); await page.getByTestId("draft-error").waitFor();
    const em = await page.getByTestId("draft-error").innerText(); log(`C failure message: "${em.replace(/\s+/g, " ")}"; contains a path (:\\ or /): ${/[A-Za-z]:\\|\//.test(em)}; contains client stderr "secret": ${/secret/.test(em)}; summary unchanged: "${await sum.inputValue()}"`);
    await page.getByTestId("draft-error-dismiss").click();
    // D. QA-002 tab close cancels
    control({ claude: { delayMs: 30000 } }); await draft.click(); await page.getByTestId("draft-cancel").waitFor(); await page.waitForTimeout(1500);
    const b2 = procs().length; const id = (await tabs())[0].id; const td = Date.now();
    await ctx.request.delete(base + `/api/repositories/${id}`);
    let gone = -1; for (let k = 0; k < 40; k++) { if (procs().length === 0) { gone = Date.now() - td; break; } await page.waitForTimeout(250); }
    log(`D tab close: fake-client processes before ${b2}, none left after ${gone} ms (-1 = still running after 10 s)`);
  } finally {
    await browser.close(); child.stdin.end(); await new Promise((r) => child.once("exit", r));
    log("server stopped; fake-client processes left: " + procs().length);
  }
})().catch((e) => { log("FAILED " + e.stack); process.exit(1); });
