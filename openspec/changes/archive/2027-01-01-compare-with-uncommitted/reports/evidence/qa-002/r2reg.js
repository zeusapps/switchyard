const L = require("./lib"); const { sleep, fs, check, git } = L;
(async () => {
  const dir = fs.readdirSync(L.S).filter((f) => f.startsWith("r-p4-")).map((f) => L.S + "/" + f + "/repo").pop();
  const root = require("node:path").dirname(dir);
  for (const f of fs.readdirSync(dir)) if (f.startsWith("churn")) fs.rmSync(dir + "/" + f);
  const g = (...a) => git(dir, ...a);
  const sha = (ref) => g("rev-parse", ref).trim();
  const oldest = g("rev-list", "--max-parents=0", "HEAD").trim();
  const mid = sha("HEAD~17");
  g("branch", "-f", "old", oldest); g("branch", "-f", "mid", mid);
  g("switch", "-q", "-c", "side"); fs.writeFileSync(dir + "/side-only.txt", "s\n"); g("add", "side-only.txt"); g("commit", "-q", "-m", "Side work"); g("switch", "-q", "main");
  g("remote", "add", "origin", root + "/origin.git"); git(root, "init", "-q", "--bare", "origin.git"); g("push", "-q", "origin", "main");
  git(root, "clone", "-q", "-b", "main", root + "/origin.git", "pusher");
  g("worktree", "add", "-q", "-b", "elsewhere", root + "/wt");
  const other = L.repo("other"); other.write("o.txt", "o\n"); other.commit("Other repo"); other.write("other-dirty.txt", "d\n");
  const app = await L.start("r2reg"); const { page } = app; const u = L.ui(page); await app.open({ dir }); await u.ready();
  const log = []; const open = new Map();
  page.on("request", (q) => { const url = new URL(q.url()); const m = url.pathname.match(/\/changes(\/diff)?$/); if (!m) return; const e = { k: m[1] ? "diff" : "list", kind: url.searchParams.get("kind"), base: (url.searchParams.get("base") || "").slice(0, 7), split: url.searchParams.get("sinceSplit"), ws: url.searchParams.get("ignoreWhitespace"), path: url.searchParams.get("path"), url: url.pathname, t: Date.now() }; open.set(q, e); log.push(e); });
  const end = (q, ok) => { const e = open.get(q); if (e) { e.end = Date.now(); e.ok = ok; open.delete(q); } };
  page.on("requestfinished", (q) => end(q, true)); page.on("requestfailed", (q) => end(q, false));
  let running = false, n = 0, loop;
  const churn = () => { running = true; loop = (async () => { while (running) { fs.writeFileSync(dir + "/live.txt", "v" + (++n) + "\n"); if (n % 2) fs.writeFileSync(dir + "/churn.txt", "x\n"); else fs.rmSync(dir + "/churn.txt", { force: true }); await sleep(700); } })(); };
  const still = async () => { running = false; await loop; fs.rmSync(dir + "/churn.txt", { force: true }); };
  const panel = page.getByTestId("comparison-panel"), diff = page.getByTestId("diff-view");
  const count = async () => { const t = await page.locator("app-details-panel").innerText(); const m = t.match(/([\d,]+)\s+(files? )?changed/); return m ? +m[1].replace(/,/g, "") : null; };
  const panelText = async () => (await page.locator("app-details-panel").innerText()).replace(/\s+/g, " ").slice(0, 160);
  const size = (c) => c === null ? "-" : c > 3000 ? "old" : c > 1000 ? "mid" : "small";
  /** Samples the list size for a time: the sequence of different states seen. */
  const watch = async (ms) => { const seen = []; const t = Date.now(); while (Date.now() - t < ms) { const s = size(await count()); if (seen.at(-1) !== s) seen.push(s); await sleep(120); } return seen; };
  const after = (from, f = () => true) => log.slice(from).filter(f);
  const desc = (a) => [...new Set(a.map((e) => `${e.k}:${e.kind}:${e.base}${e.split === "true" ? ":split" : ""}`))].join(", ") || "none";
  const menuCompare = async (branch) => { await u.side(branch).click({ button: "right" }); await page.getByRole("menuitem", { name: "Compare with uncommitted changes" }).click(); await panel.waitFor(); };
  const full = async (size_) => { const t = Date.now(); while (size(await count()) !== size_) { if (Date.now() - t > 30000) throw new Error("no list of size " + size_ + ": " + await panelText()); await sleep(200); } };
  const openFile = async (name) => { if (name === "live.txt") { await page.getByTestId("file-list").focus(); await page.keyboard.press("End"); await sleep(300); } await page.getByTestId("file-name").getByText(name, { exact: true }).first().click(); await diff.waitFor(); };
  const state = () => { const x = (...a) => require("node:child_process").execFileSync("git", a, { cwd: dir, env: { ...L.env, GIT_OPTIONAL_LOCKS: "0" }, encoding: "utf8" }); return [x("rev-parse", "HEAD"), x("for-each-ref"), L.sha(fs.readFileSync(dir + "/.git/index")), x("stash", "list")].join("|"); };
  const state0 = state();

  churn(); await sleep(1500);
  // 1 another commit, during a read
  await menuCompare("old"); await full("old"); await sleep(900);
  let from = log.length; await menuCompare("mid"); let seen = await watch(7000);
  check("1 other commit: old list never shows after mid was chosen", !seen.slice(1).includes("old") && seen.at(-1) === "mid", seen);
  check("1 reads after the change are of mid only", after(from).every((e) => e.base === mid.slice(0, 7)), desc(after(from)));
  // back to old at once, twice in quick succession
  await menuCompare("old"); await sleep(150); await menuCompare("mid"); await sleep(150); await menuCompare("old"); from = log.length; seen = await watch(7000);
  check("1b quick changes end on the last target", seen.at(-1) === "old" && !seen.includes("mid"), seen);
  check("1b reads after are of old only", after(from).every((e) => e.base === oldest.slice(0, 7)), desc(after(from)));
  // 2 split switch
  await menuCompare("side"); await full("small"); await u.file("side-only.txt").waitFor();
  const split = page.getByTestId("comparison-since-split");
  await split.check(); await sleep(5000); check("2 split on: side's file not listed, under churn", (await u.file("side-only.txt").count()) === 0 && (await count()) <= 2, await count());
  await split.uncheck(); await sleep(5000); check("2 split off: listed again", (await u.file("side-only.txt").count()) === 1);
  for (let i = 0; i < 5; i++) { await split.click(); await sleep(130); }
  await sleep(6000); check("2 rapid switching ends on the last state", (await split.isChecked()) && (await u.file("side-only.txt").count()) === 0, await u.names().catch(() => null));
  await split.uncheck(); await sleep(3000);
  // 3 back to the uncommitted changes, during a read, with a diff open
  await menuCompare("old"); await full("old"); await openFile("live.txt"); await sleep(900);
  await page.keyboard.press("Escape"); from = log.length; await u.wip().click(); seen = await watch(8000);
  check("3 uncommitted: no comparison, no old list", (await panel.count()) === 0 && !seen.includes("old") && !seen.includes("mid"), seen);
  check("3 no comparison read after the switch", after(from, (e) => e.kind === "compareWorking").length === 0, desc(after(from)));
  check("3 the uncommitted changes are followed", after(from, (e) => e.kind === "unstaged" && e.ok).length >= 3, after(from, (e) => e.kind === "unstaged" && e.ok).length);
  if (await diff.count()) console.log("   diff after switch:", (await diff.innerText()).replace(/\s+/g, " ").slice(0, 120));
  // 4 a plain commit, during a read
  await page.keyboard.press("Escape"); await menuCompare("old"); await full("old"); await sleep(900);
  from = log.length; await u.row("Commit 35").click(); await sleep(8000);
  check("4 plain commit: comparison ended, commit's list shown", (await panel.count()) === 0 && (await count()) === 100, await panelText());
  check("4 no comparison read after", after(from, (e) => e.kind === "compareWorking").length === 0, desc(after(from)));
  // 5 end button
  await menuCompare("old"); await sleep(900); from = log.length; await page.getByTestId("comparison-end").click(); await sleep(8000);
  check("5 end: comparison gone and nothing read on", (await panel.count()) === 0 && after(from, (e) => e.kind === "compareWorking").length === 0, desc(after(from)));
  // 6 another file, during a diff read
  await menuCompare("old"); await full("old"); await openFile("d0/f0.txt").catch(async () => { await openFile("f0.txt"); });
  await page.getByTestId("diff-line").first().waitFor(); await sleep(900);
  const names = (await u.names()).filter((x) => /f\d+\.txt$/.test(x)).slice(1, 5);
  let wrong = [];
  for (const name of names) {
    from = log.length; await openFile(name); const id = name.match(/f(\d+)\.txt$/)[1];
    for (let i = 0; i < 20; i++) { await sleep(150); const text = (await page.getByTestId("diff-line").allInnerTexts()).slice(0, 8).join(" "); const m = text.match(/file (\d+) line/); if (m && m[1] !== id) wrong.push(name + " shows " + m[1]); }
    check("6 " + name + " shown", (await page.getByTestId("diff-line").allInnerTexts()).join(" ").includes(`file ${id} line`));
  }
  for (const name of names) { await openFile(name); await sleep(60); }
  await sleep(4000); const lastId = names.at(-1).match(/f(\d+)\.txt$/)[1];
  check("6 no late diff of another file", wrong.length === 0 && (await page.getByTestId("diff-line").allInnerTexts()).join(" ").includes(`file ${lastId} line`), wrong.slice(0, 3));
  // 7 white space option during reads
  const box = page.getByTestId("ignore-whitespace");
  from = log.length; await box.check(); await sleep(4000);
  const d = after(from, (e) => e.k === "diff");
  check("7 white space on: diff reads use it, and the diff shows", d.length > 0 && d.every((e) => e.ws === "true") && (await page.getByTestId("diff-line").count()) > 0, [d.length, [...new Set(d.map((e) => e.ws))]]);
  for (let i = 0; i < 4; i++) { await box.click(); await sleep(120); }
  await box.uncheck(); from = log.length; await sleep(4000);
  check("7 white space off again: diff reads follow", after(from, (e) => e.k === "diff").every((e) => e.ws !== "true") && (await page.getByTestId("diff-line").count()) > 0);
  // 8 another tab
  await app.context.request.post(new URL("/api/repositories", page.url()).href, { data: { path: other.dir } });
  await sleep(2500);
  const tabs = page.getByRole("tab");
  if ((await panel.count()) === 1) { await tabs.nth(1).click(); } else { console.log("   opening moved to the new tab"); await tabs.nth(0).click(); await panel.waitFor(); await sleep(1500); from = log.length; await tabs.nth(1).click(); }
  await sleep(800); from = log.length; await sleep(9000);
  const late = after(from, (e) => e.kind === "compareWorking");
  check("8 background tab reads nothing on", late.length === 0, desc(late) + " " + late.length);
  check("8 the other tab shows its own", (await panel.count()) === 0 && /Nothing selected|other-dirty/.test(await panelText()), await panelText());
  from = log.length; await tabs.nth(0).click(); await panel.waitFor(); await sleep(7000);
  check("8 back: the comparison follows again", (await count()) > 3000 && after(from, (e) => e.kind === "compareWorking" && e.k === "list" && e.ok).length >= 2, after(from, (e) => e.ok && e.k === "list").length);
  // 9 close the tab, during a read
  await sleep(500); const before9 = await tabs.count(); from = log.length;
  await page.locator('[data-testid="tab"].active button.close').click(); const clickedAt = Date.now();
  await sleep(1500); const closedAt = log.length; await sleep(8000);
  check("9 the tab is closed", (await tabs.count()) === before9 - 1, [before9, await tabs.count()]);
  console.log("   reads begun after the click:", after(from).filter((e) => e.kind === "compareWorking").map((e) => e.k + "+" + (e.t - clickedAt) + "ms").join(" ") || "none");
  check("9 tab closed: nothing reads on", after(closedAt, (e) => e.kind === "compareWorking").length === 0 && (await panel.count()) === 0, desc(after(closedAt)));
  check("git state unchanged so far, no write request", state() === state0 && app.writes.length === 0, app.writes);
  // 10 the compared commit goes away by an amend, under churn, both orders
  await still(); g("commit", "-q", "--allow-empty", "-m", "Doomed");
  await app.open({ dir }); await u.ready(); churn(); await sleep(1500);
  await u.row("Doomed").click({ button: "right" }); await page.getByRole("menuitem", { name: "Compare with uncommitted changes" }).click(); await panel.waitFor(); await sleep(1500);
  g("commit", "-q", "--amend", "--allow-empty", "-m", "Doomed two"); await sleep(5000); from = log.length; await sleep(6000);
  check("10 amend, commit chosen first: comparison ends, nothing reads on", (await panel.count()) === 0 && after(from, (e) => e.kind === "compareWorking").length === 0, desc(after(from)));
  await u.wip().click(); await u.row("Doomed two").click({ modifiers: ["Control"] }); await panel.waitFor(); await sleep(1500);
  g("commit", "-q", "--amend", "--allow-empty", "-m", "Doomed three"); await sleep(5000); from = log.length; await sleep(6000);
  check("10 amend, row chosen first: ends, back to the uncommitted changes, nothing reads on", (await panel.count()) === 0 && (await u.wip().getAttribute("aria-selected")) === "true" && after(from, (e) => e.kind === "compareWorking").length === 0, desc(after(from)));
  await still(); await sleep(4000);
  // 11 HEAD moves and the status stays: merge -s ours moves the merge base
  await menuCompare("side"); await split.check(); await sleep(4000);
  check("11 before: side's file not listed", (await u.file("side-only.txt").count()) === 0);
  const status = () => g("status", "--porcelain=v2"); const s1 = status();
  from = log.length; g("merge", "-q", "-s", "ours", "--no-edit", "side");
  const s2 = status(); const shown = await u.file("side-only.txt").waitFor({ timeout: 15000 }).then(() => true, () => false);
  check("11 status same, comparison updated after the new commit of HEAD", s1 === s2 && shown, { same: s1 === s2, shown, reads: desc(after(from)) });
  await sleep(4000);
  // 12 commit in another worktree and a fetch read nothing
  from = log.length; git(root + "/wt", "commit", "-q", "--allow-empty", "-m", "Elsewhere"); await sleep(7000);
  check("12 commit in another worktree: no comparison read", after(from, (e) => e.kind === "compareWorking").length === 0, desc(after(from)));
  git(root + "/pusher", "commit", "-q", "--allow-empty", "-m", "Remote work"); git(root + "/pusher", "push", "-q", "-f", "origin", "main");
  from = log.length; g("fetch", "-q"); await sleep(7000);
  check("12 fetch: no comparison read", after(from, (e) => e.kind === "compareWorking").length === 0, desc(after(from)));
  check("12 the fetch was seen", (await page.getByTestId("graph").getByText("Remote work").count()) > 0);
  check("open reads at the end", open.size === 0, open.size);
  check("no write request", app.writes.length === 0, app.writes); check("no console errors", app.consoleErrors.length === 0, app.consoleErrors.slice(0, 5));
  console.log("app stderr:", app.errors().slice(0, 300));
  await app.stop(); console.log("failures", L.failures());
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
