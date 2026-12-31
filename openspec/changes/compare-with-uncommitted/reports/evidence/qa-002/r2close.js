const L = require("./lib"); const { sleep, fs, check, git } = L;
(async () => {
  const dir = fs.readdirSync(L.S).filter((f) => f.startsWith("r-p4-")).map((f) => L.S + "/" + f + "/repo").pop();
  const oldest = git(dir, "rev-list", "--max-parents=0", "main").trim(); git(dir, "branch", "-f", "old", oldest);
  const other = L.repo("closeother"); other.write("o.txt", "o\n"); other.commit("Other repo");
  const app = await L.start("r2close"); const { page } = app; const u = L.ui(page);
  await app.open(other); await app.open({ dir }); await u.ready();
  const log = [], open = new Map(), api = [];
  page.on("request", (q) => { const url = new URL(q.url()); if (q.method() !== "GET") api.push(q.method() + " " + url.pathname.replace(/[0-9a-f-]{20,}/, "<id>")); if (url.searchParams.get("kind") !== "compareWorking") return; const e = { t: Date.now(), k: url.pathname.endsWith("diff") ? "diff" : "list" }; open.set(q, e); log.push(e); });
  const end = (q, ok) => { const e = open.get(q); if (e) { e.ok = ok; e.ms = Date.now() - e.t; open.delete(q); } };
  page.on("requestfinished", (q) => end(q, true)); page.on("requestfailed", (q) => end(q, false));
  const names = async () => (await page.locator('[data-testid="tab"]').allInnerTexts()).map((s) => s.replace(/\s+/g, " "));
  let running = true, n = 0; const loop = (async () => { while (running) { fs.writeFileSync(dir + "/live.txt", "v" + (++n) + "\n"); await sleep(700); } })();
  const panel = page.getByTestId("comparison-panel");
  for (const round of [1, 2]) {
    if (round === 2) { await app.open({ dir }); await u.ready(); }
    await u.side("old").click({ button: "right" }); await page.getByRole("menuitem", { name: "Compare with uncommitted changes" }).click(); await panel.waitFor(); await page.getByTestId("file-entry").first().waitFor();
    if (round === 2) { await page.getByTestId("file-list").focus(); await page.keyboard.press("End"); await page.getByTestId("diff-line").first().waitFor(); }
    await sleep(2600);
    console.log("tabs before", await names(), "open reads", [...open.values()].map((e) => e.k));
    let from = log.length; const a = api.length, openBefore = [...open.values()];
    await page.locator('[data-testid="tab"].active button.close').click(); await sleep(400); const dlg = page.getByRole("dialog").or(page.getByRole("alertdialog")); let at = Date.now(); if (await dlg.count()) { console.log("dialog:", (await dlg.first().innerText()).replace(/\s+/g, " "), "| buttons", await dlg.first().getByRole("button").allInnerTexts()); from = log.length; at = Date.now(); await dlg.first().getByRole("button", { name: /^Close/ }).last().click(); }
    await sleep(2000);
    console.log("tabs after", await names(), "writes/posts", api.slice(a), "dialogs", await page.getByRole("dialog").or(page.getByRole("alertdialog")).count());
    await sleep(8000);
    check(`close ${round}: tab gone`, (await names()).length === 1, await names());
    check(`close ${round}: no comparison read begins after the close, none stays open`, log.length === from && open.size === 0 && (await panel.count()) === 0, { begun: log.slice(from).map((e) => e.k + "+" + (e.t - at)), open: open.size, ended: openBefore.map((e) => e.k + ":" + e.ok) });
  }
  running = false; await loop;
  check("no console errors", app.consoleErrors.length === 0, app.consoleErrors.slice(0, 4));
  await app.stop(); console.log("failures", L.failures());
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
