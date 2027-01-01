const L = require("./lib"); const { check, sleep, fs } = L;
const { execFile } = require("node:child_process");
const run = (cwd, args) => new Promise((done) => execFile("git", args, { cwd, env: L.env }, (e, o, se) => done(e ? { ok: false, out: args.join(" ") + ": " + se.trim() } : { ok: true, out: o })));
(async () => {
  const r = L.repo("p2");
  for (let i = 0; i < 300; i++) r.write(`f/${i}.txt`, `file ${i}\n`);
  const base = r.commit("Base here");
  for (let i = 0; i < 100; i++) r.write(`f/${i}.txt`, `changed ${i}\n`);
  r.commit("Second here");
  r.git("switch", "-q", "-c", "topic"); r.write("topic.txt", "t\n"); r.commit("Topic here"); r.git("switch", "-q", "main");
  r.write("main2.txt", "m\n"); r.commit("Main two"); r.write("0live.txt", "start\n");
  const app = await L.start("p2"); const { page } = app; const u = L.ui(page); await app.open(r); await u.ready();
  await u.row("Base here").click(); await u.wip().click({ modifiers: ["Control"] });
  await page.getByRole("heading", { name: "Comparing with uncommitted changes" }).waitFor(); await u.file("0live.txt").click(); await page.getByTestId("diff-view").waitFor();
  const origin = new URL(page.url()).origin; const id = (await (await app.context.request.get(origin + "/api/repositories")).json()).tabs[0].id;
  let stop = false, reads = 0; const bad = [];
  const hammer = async () => { while (!stop) { const res = await app.context.request.get(`${origin}/api/repositories/${id}/changes?kind=compareWorking&base=${base}`); reads++; if (res.status() !== 200) bad.push(res.status() + " " + (await res.text()).slice(0, 200)); const d = await app.context.request.get(`${origin}/api/repositories/${id}/changes/diff?kind=compareWorking&base=${base}&path=0live.txt`); if (d.status() !== 200) bad.push("diff " + d.status() + " " + (await d.text()).slice(0, 200)); } };
  const hammers = [hammer(), hammer(), hammer()];
  const failures = []; let ops = 0;
  const op = async (...args) => { ops++; const res = await run(r.dir, args); if (!res.ok) failures.push(res.out); return res.ok; };
  for (let i = 0; i < 40; i++) {
    r.write("0live.txt", "round " + i + "\n"); r.write(`f/${200 + i}.txt`, "round " + i + "\n");
    await op("add", "-A"); await op("commit", "-q", "-m", "round " + i);
    r.write("0live.txt", "after " + i + "\n"); await op("add", "0live.txt"); await op("commit", "-q", "-m", "after " + i);
    if (i % 5 === 0) {
      await op("switch", "-q", "topic"); await op("rebase", "-q", "main"); await op("switch", "-q", "main");
    }
    if (i % 7 === 0) { r.write("0live.txt", "stash " + i + "\n"); await op("stash", "push", "-q"); await op("stash", "pop", "-q"); await op("checkout", "-q", "--", "0live.txt"); }
  }
  stop = true; await Promise.all(hammers);
  console.log("git operations", ops, "failed", failures.length, "reads", reads, "bad answers", bad.length);
  console.log(failures.slice(0, 6).join("\n")); console.log([...new Set(bad)].slice(0, 6).join("\n"));
  check("git commands of the terminal all worked while the comparison was read", failures.length === 0, failures.length);
  check("every read answered 200", bad.length === 0, bad.length);
  r.write("0live.txt", "THE END\n"); r.write("0last.txt", "x\n");
  await sleep(4000);
  const want = [...r.git("diff", "--name-only", base).trim().split("\n"), "0last.txt"].sort();
  const api = (await (await app.context.request.get(`${origin}/api/repositories/${id}/changes?kind=compareWorking&base=${base}`)).json()).files.map((f) => f.path).sort();
  check("list is the right one at the end", JSON.stringify(api) === JSON.stringify(want), [api.length, want.length]);
  check("diff shows the end state", (await page.getByTestId("diff-view").innerText()).includes("THE END"));
  await page.keyboard.press("Escape"); await sleep(200);
  check("comparison still shown", (await page.getByTestId("comparison-panel").count()) === 1);
  console.log("panel:", (await page.locator(".comparison-title, [data-testid=comparison-sides]").allInnerTexts()).join(" | ").replace(/\n/g, " "));
  check("UI lists untracked late file", (await u.file("0last.txt").count()) === 1);
  check("index.lock not left", !fs.existsSync(r.dir + "/.git/index.lock"));
  // late answers of an old target
  await page.getByTestId("comparison-end").click(); r.git("branch", "oldbase", base); await u.side("oldbase").waitFor();
  let delayed = 0, released = 0;
  await page.route((url) => url.pathname.includes("/changes") && url.search.includes("base=" + base), async (route) => { delayed++; const res = await route.fetch().catch(() => null); await sleep(3000); released++; if (res) await route.fulfill({ response: res }).catch(() => {}); });
  const viaMenu = async (n) => { await u.side(n).click({ button: "right" }); await page.getByRole("menuitem", { name: "Compare with uncommitted changes" }).click(); };
  await viaMenu("oldbase"); await sleep(400); await viaMenu("main"); await sleep(5000);
  let shown = await u.names(); console.log("delayed", delayed, "released", released, "shown", JSON.stringify(shown));
  check("late list answer of the old base does not show", delayed > 0 && released === delayed && shown.length < 10, shown.length);
  // late diff answer: open a file of the old base, switch while it is under way
  await viaMenu("oldbase"); await sleep(4500); await u.file("0live.txt").click(); await sleep(300); await viaMenu("main"); await sleep(5000);
  shown = await u.names(); check("late diff answer of the old base does not show", shown.length < 10 && (await page.getByTestId("diff-view").count()) === 0, [shown.length, await page.getByTestId("diff-view").count()]);
  // two commits' late answer against the disk comparison
  await page.unroute(() => true).catch(() => {});
  check("no unexpected console errors", app.consoleErrors.length === 0, app.consoleErrors.slice(0, 4));
  console.log("left index copies", fs.readdirSync(require("node:os").tmpdir()).filter((f) => f.startsWith("switchyard-index-")).length);
  await app.stop(); console.log("failures", L.failures());
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
