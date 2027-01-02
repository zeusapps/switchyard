// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. The harness starts fake claude and codex, never a real client.
import { start } from "./probe-common-qa-009.mjs";
const { B, page, dlg, open, close, end, who, snap, sleep, updates } = await start();
const out = process.env.QA_WORKTREE + "/openspec/changes/act-on-uncommitted/screenshots/qa-009-ignore-";
const at = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const hint = async () => (await snap()).filter((l) => l.includes("ENTER")).map((l) => l.split(" @")[0].replace("button ", "")).join(",") || "none";
if (B === "edge") {
  await open("ignore"); await sleep(500); await page.screenshot({ path: out + "before.png", mask: [page.getByText(/^Git \d/)] });
  await page.mouse.move(...await at(page.getByTestId("confirmation-cancel"))); await page.mouse.down(); await sleep(300); await page.screenshot({ path: out + "hold-cancel.png", mask: [page.getByText(/^Git \d/)] }); await page.mouse.move(100, 100); await page.mouse.move(...await at(dlg.locator(".body p").first())); await page.mouse.up(); await sleep(300);
  await close(); await open("ignore"); await page.mouse.move(...await at(dlg.locator(".body p").first())); await page.mouse.down(); await sleep(300); await page.screenshot({ path: out + "hold-text.png", mask: [page.getByText(/^Git \d/)] }); const b = await dlg.boundingBox(); await page.mouse.move(b.x + 4, b.y + b.height - 4, { steps: 3 }); await page.mouse.up(); await sleep(300); await page.screenshot({ path: out + "after.png", mask: [page.getByText(/^Git \d/)] });
  console.log("pictures: Enter on", await hint());
}
if (B === "edge") { await end(); process.exit(0); }
console.log(B, "## update: a click that removes its own button");
for (const [how, tabs] of [["focus on Check for updates (Tab)", "update-check"], ["focus on Install (Tab)", "update-install"]]) {
  await close(); updates.state.phase = "idle"; await sleep(1500); await open("update"); for (let i = 0; i < 12 && !(await who()).startsWith(tabs); i++) { await page.keyboard.press("Tab"); await sleep(100); }
  console.log("  ", how, "| before: Enter on", await hint());
  updates.calls.length = 0; updates.state.phase = "downloading"; updates.state.percent = 30; await page.mouse.click(...await at(page.getByTestId("update-install"))); await sleep(900);
  console.log("    after the click: focus", await who(), "Enter on", await hint()); await page.keyboard.press("Enter"); await sleep(600); console.log("    Enter sends", updates.calls.filter((c) => !c.startsWith("GET")));
}
await end();
