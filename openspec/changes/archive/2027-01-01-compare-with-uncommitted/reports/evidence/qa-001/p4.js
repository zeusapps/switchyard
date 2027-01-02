const L = require("./lib"); const { sleep, fs } = L;
const cp = require("node:child_process");
(async () => {
  const r = L.repo("p4");
  const body = (i, v) => Array.from({ length: 30 }, (_, k) => `file ${i} line ${k} v${v}`).join("\n") + "\n";
  for (let i = 0; i < 5000; i++) r.write(`d${i % 50}/f${i}.txt`, body(i, 0));
  r.commit("Oldest one");
  for (let c = 1; c <= 35; c++) { for (let i = (c - 1) * 100; i < c * 100; i++) r.write(`d${i % 50}/f${i}.txt`, body(i, c)); r.commit("Commit " + c); }
  r.write("live.txt", "0\n");
  const app = await L.start("p4"); const { page } = app; const u = L.ui(page); await app.open(r); await u.ready();
  const gits = () => { try { return cp.execFileSync("powershell", ["-NoProfile", "-Command", `@(Get-CimInstance Win32_Process -Filter "Name='git.exe'" | Where-Object { $_.ParentProcessId -eq ${app.child.pid} }).Count`], { encoding: "utf8" }).trim(); } catch { return "?"; } };
  const log = []; let open = new Map(), maxOpen = {}, n = 0;
  page.on("request", (q) => { const url = new URL(q.url()); const kind = url.pathname.endsWith("/changes") ? "list" : url.pathname.endsWith("/changes/diff") ? "diff" : null; if (!kind || !url.search.includes("compareWorking")) return; const e = { kind, t: Date.now() }; open.set(q, e); log.push(e); const now = [...open.values()].filter((x) => x.kind === kind).length; maxOpen[kind] = Math.max(maxOpen[kind] || 0, now); });
  const end = (q, ok) => { const e = open.get(q); if (e) { e.ms = Date.now() - e.t; e.ok = ok; open.delete(q); } };
  page.on("requestfinished", (q) => end(q, true)); page.on("requestfailed", (q) => end(q, false));
  // the oldest commit
  await page.getByTestId("graph").focus(); await page.getByTestId("graph").locator("app-graph-row").nth(1).click(); await page.keyboard.press("End"); await sleep(800);
  await u.row("Oldest one").click(); await sleep(3000);
  const t0 = Date.now(); await u.wip().click({ modifiers: ["Control"] }).catch(async () => { await page.keyboard.press("Home"); });
  await page.getByTestId("file-entry").first().waitFor({ timeout: 60000 }); console.log("first list shown after ms", Date.now() - t0);
  console.log("count text", (await page.locator("app-details-panel").innerText()).split("\n").slice(0, 14).join(" | "));
  await sleep(1500);
  const summary = (label) => { const l = log.filter((e) => e.kind === "list"), d = log.filter((e) => e.kind === "diff"); const f = (a) => { const ok = a.filter((e) => e.ok); const ms = ok.map((e) => e.ms).sort((x, y) => x - y); return `${a.length} started, ${ok.length} finished, ${a.filter((e) => e.ok === false).length} aborted, median ${ms[ms.length >> 1]} ms, max ${ms[ms.length - 1]} ms`; }; console.log(label, "| list:", f(l), "| diff:", f(d), "| max at once", JSON.stringify(maxOpen)); };
  summary("opening"); 
  const respond = async () => { const t = Date.now(); await page.evaluate(() => new Promise((d) => requestAnimationFrame(() => setTimeout(d, 0)))); return Date.now() - t; };
  await u.file("f0.txt").click().catch(() => {}); await page.getByTestId("diff-line").first().waitFor({ timeout: 30000 }).catch(() => console.log("no diff"));
  for (const interval of [400, 1000, 2000, 4000]) {
    log.length = 0; maxOpen = {}; const lat = []; let max = "0";
    const start = Date.now(); let v = 0;
    while (Date.now() - start < 24000) { r.write("live.txt", "v" + interval + " " + (++v) + "\n"); r.write("churn-" + interval + "-" + v + ".txt", "x\n"); await sleep(interval / 2); lat.push(await respond()); const g = gits(); if (+g > +max) max = g; await sleep(interval / 2); }
    const shownDuring = await page.getByTestId("file-entry").count();
    const header = await page.locator("app-details-panel").innerText(); 
    summary("change every " + interval + " ms (" + v + " changes in " + (Date.now() - start) + " ms)");
    console.log("   ui frame latency max ms", Math.max(...lat), "git children max seen", max, "entries drawn", shownDuring, "has newest churn file in list count:", (header.match(/\d[\d,]* files?/) || [""])[0]);
    const lastFinished = log.filter((e) => e.kind === "list" && e.ok).pop();
    console.log("   list reads finished while changing:", log.filter((e) => e.kind === "list" && e.ok && e.t + e.ms < start + 24000).length);
    const tStop = Date.now(); await sleep(12000);
    const after = log.filter((e) => e.t > tStop + 4000).length; const lastEnd = Math.max(...log.filter((e) => e.ms !== undefined).map((e) => e.t + e.ms));
    console.log("   rest: requests started more than 4 s after the last change:", after, "| last read ended ms after stop:", lastEnd - tStop, "| git children now", gits(), "| open", open.size);
  }
  // click responsiveness while churning: cursor moves and a tab of the diff
  let churn = true; const loop = (async () => { let v = 0; while (churn) { r.write("live.txt", "c" + (++v) + "\n"); await sleep(1500); } })();
  const clicks = []; for (const name of ["f1.txt", "f50.txt", "f100.txt", "f150.txt"]) { const t = Date.now(); await u.file(name).click({ timeout: 10000 }).catch((e) => console.log("click fail", name)); await page.getByTestId("diff-view").getByText(name, { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => {}); await page.getByTestId("diff-line").first().waitFor({ timeout: 30000 }).catch(() => console.log("no diff", name)); clicks.push(Date.now() - t); }
  churn = false; await loop; console.log("click to diff while changing every 1.5 s, ms", clicks);
  console.log("left index copies", fs.readdirSync(require("node:os").tmpdir()).filter((f) => f.startsWith("switchyard-index-")).length);
  console.log("console errors", app.consoleErrors.slice(0, 3));
  await app.stop();
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
