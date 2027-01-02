// D=<dialog names> for probe-press-pixels and probe-ring-by-control; see probe-common-qa-007.mjs.
import { start } from "./probe-common-qa-007.mjs";
const { B, page, sleep, dlg, diff, shot, who, state, dialogs, close, end } = await start();
for (const name of process.env.D.split(",")) {
  await close(); await dialogs[name]();
  if (!(await dlg.count())) { console.log(B, name, "DID NOT OPEN"); continue; }
  if (name === "worktree") { await page.getByTestId("create-name").fill("topic"); await sleep(1200); }
  console.log(B, "##", name, await who());
  const [x, y] = await page.evaluate(() => { const d = document.querySelector("dialog[open]"), b = d.getBoundingClientRect(); return [b.x + 5, b.bottom - 5]; });
  let k = 0, n = 0; const rows = [];
  for (let i = 0; i < 24; i++) {
    const info = await page.evaluate((k) => { const e = document.activeElement; if (e.nodeName === "DIALOG" || e.dataset.qa) return null; e.dataset.qa = k; const s = getComputedStyle(e); return { tag: e.tagName + (e.type ? "[" + e.type + "]" : ""), id: e.dataset.testid ?? (e.getAttribute("aria-label") ?? e.textContent.trim()).slice(0, 20), ring: e.matches(":focus-visible"), look: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} off ${s.outlineOffset} bg ${s.backgroundColor}` }; }, k);
    if (info) {
      k++; await page.mouse.move(x, y); await sleep(220); const before = await shot(); await page.mouse.down(); await sleep(120); const during = await shot();
      const look = await page.evaluate((k) => { const e = document.querySelector(`[data-qa="${k}"]`); if (!e) return "gone"; const s = getComputedStyle(e); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} off ${s.outlineOffset} bg ${s.backgroundColor}`; }, k - 1);
      await page.mouse.up(); await sleep(300); const after = await shot(); n++; const a = await diff(before, during), b = await diff(before, after);
      if (a || b) rows.push({ c: info.tag + " " + info.id, ring: info.ring, during: a, after: b, before: info.look, held: look });
    } else if (i > 0) { const again = await page.evaluate(() => document.activeElement.nodeName !== "DIALOG"); if (again) break; }
    await page.keyboard.press("Tab"); await sleep(150);
  }
  console.log("  controls", n, "with a visible change", rows.length); for (const r of rows.slice(0, 10)) console.log("   ", JSON.stringify(r));
}
await end();
