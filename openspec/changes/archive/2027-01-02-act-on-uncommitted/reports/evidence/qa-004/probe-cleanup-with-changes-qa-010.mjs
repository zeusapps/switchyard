// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. P=b: cleanup of a worktree with changes.
// The targeted rechecks of qa-010.
import { start } from "./probe-common-qa-010.mjs";
const { B, page, dlg, open, close, end, who, snap, delta, sleep, updates, git, p, dirty, write } = await start();
const hint = async () => (await snap()).filter((l) => l.includes("ENTER")).map((l) => l.split(" @")[0].replace("button ", "")).join(",") || "none";
const say = async (label) => console.log("  ", label, "| open", await dlg.count(), "| focus", await who(), "| Enter on", (await dlg.count()) ? await hint() : "-");
const at = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const left = () => page.evaluate(() => `pressing=${!!document.querySelector("[data-pressing]")} untabbed=${[...document.querySelectorAll("dialog[open] *")].filter((e) => /body|items|list/.test(e.className) && e.scrollHeight > e.clientHeight + 4 && !e.hasAttribute("tabindex")).length} dead=${[...document.querySelectorAll("dialog[open] :is(input,select,textarea)")].filter((e) => getComputedStyle(e).pointerEvents === "none").length} scrollers=${document.querySelectorAll("dialog[open] [tabindex='0']").length}`);
const tabTo = async (id) => { for (let i = 0; i < 14; i++) { if ((await who()).startsWith(id)) return true; await page.keyboard.press("Tab"); await sleep(90); } return false; };
const part = process.env.P;
if (part === "a") {
console.log(B, "## QA-072 disabled confirmation");
for (const how of ["click", "double", "drag", "right", "middle"]) { await open("branch"); await page.keyboard.type("a b"); const [x, y] = await at(page.getByTestId("prompt-confirm")); await page.mouse.move(x, y); if (how === "click") await page.mouse.click(x, y); if (how === "double") await page.mouse.click(x, y, { clickCount: 2 }); if (how === "right" || how === "middle") await page.mouse.click(x, y, { button: how }); if (how === "drag") { await page.mouse.down(); await page.mouse.move(x - 150, y - 20, { steps: 5 }); await page.mouse.up(); } await sleep(350); await page.keyboard.type("Z"); await sleep(100); await say(how + ": value " + JSON.stringify(await page.getByTestId("prompt-name").inputValue()) + " selected " + JSON.stringify((await page.evaluate(() => document.getSelection().toString())).slice(0, 20))); }
console.log(B, "## QA-076 drag over a field");
for (const [name, tabs] of [["tag", 0], ["stash", 1]]) { await open(name); for (let i = 0; i < tabs; i++) { await page.keyboard.press("Tab"); await sleep(90); } const q = await dlg.locator("p").first().boundingBox(), d = await dlg.boundingBox(), before = await snap(), f0 = await who(); await page.mouse.move(q.x + Math.min(q.width / 2, 60), q.y + q.height / 2); await page.mouse.down(); await page.mouse.move(d.x + 4, d.y + d.height - 4, { steps: 3 }); await sleep(100); const mid = delta(before, await snap()); await page.mouse.up(); await sleep(350); console.log("  ", name, f0, "->", await who(), "| during", mid || "same", "| after", delta(before, await snap()) || "same", "|", await left()); }
console.log(B, "## QA-078 link");
await open("update"); await tabTo("update-install"); await say("Tab to Install");
for (const button of ["left", "right", "middle"]) { await page.mouse.move(...await at(page.getByTestId("update-notes"))); await page.mouse.down({ button }); await sleep(150); await say(button + " down on link"); await page.mouse.move(5, 5); await page.mouse.up({ button }); await sleep(300); await say(button + " released elsewhere"); }
console.log(B, "## QA-080 drags past the edge and into the dialog");
await open("branch"); await page.keyboard.type("typed-by-hand"); const f = await page.getByTestId("prompt-name").boundingBox(), d = await dlg.boundingBox();
for (const [label, from, to] of [["out left", [f.x + 60, f.y + 10], [d.x - 80, f.y + 10]], ["out top", [f.x + 60, f.y + 10], [f.x + 60, d.y - 60]], ["text out", [d.x + 40, d.y + 25], [d.x - 80, d.y + 25]], ["backdrop in", [d.x - 60, d.y + 40], [d.x + 60, d.y + 60]], ["backdrop onto field", [d.x - 60, f.y + 10], [f.x + 60, f.y + 10]], ["out of window", [f.x + 60, f.y + 10], [-30, -30]]]) { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 6 }); await page.mouse.up(); await sleep(400); await say(label + " value " + JSON.stringify((await dlg.count()) ? await page.getByTestId("prompt-name").inputValue() : null) + " " + ((await dlg.count()) ? await left() : "")); if (!(await dlg.count())) await open("branch"); await page.mouse.click(d.x + 5, d.y + d.height - 5); await sleep(150); }
await page.mouse.click(d.x - 60, d.y + 40); await sleep(400); await say("plain click beside");
await open("branch"); await page.mouse.click(d.x - 60, d.y + 40, { clickCount: 2 }); await sleep(400); await say("double click beside");
console.log(B, "## fields keep their own mouse");
await open("tag"); const name = page.getByTestId("prompt-name"), msg = page.getByTestId("prompt-message");
await name.click(); await page.keyboard.type("alpha beta"); const n = await name.boundingBox(); await page.mouse.dblclick(n.x + 20, n.y + n.height / 2); await sleep(200); console.log("   double click in name selects", JSON.stringify(await name.evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd))));
await page.mouse.move(n.x + 4, n.y + n.height / 2); await page.mouse.down(); await page.mouse.move(n.x + n.width - 10, n.y + n.height / 2, { steps: 6 }); await page.mouse.up(); await sleep(200); console.log("   drag in name selects", JSON.stringify(await name.evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd))));
await page.mouse.click(...await at(msg)); await sleep(200); await say("click message " + await left());
await page.mouse.move(n.x + 20, n.y + 10); await page.mouse.down(); await page.mouse.move(...await at(msg), { steps: 6 }); await page.mouse.up(); await sleep(300); await say("drag name to message"); await page.mouse.click(n.x + 20, n.y + 10); await sleep(200); await say("click name again");
console.log(B, "## nothing left behind, release outside the window");
for (const kind of ["tag", "removal", "shortcuts"]) { await open(kind); const h = await dlg.getByRole("heading").first().boundingBox(); await page.mouse.move(h.x + 5, h.y + 5); await page.mouse.down(); await page.mouse.move(-30, -30, { steps: 4 }); await page.mouse.up(); await sleep(400); console.log("  ", kind, await left(), "| focus", await who()); const fields = dlg.locator("input[type=text], textarea, input[type=checkbox]").first(); if (await fields.count()) { await fields.click(); await sleep(200); console.log("      then click a field:", await who()); } }
}
if (part === "b") {
console.log(B, "## removal and cleanup of a worktree with changes: Tab to the button, mouse held on the text, Enter");
write(p + "-done", "unsaved-work.txt"); await sleep(3000);
for (const [kind, id] of [["cleanup", "cleanup-confirm"]]) {
  await open(kind);
  if (kind === "cleanup") { await sleep(2000); const boxes = dlg.locator("input[type=checkbox]:enabled"); console.log("   boxes", await boxes.count(), await dlg.locator("li").allInnerTexts().then((t) => t.join(" | ").replace(/\n/g, " ").slice(0, 300))); for (let i = 0; i < await boxes.count(); i++) if (!(await boxes.nth(i).isChecked())) await boxes.nth(i).check(); await sleep(300); }
  const trees = () => git(p, "worktree", "list").trim().split("\n").length; const before = trees(); await tabTo(id); await say(kind + " Tab to button " + JSON.stringify((await page.getByTestId(id).textContent()).trim()));
  const h = await dlg.getByRole("heading").first().boundingBox(); await page.mouse.move(h.x + 5, h.y + 5); await page.mouse.down(); await sleep(200); await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); await sleep(2500); console.log("      held: open", await dlg.count(), "worktrees", before, "->", trees()); await page.mouse.up(); await sleep(300); await say("released");
  await page.keyboard.press("Enter"); await sleep(2500); console.log("      Enter after release: open", await dlg.count(), "worktrees", trees());
  // and with text selected
  if (await dlg.count()) { await tabTo(id); await page.mouse.move(h.x + 2, h.y + h.height / 2); await page.mouse.down(); await page.mouse.move(h.x + h.width - 2, h.y + h.height / 2, { steps: 5 }); await page.mouse.up(); await sleep(300); await page.keyboard.press("Enter"); await sleep(2000); console.log("      after selecting text, Enter: open", await dlg.count(), "worktrees", trees()); }
}
}
await end();
