// Run with QA_WORKTREE=<top of the worktree>, B=edge or B=webkit and P=a to e. qa-011: keys on a removal that loses work, disabled checkboxes, the stash prompt, lost focus.
import { start } from "./probe-common-qa-010.mjs";
const { B, page, dlg, open, close, end, who, snap, delta, sleep, updates, git, p, dirty, write, command, tab } = await start();
const P = process.env.P;
const sent = []; page.on("request", (r) => { if (r.method() !== "GET" && !r.url().includes("/preferences")) sent.push(r.method() + " " + new URL(r.url()).pathname); });
const at = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const tabTo = async (id) => { for (let i = 0; i < 16; i++) { if ((await who()).startsWith(id)) return true; await page.keyboard.press("Tab"); await sleep(80); } return false; };
const hint = async () => (await snap()).filter((l) => l.includes("ENTER")).map((l) => l.split(" @")[0].replace("button ", "")).join(",") || "none";
const say = async (label) => console.log("  ", label, "| open", await dlg.count(), "| focus", (await who()).slice(0, 34), "| Enter on", (await dlg.count()) ? await hint() : "-");
const trees = () => git(p, "worktree", "list").trim().split("\n").length;
const heading = async () => { const b = await dlg.locator("h2").first().boundingBox(); return [b.x + 5, b.y + b.height / 2]; };
const held = async (key, n = 12) => { await page.keyboard.down(key); for (let i = 0; i < n; i++) { await sleep(60); await page.keyboard.down(key); } await page.keyboard.up(key); };
const combos = [[], ["Shift"], ["Control"], ["Alt"], ["Meta"], ["Control", "Shift"]];
async function battery(label, id) {
  const before = trees(); sent.length = 0;
  for (const mouse of [false, true]) for (const mods of combos) for (const how of ["once", "held"]) {
    if (!(await dlg.count())) { console.log("   !! closed before", label, mods.join("+"), how, mouse); return; }
    await tabTo(id);
    if (mouse) { await page.mouse.move(...await heading()); await page.mouse.down(); await sleep(80); }
    for (const m of mods) await page.keyboard.down(m);
    if (how === "once") await page.keyboard.press("Enter"); else await held("Enter");
    for (const m of [...mods].reverse()) await page.keyboard.up(m);
    if (mouse) await page.mouse.up();
    await sleep(250);
    if (trees() !== before || sent.length || !(await dlg.count())) console.log("   !! ", label, mods.join("+") || "plain", how, mouse ? "mouse held" : "", "| worktrees", before, "->", trees(), "| sent", sent.join(","), "| open", await dlg.count());
    sent.length = 0;
  }
  console.log(B, label, "| 24 Enter forms | worktrees", before, "->", trees(), "| open", await dlg.count(), "| focus", await who(), "| button", await page.getByTestId(id).textContent().then((t) => t.trim()).catch(() => "-"));
}
const newTree = async (name, dirtyFile) => { git(p, "worktree", "add", "-q", p + "-" + name, "-b", name); if (dirtyFile) write(p + "-" + name, "unsaved-work.txt"); await sleep(2500); };
const removalOf = async (name) => { await tab("ui1"); await command("Remove worktree " + p.split(/[\\/]/).pop() + "-" + name); await sleep(1500); };
if (P === "a") {
  await newTree("rma", true); await removalOf("rma"); await say("removal with changes opened"); await battery("removal loses work", "removal-confirm");
  await tabTo("removal-confirm"); let b = trees(); await page.keyboard.press("Space"); await sleep(3500); console.log(B, "removal Space: worktrees", b, "->", trees()); await close();
  await newTree("rmb", true); await removalOf("rmb"); b = trees(); await page.getByTestId("removal-confirm").click(); await sleep(3500); console.log(B, "removal click: worktrees", b, "->", trees()); await close();
  for (const [name, mods] of [["rmc", []], ["rmd", ["Shift"]]]) { await newTree(name, false); await removalOf(name); await tabTo("removal-confirm"); await say("clean removal"); b = trees(); for (const m of mods) await page.keyboard.down(m); await page.keyboard.press("Enter"); for (const m of mods) await page.keyboard.up(m); await sleep(3500); console.log(B, "clean removal", mods.join("+") || "plain", "Enter: worktrees", b, "->", trees()); await close(); }
}
if (P === "b") {
  const merged = async (name, dirtyFile) => { git(p, "worktree", "add", "-q", p + "-" + name, "-b", name); write(p + "-" + name, name + ".txt"); git(p + "-" + name, "add", "-A"); git(p + "-" + name, "commit", "-qm", name); git(p, "stash", "push", "-q", "-u"); git(p, "merge", "-q", "--no-ff", "-m", name, name); git(p, "push", "-q", "origin", "main"); git(p, "stash", "pop", "-q"); if (dirtyFile) write(p + "-" + name, "unsaved-work.txt"); };
  const clean = async () => { await tab("ui1"); await command("Clean up worktrees"); await sleep(3000); const boxes = dlg.locator("li input[type=checkbox]:enabled"); for (let i = 0; i < await boxes.count(); i++) if (!(await boxes.nth(i).isChecked())) await boxes.nth(i).check(); await sleep(300); };
  write(p + "-done", "unsaved-work.txt"); await sleep(3000); await clean(); await say("cleanup with changes opened"); await battery("cleanup loses work", "cleanup-confirm");
  await tabTo("cleanup-confirm"); let b = trees(); await page.keyboard.press("Space"); await sleep(6000); console.log(B, "cleanup Space: worktrees", b, "->", trees()); await say("result view"); await close();
  await merged("clb", true); await sleep(3000); await clean(); b = trees(); await page.getByTestId("cleanup-confirm").click(); await sleep(6000); console.log(B, "cleanup click: worktrees", b, "->", trees()); await say("result view"); await page.keyboard.press("Enter"); await sleep(500); await say("Enter in result");
  await merged("clc", false); await sleep(3000); await clean(); await tabTo("cleanup-confirm"); await say("clean cleanup"); b = trees(); await page.keyboard.press("Enter"); await sleep(6000); console.log(B, "clean cleanup Enter: worktrees", b, "->", trees()); await close();
}
if (P === "c") {
  console.log(B, "## disabled checkboxes");
  const poke = async (label, box, fieldFocus) => {
    const row = box.locator("xpath=ancestor::label[1]");
    for (const [what, target] of [["box", box], ["label", row]]) for (const how of ["click", "double", "drag"]) {
      await tabTo(fieldFocus); const before = await snap(), f0 = await who(), was = await box.isChecked(); sent.length = 0;
      const bb = await target.boundingBox(); const x = what === "box" ? bb.x + bb.width / 2 : bb.x + Math.min(bb.width - 4, 60), y = bb.y + bb.height / 2;
      await page.mouse.move(x, y);
      if (how === "click") await page.mouse.click(x, y); else if (how === "double") await page.mouse.click(x, y, { clickCount: 2 }); else { await page.mouse.down(); await page.mouse.move(x + 90, y - 12, { steps: 5 }); await page.mouse.up(); }
      await sleep(350);
      const d = delta(before, await snap());
      console.log("  ", label, what, how, "| focus", f0.slice(0, 20), "->", (await who()).slice(0, 30), "| checked", was, "->", await box.isChecked(), "|", d || "same");
      await page.evaluate(() => document.getSelection().removeAllRanges());
      if (!(await dlg.count())) return;
    }
  };
  git(p, "worktree", "add", "-q", p + "-um", "unmerged"); await sleep(2500); await removalOf("um"); await say("removal of a worktree with an unmerged branch");
  console.log("   branch box disabled", await page.getByTestId("removal-branch").isDisabled()); await poke("removal-branch", page.getByTestId("removal-branch"), "removal-confirm"); await close();
  git(p, "worktree", "add", "-q", p + "-lk", "-b", "locked"); git(p, "worktree", "lock", p + "-lk"); await sleep(2500);
  await tab("ui1"); await command("Clean up worktrees"); await sleep(3000);
  const off = dlg.locator("li input[type=checkbox]:disabled"); console.log("   disabled tree boxes", await off.count()); if (await off.count()) await poke("cleanup tree", off.first(), "cleanup-cancel");
  const on = dlg.locator("li input[type=checkbox]:enabled"); for (let i = 0; i < await on.count(); i++) if (await on.nth(i).isChecked()) await on.nth(i).uncheck();
  console.log("   branches box disabled", await page.getByTestId("cleanup-branches").isDisabled()); await poke("cleanup-branches", page.getByTestId("cleanup-branches"), "cleanup-cancel");
  console.log(B, "## lost focus in cleanup: the focused branches box is disabled by a click on a tree box");
  for (const key of ["Tab", "Shift+Tab", "Enter", "Escape"]) { if (!(await dlg.count())) { await command("Clean up worktrees"); await sleep(3000); } const boxes = dlg.locator("li input[type=checkbox]:enabled"); await boxes.first().check(); await sleep(200); await tabTo("cleanup-branches"); const had = await who(); await boxes.first().click(); await sleep(400); const mid = await who(); const b = trees(); await page.keyboard.press(key); await sleep(400); console.log("  ", key, "| from", had.slice(0, 24), "| after click", mid.slice(0, 30), "| after key open", await dlg.count(), "focus", (await who()).slice(0, 30), "| worktrees", b, "->", trees()); }
}
if (P === "d") {
  console.log(B, "## stash prompt");
  const stashes = () => git(p, "stash", "list").trim().split("\n").filter(Boolean).length;
  const value = async () => (await page.getByTestId("prompt-name").count()) ? JSON.stringify(await page.getByTestId("prompt-name").inputValue()) : "-";
  const out = async (label, n) => console.log("  ", label, "| open", await dlg.count(), "| value", await value(), "| focus", (await who()).slice(0, 30), "| Enter on", (await dlg.count()) ? await hint() : "-", "| new stashes", stashes() - n);
  const start_ = async (name) => { await close(); dirty(); await sleep(1500); await open("stash"); if (name) await page.keyboard.type(name); await tabTo("stash-draft-button"); return stashes(); };
  let n = await start_("typed name"); await page.keyboard.press("Enter"); await sleep(250); await page.keyboard.press("Enter"); await sleep(2500); await out("typed, Draft, Enter twice", n);
  n = await start_("typed name"); await held("Enter", 40); await sleep(2500); await out("typed, Draft, Enter held", n);
  n = await start_("typed name"); await page.keyboard.press("Enter"); await sleep(250); await tabTo("stash-draft-keep"); await page.keyboard.press("Enter"); await sleep(250); await page.keyboard.press("Enter"); await sleep(1500); await out("Keep mine, Enter twice", n);
  n = await start_("typed name"); await page.keyboard.press("Enter"); await sleep(250); await tabTo("stash-draft-keep"); await held("Enter", 40); await sleep(1500); await out("Keep mine, Enter held", n);
  n = await start_(""); await page.keyboard.press("Enter"); await sleep(250); await page.keyboard.press("Enter"); await sleep(200); await out("empty, Draft, Enter twice, while drafting", n); await sleep(3000); await out("   after the draft", n);
  n = await start_(""); await held("Enter", 40); await sleep(2500); await out("empty, Draft, Enter held past the draft (QA-082)", n);
  n = await start_("typed name"); await page.keyboard.press("Enter"); await sleep(250); await tabTo("stash-draft-replace-confirm"); await page.keyboard.press("Enter"); await sleep(250); await page.keyboard.press("Enter"); await sleep(150); await out("Replace, Enter twice, while drafting", n); await sleep(3000); await out("   after the draft", n);
  await close(); dirty(); await sleep(1500);
  console.log(B, "## lost focus in the stash prompt");
  for (const key of ["Tab", "Shift+Tab", "Escape"]) { n = await start_("typed name"); await page.keyboard.press("Enter"); await sleep(300); await page.keyboard.press(key); await sleep(300); await out("typed, Draft, then " + key, n); }
}
if (P === "e") {
  console.log(B, "## lost focus in the update panel");
  for (const id of ["update-check", "update-install"]) for (const keys of [["Enter"], ["Tab"], ["Shift+Tab"], ["Escape"]]) {
    await close(); updates.state.phase = "idle"; updates.delay = 0; await page.reload(); await sleep(2200); await open("update"); await tabTo(id); updates.delay = 4000; if (id === "update-install") updates.state.phase = "downloading"; updates.calls.length = 0;
    await page.keyboard.press("Enter"); await sleep(700); const mid = (await who()).slice(0, 20), mh = await hint();
    for (const k of keys) await page.keyboard.press(k); await sleep(400);
    console.log("  ", id, "then", keys[0], "| lost:", mid, "Enter on", mh, "| after: open", await dlg.count(), "focus", (await who()).slice(0, 30), "| Enter on", (await dlg.count()) ? await hint() : "-", "| sent", updates.calls.filter((c) => !c.startsWith("GET")).join(", "));
    await sleep(3800);
  }
  console.log(B, "## result views");
  for (const kind of ["removalres", "cleanupres", "createres"]) { await open(kind); await say(kind + " at open"); await page.mouse.click(...await heading()); await sleep(300); await say("after a click on the title"); await page.keyboard.press("Enter"); await sleep(600); console.log("      Enter: open", await dlg.count()); }
  console.log(B, "## removal Try again by Enter");
  await open("removalres"); await tabTo("removal-retry"); await say("Tab to Try again"); sent.length = 0; await page.keyboard.press("Enter"); await sleep(250); await page.keyboard.press("Enter"); await sleep(2500); await say("Enter twice"); console.log("      sent", sent.join(", "));
}
console.log("done", P);
await end();
