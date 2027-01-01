const L = require("./lib"); const { sleep, fs, check } = L; const cp = require("node:child_process");
(async () => {
  const dir = fs.readdirSync(L.S).filter((f) => f.startsWith("r-p4-")).map((f) => L.S + "/" + f + "/repo").pop();
  const clean = () => { for (const f of fs.readdirSync(dir)) if (f.startsWith("churn-")) fs.rmSync(dir + "/" + f); };
  clean(); const r = { dir };
  const app = await L.start("r2cost"); const { page } = app; const u = L.ui(page); await app.open(r); await u.ready();
  const log = []; const open = new Map();
  page.on("request", (q) => { const url = new URL(q.url()); const kind = url.pathname.endsWith("/changes") ? "list" : url.pathname.endsWith("/changes/diff") ? "diff" : null; if (!kind || url.searchParams.get("kind") !== "compareWorking") return; const e = { kind, t: Date.now() }; open.set(q, e); log.push(e); });
  const end = (q, ok) => { const e = open.get(q); if (e) { e.end = Date.now(); e.ms = e.end - e.t; e.ok = ok; open.delete(q); } };
  page.on("requestfinished", (q) => end(q, true)); page.on("requestfailed", (q) => end(q, false));
  const gits = () => cp.execFileSync("powershell", ["-NoProfile", "-Command", `@(Get-CimInstance Win32_Process -Filter "Name='git.exe'" | Where-Object { $_.ParentProcessId -eq ${app.child.pid} }).Count`], { encoding: "utf8", windowsHide: true }).trim();
  const sum = (from) => ["list", "diff"].map((k) => { const a = log.slice(from).filter((e) => e.kind === k); const ok = a.filter((e) => e.ok); const ms = ok.map((e) => e.ms).sort((x, y) => x - y); return `${k}: begun ${a.length}, finished ${ok.length}, ended early ${a.filter((e) => e.ok === false).length}, open ${a.filter((e) => e.ok === undefined).length}${ms.length ? `, median ${ms[ms.length >> 1]} ms, max ${ms[ms.length - 1]} ms` : ""}`; }).join(" | ");
  let running = false, v = 0, loop, lastChange = 0;
  const startChurn = (ms) => { running = true; loop = (async () => { while (running) { fs.writeFileSync(dir + "/live.txt", "v" + (++v) + "\n"); fs.writeFileSync(dir + "/churn-" + v + ".txt", "x\n"); lastChange = Date.now(); await sleep(ms); } })(); };
  const stopChurn = async () => { running = false; await loop; };
  const count = async () => ((await page.locator("app-details-panel").innerText()).match(/([\d,]+)\s+(files? )?changed/) || [, "?"])[1];
  const rest = async (label) => {
    const from = log.length; await sleep(12000);
    const late = log.filter((e) => e.t > lastChange + 5000).length; const lastEnd = Math.max(...log.map((e) => e.end || 0));
    console.log(`   rest ${label}: reads begun after the last change ${log.filter((e) => e.t > lastChange).length}, begun more than 5 s after it ${late}, last read ended ${lastEnd - lastChange} ms after the last change, open ${open.size}, git children ${gits()}`);
  };
  await page.getByTestId("graph").focus(); await page.keyboard.press("End"); await sleep(1000);
  for (const ms of [700, 1000, 1500]) {
    await u.row("Oldest one").click(); await sleep(2500);
    startChurn(ms); await sleep(1500); let from = log.length;
    const t0 = Date.now(); await u.wip().click({ modifiers: ["Control"] });
    const shown = await page.getByTestId("file-entry").first().waitFor({ timeout: 30000 }).then(() => Date.now() - t0, () => "never");
    console.log(`every ${ms} ms, new comparison: first list after ${shown} ms`);
    const counts = []; for (let i = 0; i < 10; i++) { await sleep(2000); counts.push(await count()); }
    console.log(`   20 s: counts ${counts.join(" ")}`); console.log("   " + sum(from));
    await page.getByTestId("file-list").focus(); await page.keyboard.press("End"); await page.getByTestId("file-name").getByText("live.txt", { exact: true }).click({ timeout: 5000 });
    from = log.length;
    const t1 = Date.now(); const shownDiff = await page.getByTestId("diff-line").first().waitFor({ timeout: 30000 }).then(() => Date.now() - t1, () => "never");
    const texts = [], counts2 = []; let visible = 0; for (let i = 0; i < 40; i++) { await sleep(500); if (await page.getByTestId("diff-line").count()) visible++; texts.push((await page.getByTestId("diff-line").allInnerTexts()).join(" ").replace(/\s+/g, " ")); if (i % 4 === 3) counts2.push(await count()); }
    console.log(`   open diff: first after ${shownDiff} ms, lines visible in ${visible}/40 samples, different contents seen ${new Set(texts.filter(Boolean)).size}; counts ${counts2.join(" ")}`);
    console.log("   " + sum(from));
    await stopChurn(); await rest("after churn");
    const onDisk = fs.readFileSync(dir + "/live.txt", "utf8").trim();
    check("diff shows the newest content after the changes stop", (await page.getByTestId("diff-line").allInnerTexts()).join(" ").includes(onDisk));
    await page.keyboard.press("Escape"); if (await page.getByTestId("comparison-end").count()) await page.getByTestId("comparison-end").click(); await sleep(1000); clean(); await sleep(3000);
    await page.getByTestId("graph").focus(); await page.keyboard.press("End"); await sleep(500);
  }
  check("no write requests", app.writes.length === 0, app.writes); check("no console errors", app.consoleErrors.length === 0, app.consoleErrors.slice(0, 3));
  await app.stop(); clean(); console.log("failures", L.failures());
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
