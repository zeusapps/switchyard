// Run with QA_WORKTREE=<top of the worktree>, B=webkit or B=edge, and T=dark for the dark theme.
// A press and a drag in a second control; a prompt after a selection; the held control gone or disabled.
import { start } from "./probe-common-qa-008.mjs";
const { B, page, sleep, dlg, dialogs, close, state, command, end } = await start();
const rings = () => page.evaluate(() => [...document.querySelectorAll("dialog[open] *")].flatMap((e) => { const s = getComputedStyle(e); return s.outlineStyle === "none" ? [] : [`${e.dataset.testid ?? e.tagName + (e.type ? "[" + e.type + "]" : "")} ${s.outlineOffset}`]; }));
const who = () => page.evaluate(() => { const e = document.activeElement; return (e.dataset.testid ?? e.tagName) + (e.matches(":focus-visible") ? " (ring)" : ""); });
const press = async (label, locator) => {
  const b = await locator.boundingBox(); const x = b.x + Math.min(b.width / 2, 40), y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await sleep(100); const down = await rings(), h1 = await state();
  await page.mouse.move(x + 60, y + 4, { steps: 5 }); await sleep(80); const drag = await rings(); await page.mouse.up(); await sleep(300);
  console.log("  ", label, "down", JSON.stringify(down), "drag", JSON.stringify(drag), "up", JSON.stringify(await rings()), "focus", await who(), "| held left", await page.locator("[data-held]").count(), await dlg.count() ? "" : "CLOSED", "|", h1);
};
const first = async (id) => { await dlg.getByTestId(id).focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab"); await sleep(150); };
console.log(B, "## worktree"); await dialogs.worktree(); await page.getByTestId("create-name").fill("topic"); await sleep(2000);
await first("create-name"); await press("name -> folder field", dlg.getByTestId("create-folder"));
await first("create-name"); const cb = dlg.locator("input[type=checkbox]:enabled"); if (await cb.count()) await press("name -> checkbox", cb.first());
await first("create-name"); const sel = dlg.locator("select:enabled, input[type=radio]:enabled, [role=option]"); console.log("   choices in the window", await sel.count());
await close();
console.log(B, "## drafts"); await dialogs.drafts(); await sleep(2000);
await first("draft-instructions-all"); await press("textarea -> textarea", dlg.getByTestId("draft-instructions-repository"));
await first("draft-instructions-all"); await press("textarea -> radio", dlg.locator("input[type=radio]").nth(1));
await first("draft-instructions-all"); await press("textarea -> radio label", dlg.locator("input[type=radio]").nth(0).locator("xpath=.."));
await close();
console.log(B, "## shortcuts"); await dialogs.shortcuts(); await first("shortcuts-filter").catch(() => {}); await dlg.locator("input").first().focus(); await press("filter -> checkbox", dlg.locator("input[type=checkbox]")); await close();
console.log(B, "## themes"); await dialogs.themes(); await sleep(800); await press("filter -> list of choices", dlg.getByRole("option").nth(3)); await close();
for (const name of ["stash", "branch"]) {
  console.log(B, "## prompt", name); await dialogs[name](); const f = dlg.getByTestId("prompt-name"); await f.fill("topic"); await f.press("Home"); await f.press("ArrowRight"); await f.press("ArrowRight"); await sleep(200);
  const h = await dlg.getByRole("heading").boundingBox(); const y = h.y + h.height / 2;
  for (const [how, x2] of [["click on heading", 12], ["click elsewhere", null]]) {
    await page.mouse.move(h.x + 1, y); await page.mouse.down(); await page.mouse.move(h.x + h.width - 2, y, { steps: 5 }); await page.mouse.up(); await sleep(300);
    const s = await page.evaluate(() => document.getSelection().toString()); const during = await rings();
    const d = await dlg.boundingBox(); if (x2) await page.mouse.click(h.x + x2, y); else await page.mouse.click(d.x + 5, d.y + d.height - 5); await sleep(350);
    console.log("   selected", JSON.stringify(s), "rings", JSON.stringify(during), "->", how, "focus", await who(), "caret", await f.evaluate((e) => e.selectionStart + "-" + e.selectionEnd), "rings", JSON.stringify(await rings()), await state());
    await sleep(600);
  }
  await close();
}
// the held control is disabled or gone during the press
for (const how of ["disabled", "gone", "hidden"]) for (const byTab of [true, false]) {
  await close(); await dialogs.discard(); const btn = dlg.getByTestId("confirmation-confirm"), other = dlg.getByTestId("confirmation-cancel");
  if (byTab) { await page.keyboard.press("Tab"); await sleep(150); }
  else { const b = await btn.boundingBox(); await page.mouse.move(b.x + 20, b.y + 8); await page.mouse.down(); await page.mouse.move(b.x + 20, b.y - 60); await page.mouse.up(); await sleep(300); }
  const before = await who(), r0 = await rings();
  const t = await dlg.getByRole("heading").boundingBox(); await page.mouse.move(t.x + 10, t.y + 8); await page.mouse.down(); await sleep(100);
  await btn.evaluate((e, how) => { window.__p = [e.parentNode, e.nextSibling, e]; if (how === "gone") e.remove(); else if (how === "disabled") e.disabled = true; else e.style.display = "none"; }, how); await sleep(100);
  const r1 = await rings(); await page.mouse.up(); await sleep(350);
  console.log(B, how, "byTab", byTab, "held", before, JSON.stringify(r0), "| down+" + how, JSON.stringify(r1), "| up focus", await who(), JSON.stringify(await rings()), await state());
}
await end();
