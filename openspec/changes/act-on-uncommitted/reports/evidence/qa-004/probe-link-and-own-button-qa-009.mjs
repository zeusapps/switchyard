// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. The harness starts fake claude and codex, never a real client.
// A link; buttons that act and stay; disabled buttons; Enter after a mouse action.
import { start } from "./probe-common-qa-009.mjs";
const { B, page, dlg, open, close, end, who, snap, delta, sleep, updates, git, p } = await start();
const hint = async () => (await snap()).filter((l) => l.includes("ENTER")).map((l) => l.split(" @")[0].replace("button ", "")).join(",") || "none";
const rings = async () => (await snap()).filter((l) => l.startsWith("ring")).join(",") || "no ring";
const tabTo = async (id) => { for (let i = 0; i < 12; i++) { if ((await who()).startsWith(id)) return true; await page.keyboard.press("Tab"); await sleep(100); } return false; };
const at = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const say = async (label) => console.log("  ", label, "| focus", await who(), "| Enter on", await hint(), "|", await rings());
console.log(B, "## update: link");
await open("update"); await tabTo("update-install"); await say("Tab to Install");
await page.mouse.move(...await at(page.getByTestId("update-notes"))); await page.mouse.down(); await sleep(150); await say("down on link"); await page.mouse.move(5, 5); await page.mouse.up(); await sleep(300); await say("released elsewhere");
updates.calls.length = 0; await page.keyboard.press("Enter"); await sleep(600); console.log("    Enter then sends", updates.calls.filter((c) => !c.startsWith("GET")));
console.log(B, "## update: a button that stays and is disabled by its own action");
for (const [how, prep] of [["mouse click, focus on Check by Tab", async () => { await tabTo("update-check"); }], ["mouse click, focus on the checkbox", async () => { await tabTo("update-automatic"); }], ["mouse click, focus as opened", async () => {}]]) {
  await close(); await sleep(2500); updates.state.checking = false; await open("update"); await prep(); await say(how + ": before");
  updates.delay = 2500; updates.calls.length = 0; await page.mouse.click(...await at(page.getByTestId("update-check"))); await sleep(300); await say("while checking (disabled " + (await page.getByTestId("update-check").isDisabled()) + ")");
  await page.keyboard.press("Enter"); await sleep(600); console.log("    Enter then sends", updates.calls.filter((c) => !c.startsWith("GET")), "open", await dlg.count());
  await sleep(2500); if (await dlg.count()) await say("after the check");
  updates.delay = 0;
}
console.log(B, "## stash: Draft by mouse");
for (const [how, tabs] of [["focus in the name", 0], ["focus on Draft", 1], ["focus on Cancel", 2]]) {
  await open("stash"); for (let i = 0; i < tabs; i++) { await page.keyboard.press("Tab"); await sleep(100); } await say(how);
  await page.mouse.click(...await at(page.getByTestId("stash-draft-button"))); await sleep(400); await say("drafting");
  await page.keyboard.type("xx"); await sleep(3500); await say("drafted; typed xx while drafting; value " + JSON.stringify(await page.getByTestId("prompt-name").inputValue()));
}
console.log(B, "## stash: Draft with typed text: Keep mine / Replace by mouse");
for (const pick of ["stash-draft-keep", "stash-draft-replace-confirm"]) {
  await open("stash"); await page.keyboard.type("mine"); await page.mouse.click(...await at(page.getByTestId("stash-draft-button"))); await sleep(500);
  if (!(await page.getByTestId(pick).count())) { console.log("   no question"); continue; }
  await say("question shown"); await page.mouse.click(...await at(page.getByTestId(pick))); await sleep(400); await say("after " + pick); await sleep(3500); await say("end, value " + JSON.stringify(await page.getByTestId("prompt-name").inputValue()));
}
console.log(B, "## group chip after Tab to Cancel");
await open("branch"); await tabTo("prompt-cancel"); await say("Tab to Cancel"); await page.mouse.click(...await at(page.getByTestId("prompt-group").first())); await sleep(300); await say("chip clicked");
console.log(B, "## theme switch");
await open("themes"); await say("opened"); await page.keyboard.press("Tab"); await sleep(100); await say("Tab"); await page.mouse.click(...await at(dlg.locator(".modes button").nth(1))); await sleep(300); await say("clicked Dark");
console.log(B, "## tooltip of the disabled Draft button");
await open("stash"); const b = await page.getByTestId("stash-draft-button").boundingBox(); console.log("   enabled here:", await page.getByTestId("stash-draft-button").isEnabled());
await page.getByTestId("stash-draft-button").evaluate((e) => (e.disabled = true)); console.log("   disabled: element under pointer", await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e.tagName + "." + e.className + " title=" + e.closest("[title]")?.title; }, [b.x + 10, b.y + 10]), "cursor", await page.getByTestId("stash-draft-button").evaluate((e) => getComputedStyle(e).cursor));
await end();
