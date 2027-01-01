const L = require("./lib"); const { sleep, fs } = L;
(async () => {
  const dir = fs.readdirSync(L.S).filter((f) => f.startsWith("r-p4-")).map((f) => L.S + "/" + f + "/repo").pop();
  const r = { dir };
  for (const f of fs.readdirSync(dir)) if (f.startsWith("churn-")) fs.rmSync(dir + "/" + f);
  const app = await L.start("p4b"); const { page } = app; const u = L.ui(page); await app.open(r); await u.ready();
  const log = []; const open = new Map();
  page.on("request", (q) => { const url = new URL(q.url()); if (url.pathname.endsWith("/changes")) { const e = { kind: url.searchParams.get("kind"), t: Date.now() }; open.set(q, e); log.push(e); } });
  const end = (q, ok) => { const e = open.get(q); if (e) { e.ms = Date.now() - e.t; e.ok = ok; open.delete(q); } };
  page.on("requestfinished", (q) => end(q, true)); page.on("requestfailed", (q) => end(q, false));
  let interval = 700, running = false, v = 0, loop;
  const startChurn = (ms) => { interval = ms; running = true; loop = (async () => { while (running) { fs.writeFileSync(dir + "/live.txt", "v" + (++v) + "\n"); fs.writeFileSync(dir + "/churn-" + v + ".txt", "x\n"); await sleep(interval); } })(); };
  const stopChurn = async () => { running = false; await loop; };
  const count = async () => ((await page.locator("app-details-panel").innerText()).match(/([\d,]+) files? changed/) || [])[1];
  await page.getByTestId("graph").focus(); await page.keyboard.press("End"); await sleep(1000);
  await u.row("Oldest one").click(); await sleep(2000);
  for (const ms of [700, 1200]) {
    // comparison opened while the file is already changing
    startChurn(ms); await sleep(1500); log.length = 0;
    const t0 = Date.now(); await u.wip().click({ modifiers: ["Control"] });
    const shown = await page.getByTestId("file-entry").first().waitFor({ timeout: 30000 }).then(() => Date.now() - t0, () => "never within 30 s");
    const l = log.filter((e) => e.kind === "compareWorking");
    console.log(`opened while changing every ${ms} ms: list shown after ms`, shown, "| reads started", l.length, "finished", l.filter((e) => e.ok).length, "aborted", l.filter((e) => e.ok === false).length, "| panel:", (await page.locator("app-details-panel").innerText()).split("\n").slice(-4).join(" / "));
    await page.screenshot({ path: L.S + `/starve-${ms}.png` });
    await stopChurn(); const s = Date.now(); await page.getByTestId("file-entry").first().waitFor(); console.log("   after the changes stop, list after ms", Date.now() - s); await sleep(4000);
    // already open, then churn
    const before = await count(); log.length = 0; startChurn(ms); await sleep(20000); const during = await count(); const l2 = log.filter((e) => e.kind === "compareWorking"); await stopChurn(); await sleep(6000);
    console.log(`   open comparison, 20 s of changes every ${ms} ms: count before ${before}, during ${during}, after ${await count()} | reads started ${l2.length}, finished ${l2.filter((e) => e.ok).length}`);
    await page.getByTestId("comparison-end").click(); await u.row("Oldest one").click(); await sleep(2000);
  }
  // baseline: uncommitted changes under the same changes
  await u.wip().click(); await sleep(2000); log.length = 0; const b = await count(); startChurn(700); await sleep(20000); const d = await count(); const l3 = log.filter((e) => e.kind === "unstaged"); await stopChurn(); await sleep(4000);
  const ms = l3.filter((e) => e.ok).map((e) => e.ms).sort((a, b) => a - b);
  console.log(`baseline uncommitted changes, every 700 ms: count before ${b}, during ${d}, after ${await count()} | reads ${l3.length}, finished ${ms.length}, median ${ms[ms.length >> 1]} ms`);
  // responsiveness
  await page.getByTestId("comparison-end").click().catch(() => {}); await u.row("Oldest one").click(); await sleep(1000); await u.wip().click({ modifiers: ["Control"] }); await page.getByTestId("file-entry").first().waitFor();
  startChurn(3000); const clicks = [];
  for (let i = 1; i <= 6; i++) { const e = page.getByTestId("file-entry").nth(i); const name = await e.getByTestId("file-name").innerText(); const t = Date.now(); await e.click(); await page.getByTestId("diff-view").getByText(name).first().waitFor(); await page.getByTestId("diff-line").first().waitFor(); clicks.push(Date.now() - t); await sleep(800); }
  console.log("click to diff while changing every 3 s, ms", clicks, "errors", app.consoleErrors.slice(0, 3));
  await stopChurn(); await app.stop();
  for (const f of fs.readdirSync(dir)) if (f.startsWith("churn-")) fs.rmSync(dir + "/" + f);
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
