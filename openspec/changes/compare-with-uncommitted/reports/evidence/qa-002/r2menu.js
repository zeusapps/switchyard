const L = require("./lib"); const { check, sleep, fs } = L;
(async () => {
  const r = L.repo("menu");
  r.write("conflict.txt", "base\n"); r.write("a.txt", "a\n"); r.commit("Root here");
  r.git("switch", "-q", "-c", "other"); r.write("conflict.txt", "theirs\n"); r.commit("Their change");
  r.git("switch", "-q", "main"); r.write("conflict.txt", "ours\n"); r.commit("Our change"); r.write("later.txt", "l\n"); r.commit("Later commit");
  r.tryGit("merge", "other");
  const app = await L.start("menu"); const { page } = app; const u = L.ui(page); await app.open(r); await u.ready();
  const panel = page.getByTestId("comparison-panel");
  const items = async (target) => { await target.click({ button: "right" }); await page.getByRole("menuitem").first().waitFor(); const all = (await page.getByRole("menuitem").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim()); await page.keyboard.press("Escape"); await sleep(150); return all; };
  const has = (a, t) => a.some((x) => x.startsWith(t));
  const palette = async (query) => { await page.keyboard.press("Control+P"); await page.getByRole("combobox").fill(query); await sleep(200); const t = await page.getByRole("listbox", { name: "Commands" }).locator(".title").allInnerTexts(); await page.keyboard.press("Escape"); await sleep(150); return t; };

  // uncommitted changes: Mark resolved is offered
  await u.wip().click(); await u.file("conflict.txt").waitFor();
  let m = await items(u.file("conflict.txt"));
  check("uncommitted: conflicted file menu has Mark resolved", has(m, "Mark resolved"), m);
  // row chosen first, then a commit
  await u.row("Root here").click({ modifiers: ["Control"] }); await panel.waitFor();
  m = await items(u.row("Root here"));
  check("row first: menu of the compared commit has no 'Compare with selected commit'", !has(m, "Compare with selected commit") && has(m, "Compare with uncommitted changes"), m);
  m = await items(u.row("Our change"));
  check("row first: menu of another commit has no 'Compare with selected commit'", !has(m, "Compare with selected commit"), m);
  await u.file("conflict.txt").waitFor(); m = await items(u.file("conflict.txt"));
  check("comparison: conflicted file menu has no Mark resolved, has Open in editor", !has(m, "Mark resolved") && has(m, "Open in editor"), m);
  await u.file("conflict.txt").click(); await sleep(500); const p = await palette("conflicted"); console.log("   panel 'conflicted' in comparison:", p);
  check("comparison: command panel has no Mark resolved", p.some((t) => /open conflicted file/i.test(t)) && !p.some((t) => /resolved/i.test(t)), p);
  await page.keyboard.press("Escape"); await sleep(300);
  // row chosen second: commit is the selection
  await u.row("Our change").click(); await u.wip().click({ modifiers: ["Control"] }); await panel.waitFor();
  m = await items(u.row("Root here"));
  check("commit first: menu of another commit offers 'Compare with selected commit'", has(m, "Compare with selected commit"), m);
  // two commits, as before
  await u.row("Our change").click();
  m = await items(u.row("Root here")); check("one commit selected: offered", has(m, "Compare with selected commit"), m);
  await u.row("Root here").click({ modifiers: ["Control"] }); await panel.waitFor();
  m = await items(u.row("Later commit")); check("two commits: offered on a third commit", has(m, "Compare with selected commit"), m);
  m = await items(u.row("Root here")); check("two commits: offered on the second side", has(m, "Compare with selected commit"), m);
  await u.row("Later commit").click({ button: "right" }); await page.getByRole("menuitem", { name: "Compare with selected commit" }).click(); await sleep(800);
  check("two commits: the entry changes the second side", (await panel.count()) === 1 && (await u.file("later.txt").count()) === 1, await u.names());
  // palette in the uncommitted changes
  await u.wip().click(); await page.getByTestId("working-tree-summary").waitFor(); await sleep(800); await u.file("conflict.txt").getByTestId("file-name").click(); await sleep(800); const q = await palette("conflicted"); check("uncommitted: command panel has Mark resolved", q.some((t) => /mark conflicted file resolved/i.test(t)), q); await page.keyboard.press("Escape");
  // Mark resolved works in the uncommitted changes
  fs.writeFileSync(r.dir + "/conflict.txt", "resolved\n");
  await u.wip().click(); await u.file("conflict.txt").waitFor(); await u.file("conflict.txt").click({ button: "right" }); await page.getByRole("menuitem", { name: "Mark resolved" }).click(); await sleep(2000);
  check("Mark resolved works", r.git("ls-files", "-u").trim() === "" && /conflict\.txt/.test(r.git("diff", "--cached", "--name-only")), r.git("status", "--porcelain"));
  check("no console errors", app.consoleErrors.length === 0, app.consoleErrors.slice(0, 3));
  await app.stop(); console.log("failures", L.failures());
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
