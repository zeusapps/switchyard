const L = require("./lib"); const { check, sleep } = L;
const long = (mark) => Array.from({ length: 400 }, (_, i) => (i % 2 ? "new " : "old ") + i + (i === 399 ? " " + mark : "")).join("\n") + "\n";
(async () => {
  const r = L.repo("p3");
  r.write("long.txt", Array.from({ length: 400 }, (_, i) => "old " + i).join("\n") + "\n"); r.write("a.txt", "a\n"); r.write("z.txt", "z\n"); r.commit("Root here");
  r.git("switch", "-q", "-c", "feature"); r.write("feat.txt", "f\n"); r.commit("Feature work");
  r.git("switch", "-q", "main"); r.write("main-only.txt", "m\n"); r.commit("Main work"); r.git("switch", "-q", "feature");
  r.write("long.txt", long("v1")); r.write("a.txt", "a2\n"); r.write("z.txt", "z2\n");
  const r2 = L.repo("p3other"); r2.write("o.txt", "o\n"); r2.commit("Other repo");
  const app = await L.start("p3"); const { page } = app; const u = L.ui(page); await app.open(r); await app.open(r2);
  await page.getByRole("tab").filter({ hasText: /./ }).first().click(); await u.ready();
  const panel = page.getByTestId("comparison-panel"), diff = page.getByTestId("diff-view");
  await u.side("main").click({ button: "right" }); await page.getByRole("menuitem", { name: "Compare with uncommitted changes" }).click(); await panel.waitFor();
  console.log("names", await u.names());
  await u.file("long.txt").click(); await page.getByTestId("diff-line").first().waitFor();
  const vp = page.getByTestId("diff-viewport"); await vp.evaluate((e) => e.scrollTo({ top: 3000 })); await sleep(600);
  const place = () => vp.evaluate((e) => { const top = e.getBoundingClientRect().top; const l = [...e.querySelectorAll("[data-testid=diff-line]")].find((x) => x.getBoundingClientRect().bottom > top + 2); return { top: Math.round(e.scrollTop), line: l && l.innerText.replace(/\s+/g, " ").trim() }; });
  const cursor = () => page.evaluate(() => { const l = document.querySelector("[data-testid=file-list]"); const a = l && l.getAttribute("aria-activedescendant"); const e = a ? document.getElementById(a) : document.querySelector("[data-testid=file-entry][aria-selected=true]"); return e ? e.innerText.replace(/\s+/g, " ") : null; });
  const p0 = await place(), c0 = await cursor();
  for (let i = 0; i < 5; i++) { r.write("a.txt", "a again " + i + "\n"); r.write("long.txt", long("v" + (i + 2))); await sleep(700); }
  r.write("new-file.txt", "n\n"); await u.file("new-file.txt").waitFor(); await sleep(800);
  const p1 = await place(), c1 = await cursor();
  check("scroll place stays", p0.line === p1.line, [p0, p1]); check("cursor stays on the file", c0 !== null && c1 !== null && c1.includes("long.txt"), [c0, c1]);
  // commit changes merge base when since split
  await page.getByTestId("comparison-since-split").check(); await sleep(1500);
  console.log("split names", await u.names());
  check("split: main's work not listed", (await u.file("main-only.txt").count()) === 0);
  r.git("stash", "push", "-q", "-u"); r.git("merge", "-q", "--no-edit", "main"); r.git("stash", "pop", "-q");
  await sleep(2500);
  console.log("after merge", await u.names(), await panel.innerText().then((t) => t.replace(/\n/g, " ")));
  check("split follows the new merge base: main's file is not listed after the merge", (await u.file("main-only.txt").count()) === 0);
  await page.getByTestId("comparison-since-split").uncheck(); await sleep(1500);
  console.log("unsplit after merge", await u.names());
  // clean and dirty
  await u.file("long.txt").click(); await page.getByTestId("diff-line").first().waitFor();
  r.git("add", "-A"); r.git("commit", "-q", "-m", "All committed"); await sleep(2000);
  check("clean: wip row gone, comparison stays", (await u.wip().count()) === 0 && (await panel.count()) === 1);
  check("clean: list still there", (await u.file("long.txt").count()) === 1);
  r.write("again.txt", "x\n"); await u.file("again.txt").waitFor({ timeout: 8000 }); check("dirty again: followed, wip marked", (await u.wip().getByTestId("comparison-mark").count()) === 1);
  // switch branch while clean: files differ on disk
  r.rm("again.txt"); await sleep(1500); r.git("switch", "-q", "main"); await sleep(2500);
  console.log("after switch to main", await u.names(), "diff open", await diff.count());
  check("clean switch of branch is followed", (await u.file("long.txt").count()) === 0 || (await u.file("feat.txt").count()) === 0, await u.names());
  r.git("switch", "-q", "feature"); await sleep(2000);
  // tab switches
  const tabs = page.getByRole("tab"); await tabs.nth(1).click(); await sleep(800); check("other tab has no comparison", (await panel.count()) === 0);
  r.write("while-away.txt", "w\n"); await sleep(1500); await tabs.nth(0).click(); await sleep(2000);
  check("tab back: comparison and the change made while away", (await panel.count()) === 1 && (await u.file("while-away.txt").count()) === 1, await u.names());
  // status unchanged in count but commit while away, clean
  await tabs.nth(1).click(); r.git("add", "-A"); r.git("commit", "-q", "-m", "Away commit"); r.write("after-away.txt", "q\n"); await sleep(1500); await tabs.nth(0).click(); await sleep(2000);
  check("tab back after commit while away", (await u.file("after-away.txt").count()) === 1);
  // empty comparison text
  if (await diff.count()) await page.keyboard.press("Escape");
  await page.getByTestId("comparison-end").click(); r.rm("after-away.txt"); r.write("tmp.txt", "1\n"); await u.wip().waitFor();
  await u.row("Away commit").click({ button: "right" }); await page.getByRole("menuitem", { name: "Compare with uncommitted changes" }).click(); await panel.waitFor(); r.rm("tmp.txt"); await sleep(2000);
  console.log("empty text:", await page.getByTestId("changes-empty").innerText().catch(() => "none"));
  // amend removes the compared commit: order "second"
  r.write("tmp.txt", "1\n"); r.git("commit", "-q", "--amend", "-m", "Amended"); await sleep(2500);
  check("amend: comparison of the gone commit ends (chosen second)", (await panel.count()) === 0);
  // order "first": wip chosen first
  r.write("tmp2.txt", "2\n"); await u.wip().waitFor(); await u.wip().click(); await u.row("Amended").click({ modifiers: ["Control"] }); await panel.waitFor();
  r.git("commit", "-q", "--amend", "-m", "Amended again"); await sleep(2500);
  check("amend: ends and returns to uncommitted changes (chosen first)", (await panel.count()) === 0 && (await u.wip().getAttribute("aria-selected")) === "true");
  // keys compare + Escape in graph
  await u.row("Amended again").click({ modifiers: ["Control"] }); await panel.waitFor(); await page.getByTestId("graph").focus();
  await page.keyboard.press("ArrowDown"); await sleep(400); console.log("after ArrowDown panel", await panel.count(), "wip selected", await u.wip().getAttribute("aria-selected"));
  await u.row("Amended again").click(); await u.wip().click({ modifiers: ["Control"] }); await panel.waitFor(); await page.getByTestId("graph").focus(); await page.keyboard.press("Escape"); await sleep(300);
  check("Escape in the graph ends it", (await panel.count()) === 0);
  await u.wip().click({ modifiers: ["Control"] }); await panel.waitFor(); await u.wip().click({ modifiers: ["Control"] }); await sleep(200); check("Ctrl+click on the second side again ends it", (await panel.count()) === 0);
  await u.wip().click(); await u.row("Amended again").click({ modifiers: ["Control"] }); await panel.waitFor(); await u.row("Amended again").click({ modifiers: ["Control"] }); await sleep(300);
  check("chosen first: Ctrl+click on the commit again ends it", (await panel.count()) === 0 && (await u.wip().getAttribute("aria-selected")) === "true");
  check("no console errors", app.consoleErrors.length === 0, app.consoleErrors.slice(0, 4));
  await app.stop(); console.log("failures", L.failures());
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
