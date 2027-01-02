// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. The harness starts fake claude and codex, never a real client.
// QA-072; Enter after selected text; fields, checkboxes, radios, selects by mouse; scrolling parts; drag out of a field; Enter once.
import { start } from "./probe-common-qa-009.mjs";
const { B, page, dlg, open, close, end, who, snap, delta, sleep, git, p, s, q } = await start();
const hint = async () => (await snap()).filter((l) => l.includes("ENTER")).map((l) => l.split(" @")[0].replace("button ", "")).join(",") || "none";
const say = async (label) => console.log("  ", label, "| open", await dlg.count(), "| focus", await who(), "| Enter on", (await dlg.count()) ? await hint() : "-");
const at = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const selectTitle = async () => { const r = await page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector("dialog[open] h2")); const b = g.getBoundingClientRect(); return [b.x + 2, b.y + b.height / 2, b.right - 2]; }); await page.mouse.move(r[0], r[1]); await page.mouse.down(); await page.mouse.move(r[2], r[1], { steps: 5 }); await page.mouse.up(); await sleep(300); };
const { writeFileSync } = await import("node:fs");
writeFileSync(p + "/a.txt", "four\n"); await sleep(2500); await open("drafts"); const ta = page.getByTestId("draft-instructions-all"); await ta.click(); await page.keyboard.type("line1"); await selectTitle(); await say("draft instructions, title selected"); await page.keyboard.press("Enter"); await sleep(400); await page.keyboard.type("line2"); await say("Enter + typing: value " + JSON.stringify(await ta.inputValue()));
for (const [what, l] of [["radio label", dlg.locator("input[type=radio]").nth(2).locator("xpath=..")], ["radio", dlg.locator("input[type=radio]").nth(1)]]) { await ta.click(); await page.mouse.click(...await at(l)); await sleep(300); console.log("   ", what, "checked", await dlg.locator("input[type=radio]").evaluateAll((r) => r.findIndex((e) => e.checked))); await say("after " + what); }
await open("branch"); const box = dlg.locator("[data-testid=prompt-check]"); const was = await box.isChecked(); await page.mouse.click(...await at(box)); await sleep(200); await say("checkbox " + was + " -> " + await box.isChecked()); await page.mouse.click(...await at(box.locator("xpath=../span"))); await sleep(200); await say("checkbox label -> " + await box.isChecked());
console.log(B, "## scrolling parts");
for (const [name, extra] of [["removal", ""], ["cleanup", ""], ["shortcuts", ""], ["panel", ""]]) {
  if (!(await open(name))) continue;
  const sc = await page.evaluate(() => { const d = document.querySelector("dialog[open]"); return [...d.querySelectorAll("*")].filter((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e, i) => { e.dataset.sc = i; return e.getAttribute("tabindex") + ":" + e.tagName + "." + e.className.slice(0, 20); }); });
  if (!sc.length) { console.log("  ", name, "no scrolling part"); continue; }
  const l = dlg.locator('[data-sc="0"]'); const before = await who(); const [x, y] = await at(l); await page.mouse.move(x, y); await page.mouse.down(); await sleep(80); await page.mouse.up(); await sleep(200);
  const clicked = await who(); const t0 = await l.evaluate((e) => e.scrollTop); await page.mouse.wheel(0, 120); await sleep(300); const t1 = await l.evaluate((e) => e.scrollTop); await page.keyboard.press("PageDown"); await sleep(400); const t2 = await l.evaluate((e) => e.scrollTop);
  let reached = false; for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); await sleep(60); if (await page.evaluate(() => document.activeElement.dataset.sc === "0")) { reached = true; break; } }
  console.log("  ", name, sc[0], "| focus", before, "-> after click", clicked, "| scroll", t0, "wheel", t1, "PageDown", t2, "| Tab reaches it", reached, "| tabindex now", await l.getAttribute("tabindex"));
}
console.log(B, "## focus moves from a field");
await open("worktree"); await page.getByTestId("create-name").fill(""); await page.getByTestId("create-name").click(); for (const c of "abcdefgh") { await page.keyboard.type(c); await sleep(250); } await say("typed slowly: value " + await page.getByTestId("create-name").inputValue());
console.log(B, "## a double click on buttons that act");
await open("three"); const [x, y] = await at(page.getByTestId("confirmation-cancel")); await page.mouse.click(x, y, { clickCount: 2 }); await sleep(500); await say("double click Cancel");
await open("closetab"); await page.mouse.click(...await at(page.getByTestId("confirm-close")), { clickCount: 1 }); await sleep(1200); await say("click Close tab: tabs " + await page.getByTestId("tab").count());
await end();
