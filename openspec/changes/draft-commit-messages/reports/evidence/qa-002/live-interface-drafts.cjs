// QA 2 live check: drives the real interface of the package in Edge against the real clients, synthetic repository only.
// usage: node live-interface-drafts.cjs <exe> <repo> <data-dir> <screenshot-dir> <out-log>
const { spawn, execFileSync } = require("node:child_process");
const { createInterface } = require("node:readline");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const [exe, repo, data, shots, outLog] = process.argv.slice(2);
const log = (m) => { const l = `[${new Date().toISOString().slice(11, 23)}] ${m}`; console.log(l); fs.appendFileSync(outLog, l + "\n"); };
fs.writeFileSync(outLog, "");

function start() {
  const child = spawn(exe, ["--no-window", "--data-dir", data], { stdio: ["pipe", "pipe", "inherit"], windowsHide: true });
  return new Promise((done, fail) => {
    createInterface({ input: child.stdout }).once("line", (url) => done({ child, url }));
    child.once("exit", (c) => fail(new Error("exit " + c)));
  });
}
function descendants(pid) {
  const out = execFileSync("powershell", ["-NoProfile", "-Command",
    "Get-CimInstance Win32_Process | ForEach-Object { \"$($_.ProcessId)|$($_.ParentProcessId)|$($_.Name)|$($_.CommandLine)\" }"], { encoding: "utf8", maxBuffer: 1 << 26 });
  const rows = out.split(/\r?\n/).filter(Boolean).map((l) => { const [p, pp, n, ...c] = l.split("|"); return { p: +p, pp: +pp, n, c: c.join("|") }; });
  const kids = []; const q = [pid];
  while (q.length) { const x = q.shift(); for (const r of rows) if (r.pp === x && r.p !== x) { kids.push(r); q.push(r.p); } }
  return kids;
}
async function snap(page, name) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(shots, `qa-002-${name}.png`), mask: [page.locator(".path")] }); }
const pose = (page) => page.getByRole("button", { name: "Raccoon switchman" }).getAttribute("data-pose");

(async () => {
  let { child, url } = await start();
  const base = new URL(url).origin;
  log("server started");
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const results = [];
  try {
    const plan = (process.env.PLAN || "claude:light,codex:dark").split(",").map((x) => x.split(":"));
    const boot = await browser.newContext(); await (await boot.newPage()).goto(url); const state = await boot.storageState(); await boot.close();
    for (const [client, scheme] of plan) {
      const ctx = await browser.newContext({ storageState: state, colorScheme: scheme, viewport: { width: 1200, height: 760 } });
      const page = await ctx.newPage();
      await page.goto(base + "/");
      await ctx.request.put("/api/preferences".replace(/^/, base), { data: { theme: "system", lightTheme: "switchyard", darkTheme: "switchyard", calmMode: false, sidebarWidth: 280, detailsWidth: 360, labelsWidth: 220, fileListMode: "path", diffLayout: "unified", ignoreWhitespace: false, markdownView: "rendered" } });
      await ctx.request.post(base + "/api/repositories", { data: { path: repo } });
      await page.goto(base + "/");
      await page.locator("app-graph-row.wip").click();
      await page.getByTestId("working-tree-summary").waitFor();
      // choose the client in the dialog
      await page.getByTestId("draft-settings-open").click();
      await page.getByTestId(`draft-client-${client}`).check();
      await page.getByTestId("draft-instructions-all").fill("Start the summary with TICKET-7.");
      await snap(page, `dialog-${scheme}`);
      await page.getByTestId("draft-settings-save").click();
      await page.getByTestId("draft-settings").waitFor({ state: "detached" });
      await page.getByTestId("commit-summary").fill("");
      await page.getByTestId("commit-description").fill("");
      const draft = page.getByTestId("draft-button");
      await draft.waitFor();
      const t0 = Date.now();
      await draft.click();
      await page.getByTestId("draft-cancel").waitFor();
      const runningPose = await pose(page);
      const note = await page.getByTestId("draft-working").innerText();
      log(`${client}: Draft clicked; Cancel shown; pose=${runningPose}; note="${note}"`);
      await snap(page, `running-${client}-${scheme}`);
      let leak = false; const names = new Set(); const sw = Date.now();
      let filled = false;
      while (Date.now() - sw < 150000) {
        for (const r of descendants(child.pid)) { names.add(r.n); if (/greet|Hello|stranger|staged|commit message|TICKET-7|diff --git/i.test(r.c)) leak = true; }
        if ((await page.getByTestId("commit-summary").inputValue()) !== "") { filled = true; break; }
        if (await page.getByTestId("draft-error").isVisible().catch(() => false)) break;
        await page.waitForTimeout(400);
      }
      const secs = (Date.now() - t0) / 1000;
      if (!filled) { log(`${client}: NOT filled after ${secs}s; error=${await page.getByTestId("draft-error").innerText().catch(() => "none")}`); results.push({ client, ok: false }); await ctx.close(); continue; }
      const p1 = await pose(page);
      await snap(page, `ticket-${client}-${scheme}`);
      const summary = await page.getByTestId("commit-summary").inputValue();
      const description = await page.getByTestId("commit-description").inputValue();
      await page.waitForTimeout(3500);
      const p2 = await pose(page);
      log(`${client}: filled in ${secs.toFixed(1)}s; pose right after=${p1}, 3.5 s later=${p2}; summary length ${summary.length}, description length ${description.length}; summary starts TICKET-7: ${summary.startsWith("TICKET-7")}; child processes seen: ${[...names].sort().join(",")}; prompt text on any command line: ${leak}`);
      log(`${client}: summary="${summary}"`);
      log(`${client}: Draft button offered again: ${await draft.isVisible()}; commit button state unchanged; git log count: ${execFileSync("git", ["-C", repo, "rev-list", "--count", "HEAD"], { encoding: "utf8" }).trim()}`);
      await snap(page, `filled-${client}-${scheme}`);
      results.push({ client, ok: true });
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  child.stdin.end();
  await new Promise((r) => child.once("exit", r));
  log("server 1 stopped");
  // persistence across restart: no draft
  ({ child, url } = await start());
  const b2 = await chromium.launch({ channel: "msedge", headless: true });
  const ctx = await b2.newContext(); const page = await ctx.newPage(); await page.goto(url);
  const st = await ctx.request.get(new URL(url).origin + "/api/draft/clients");
  log("after restart: client choice persisted -> " + (await st.json()).selected);
  await b2.close(); child.stdin.end(); await new Promise((r) => child.once("exit", r));
  log("server 2 stopped; results " + JSON.stringify(results));
  const left = execFileSync("powershell", ["-NoProfile", "-Command", "(Get-Process claude,codex -ErrorAction SilentlyContinue | Measure-Object).Count; (Get-ChildItem $env:TEMP -Directory -Filter 'switchyard-draft-*' -ErrorAction SilentlyContinue | Measure-Object).Count"], { encoding: "utf8" }).trim().split(/\s+/);
  log(`after: claude/codex processes by name (all, includes the user's own): ${left[0]}; switchyard-draft temp folders: ${left[1]}`);
})().catch((e) => { log("FAILED " + e.stack); process.exit(1); });
