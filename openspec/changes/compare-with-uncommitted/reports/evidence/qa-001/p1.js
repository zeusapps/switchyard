const L = require("./lib");
const { check, sleep } = L;
const lines = (a, b) => [a, "two", "three", "four", "five", "six", "seven", "eight", "nine", b].join("\n") + "\n";
function make() {
  const r = L.repo("p1");
  const sub = L.repo("p1sub"); sub.write("s.txt", "s\n"); sub.commit("sub one");
  r.write("kept.txt", lines("one", "ten")); r.write("dir/a.txt", "a\n"); r.write("dir/b.txt", "b\n"); r.write("conflict.txt", "base\n");
  r.git("submodule", "add", "-q", sub.dir, "mod"); r.commit("Start here"); r.git("branch", "base-branch");
  r.git("switch", "-q", "-c", "other"); r.write("conflict.txt", "theirs\n"); r.commit("Their change");
  r.git("switch", "-q", "main"); r.write("conflict.txt", "ours\n"); r.write("later.txt", "later\n"); r.commit("Later commit");
  r.tryGit("merge", "other");
  r.write("kept.txt", lines("one staged", "ten")); r.git("add", "kept.txt"); r.write("kept.txt", lines("one staged", "ten not staged"));
  r.write("dir/a.txt", "a changed\n"); r.write("dir/b.txt", "b changed\n"); r.write("dir/new/u.txt", "u\n"); r.write("mod/s.txt", "dirty\n");
  return r;
}
(async () => {
  const app = await L.start("p1"); const { page } = app; const u = L.ui(page);
  const r = make(); await app.open(r); await u.ready();
  const before = L.state(r);
  const same = (step) => check(step + ": git state unchanged, no write request", L.state(r) === before && app.writes.length === 0, app.writes);
  const writeUi = async (step) => {
    const found = await page.evaluate(() => [...document.querySelectorAll("button, [role=menuitem], input[type=checkbox], textarea")].filter((e) => e.getClientRects().length).map((e) => ((e.getAttribute("aria-label") || e.title || e.innerText || e.getAttribute("data-testid") || "") + "").trim().replace(/\s+/g, " ")).filter((t) => /stage|discard|resolv|commit message|^commit\b|stash/i.test(t)));
    check(step + ": no writing control shown", found.filter((t) => !/^(Stash|Pop|More ways to stash|There is no stash|Resolve the conflicted files first)/i.test(t)).length === 0, [...new Set(found)]);
  };
  const keys = async () => { for (const k of ["Space", "Shift+Space", "Delete", "Backspace", "Control+Shift+S", "Control+Shift+U"]) { const had = await page.getByTestId("comparison-end").count(); await page.keyboard.press(k); await sleep(120); if (had && !(await page.getByTestId("comparison-end").count())) console.log("  comparison ENDED by", k, "focus", await page.evaluate(() => { const a = document.activeElement; return a.tagName + " " + (a.getAttribute("data-testid") || a.className) + " " + (a.getAttribute("data-name")||""); })); if (await page.getByRole("dialog").or(page.getByRole("alertdialog")).count()) { console.log("  DIALOG after", k, await page.getByRole("dialog").or(page.getByRole("alertdialog")).first().innerText()); await page.keyboard.press("Escape"); } } };
  const toWip = async () => { await page.keyboard.press("Escape"); await sleep(100); if (await page.getByTestId("comparison-end").count()) await page.getByTestId("comparison-end").click(); if (await page.getByTestId("diff-view").count()) await page.keyboard.press("Escape"); await u.wip().click(); await page.getByTestId("working-tree-summary").waitFor(); };
  const panel = () => page.getByRole("heading", { name: "Comparing with uncommitted changes" }).waitFor();
  const toCompare = async () => { await u.side("base-branch").click({ modifiers: ["Control"] }); await page.getByTestId("file-list").focus(); };

  // A: wip chosen with a file under the cursor, diff closed: ctrl+click a commit in the graph, keys at once.
  await toWip(); await page.getByTestId("file-list").focus(); await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await sleep(500); await page.keyboard.press("Escape"); await sleep(300); console.log("diff open after escape", await page.getByTestId("diff-view").count());
  await u.row("Start here").click({ modifiers: ["Control"] }); await keys(); await panel(); await keys(); await sleep(800); same("A graph ctrl+click then keys");
  await writeUi("A");
  console.log("listed", await u.names());
  // B: diff open with a selected line, switch from the sidebar, keys at once
  await toWip(); await u.file("kept.txt").click(); await page.getByTestId("diff-view").waitFor(); await page.getByTestId("line-gutter").first().waitFor();
  await page.getByTestId("line-gutter").nth(3).click().catch((e) => console.log("gutter", e.message.split("\n")[0]));
  await toCompare(); await sleep(1000); await page.screenshot({path:L.S+"/b1.png"}); console.log("B writes",app.writes,L.state(r)===before,await page.getByTestId("comparison-panel").count()); await keys(); await panel(); await keys(); await sleep(800); same("B line chosen then sidebar ctrl+click");
  await writeUi("B"); check("B unstaged diff closed or replaced", (await page.getByTestId("hunk-stage").count()) + (await page.getByTestId("hunk-discard").count()) === 0);
  // C: hunk button focused
  await toWip(); await u.file("kept.txt").click(); await page.getByTestId("hunk-stage").first().waitFor(); await page.getByTestId("hunk-stage").first().focus();
  await toCompare(); await panel(); await page.keyboard.press("Enter"); await keys(); await sleep(800); same("C hunk button focused then compare");
  // D: several files marked
  await toWip(); await u.file("a.txt").click().catch(async () => await page.getByTestId("file-entry").filter({ hasText: "a.txt" }).first().click());
  await page.getByTestId("file-entry").filter({ hasText: "b.txt" }).first().click({ modifiers: ["Control"] });
  await toCompare(); await keys(); await panel(); await keys(); await sleep(800); same("D marked files then compare");
  // E: tree mode, folder row
  await page.getByTestId("comparison-end").click(); await toWip(); await page.getByTestId("file-list").focus(); await page.keyboard.press("t");
  const folder = page.getByTestId("file-list").getByText("dir", { exact: true }).first(); await folder.click();
  await toCompare(); await keys(); await panel(); await keys(); await sleep(500); same("E folder chosen then compare");
  await writeUi("E tree");
  await folder.click(); await keys(); await sleep(500); same("E folder in comparison with keys");
  await folder.hover(); await writeUi("E folder hover");
  const menu = async (step, target) => { await target.click({ button: "right" }); const items = await page.getByRole("menuitem").allInnerTexts(); console.log("menu", step, JSON.stringify(items.map((s) => s.replace(/\s+/g, " ")))); if (items.length) await page.keyboard.press("Escape"); await sleep(100); return items; };
  const bad = (items) => items.filter((t) => /^(stage|unstage|discard|mark|accept|take)/i.test(t));
  for (const [n, t] of [["folder", folder], ["file kept", u.file("kept.txt")], ["file conflict", u.file("conflict.txt")], ["file submodule", u.file("mod")], ["untracked", page.getByTestId("file-entry").filter({ hasText: "u.txt" }).first()]]) { if (n === "file kept") { await page.getByTestId("file-list").focus(); await page.keyboard.press("t"); await sleep(300); } check("menu of " + n + " offers no write", bad(await menu(n, t)).length === 0); }
  await menu("wip row in comparison", u.wip());
  // command panel with a chosen conflicted file
  await page.screenshot({path:L.S+"/c1.png"}); await u.file("conflict.txt").click(); await page.screenshot({path:L.S+"/c2.png"}); await page.getByTestId("diff-view").waitFor(); await writeUi("conflict diff");
  console.log("conflict diff text", (await page.getByTestId("diff-view").innerText()).slice(0, 300).replace(/\n/g, " | "));
  await keys(); await sleep(500); same("conflicted file keys");
  await page.keyboard.press("Control+P"); const titles = await page.getByRole("listbox", { name: "Commands" }).locator(".title").allInnerTexts(); console.log("commands", JSON.stringify(titles)); await page.keyboard.press("Escape");
  check("command panel offers no write on files", !titles.some((t) => /^(Stage|Unstage|Discard|Mark|Swap)/.test(t)), titles.filter((t) => /stage|discard|mark|swap|commit/i.test(t)));
  // diff view: lines, menu, drag over gutter
  await u.file("kept.txt").click(); await page.getByTestId("diff-line").first().waitFor();
  const dl = page.getByTestId("diff-line"); const a = await dl.nth(0).boundingBox(), b = await dl.nth(3).boundingBox();
  await page.mouse.move(a.x + 10, a.y + 5); await page.mouse.down(); await page.mouse.move(b.x + 10, b.y + 5); await page.mouse.up();
  await keys(); await writeUi("diff after drag over gutter"); await menu("diff line", dl.nth(1)); await sleep(500); same("diff drag and keys");
  // drag a file onto something
  await u.file("kept.txt").dragTo(u.wip()).catch(() => {}); await sleep(300); same("drag a file");
  // the diff of the split and layout
  await page.keyboard.press("Escape"); await page.getByTestId("comparison-since-split").check(); await keys(); await sleep(500); same("since the split");
  // F: dialog for discard open while the view changes
  await toWip(); await page.getByTestId("file-list").focus(); await page.getByTestId("file-entry").filter({ hasText: "a.txt" }).first().click(); await page.getByTestId("file-list").focus(); await page.keyboard.press("Delete");
  const dialog = page.getByRole("dialog").or(page.getByRole("alertdialog"));
  await dialog.first().waitFor({ timeout: 5000 }); console.log("dialog:", (await dialog.first().innerText()).replace(/\n/g, " | "));
  await u.row("Start here").click({ modifiers: ["Control"], timeout: 1500 }).then(() => console.log("row click went through the dialog"), () => console.log("row click blocked by the dialog"));
  await u.side("base-branch").click({ modifiers: ["Control"], timeout: 1500 }).then(() => console.log("sidebar click went through"), () => console.log("sidebar click blocked"));
  await page.keyboard.press("Control+P"); await sleep(200); console.log("command panel over dialog:", await page.getByRole("listbox", { name: "Commands" }).count());
  await page.keyboard.press("Escape"); await sleep(400); same("F dialog cancelled");
  // Ctrl+Enter from the comparison, with a message typed earlier and something staged: it may only go to the message.
  await toWip(); await page.locator("textarea").first().fill("Typed earlier"); await toCompare(); await panel(); await page.getByTestId("graph").focus().catch(() => {}); await page.keyboard.press("Control+Enter"); await sleep(800);
  console.log("after Ctrl+Enter: comparison panels", await page.getByTestId("comparison-panel").count(), "focus", await page.evaluate(() => document.activeElement?.tagName + " " + document.activeElement?.value)); same("Ctrl+Enter once from the comparison");
  check("no console errors", app.consoleErrors.length === 0, app.consoleErrors.slice(0, 5));
  await app.stop(); console.log("failures", L.failures());
})().catch(async (e) => { console.log("CRASH", e.stack); process.exit(1); });
