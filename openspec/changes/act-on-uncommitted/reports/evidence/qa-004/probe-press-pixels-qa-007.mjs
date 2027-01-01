// D=<dialog names> for probe-press-pixels and probe-ring-by-control; see probe-common-qa-007.mjs.
import { start } from "./probe-common-qa-007.mjs";
const { B, page, sleep, dlg, diff, shot, who, state, dialogs, close, end } = await start();
for (const name of process.env.D.split(",")) {
  await close(); await dialogs[name](); 
  if (!(await dlg.count())) { console.log(B, name, "DID NOT OPEN"); continue; }
  console.log(B, "##", name, await who(), "|", await state());
  // the blank corner and the heading, both off every control
  const spots = await page.evaluate(() => { const d = document.querySelector("dialog[open]"), b = d.getBoundingClientRect(); const h = d.querySelector("h2"); const r = document.createRange(); r.selectNodeContents(h); const t = r.getBoundingClientRect(); return [["blank", b.x + 5, b.bottom - 5], ["title", t.x + 12, t.y + t.height / 2]]; });
  for (const btn of (await dlg.locator("footer button:enabled, .modes button").all()).slice(0, 3)) {
    const b = await btn.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(spots[0][1], spots[0][2]); await page.mouse.up(); await sleep(300);
    const focus = await who(); const [, x, y] = spots[0]; const before = await shot(), s0 = await state(); await page.mouse.down(); await sleep(150); const d1 = await shot(), s1 = await state(); await page.mouse.up(); await sleep(300); const after = await shot(), s2 = await state();
    console.log("  no-ring", focus, "during", await diff(before, d1), "after", await diff(before, after), "hint", s0, "/", s1, "/", s2, "focus after", await who());
  }
  const seen = new Set(); const bad = []; let n = 0;
  for (let i = 0; i < 16; i++) {
    const focus = await who();
    if (!focus.startsWith("DIALOG")) {
      if (seen.has(focus)) break; seen.add(focus);
      for (const [spot, x, y] of spots) {
        await page.mouse.move(x, y); await sleep(250);
        const before = await shot(), s0 = await state();
        await page.mouse.down(); await sleep(70); const d1 = await shot(), s1 = await state(), f1 = await who(); await sleep(spot === "blank" ? 900 : 100); const d2 = await shot();
        await page.mouse.up(); await sleep(300); const after = await shot(), s2 = await state(), f2 = await who(); n++;
        const r = [await diff(before, d1), await diff(before, d2), await diff(before, after)];
        if (r.some(Boolean) || s0 !== s1.replace(" +held", "") || s0 !== s2 || f2 !== focus) bad.push({ focus, spot, during: r[0], later: r[1], after: r[2], s: s0 === s1.replace(" +held", "") && s0 === s2 ? undefined : [s0, s1, s2], f: f2 === focus ? undefined : [f1, f2] });
      }
    }
    await page.keyboard.press("Tab"); await sleep(150);
  }
  console.log("  controls", seen.size, "presses", n, "changed", bad.length, [...seen].join(" ; ").slice(0, 300));
  for (const b of bad.slice(0, 14)) console.log("   ", JSON.stringify(b));
}
await end();
