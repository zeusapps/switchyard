// Run with QA_WORKTREE=<top of the worktree>, B=webkit or B=edge, and T=dark for the dark theme.
// Every control of each dialog: rings and pixels before, during and after a press on the text, with the ring from Tab and after a mouse press.
import { start } from "./probe-common-qa-008.mjs";
const { B, page, sleep, dlg, diff, shot, dialogs, close, end } = await start();
const T = process.env.T ?? "light";
const rings = () => page.evaluate(() => [...document.querySelectorAll("dialog[open] *")].flatMap((e) => { const s = getComputedStyle(e); return s.outlineStyle === "none" ? [] : [`${e.dataset.testid ?? e.tagName} ${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor} ${s.outlineOffset}`]; }).join(" | "));
for (const name of process.env.D.split(",")) {
  await close(); await dialogs[name]();
  if (!(await dlg.count())) { console.log(B, T, name, "DID NOT OPEN"); continue; }
  await sleep(2000);
  if (name === "worktree") { await page.getByTestId("create-name").fill("topic"); await sleep(1200); }
  const spot = () => page.evaluate(() => { const b = document.querySelector("dialog[open]").getBoundingClientRect(); const h = document.querySelector("dialog[open] h2, dialog[open] h1"); if (h) { const r = document.createRange(); r.selectNodeContents(h); const t = r.getBoundingClientRect(); return [t.x + 10, t.y + t.height / 2]; } return [b.x + 5, b.bottom - 5]; });
  let n = 0, mouse = 0; const bad = [], kinds = new Set(), noise = [];
  const check = async (how, info) => {
    const [x, y] = await spot(); await page.mouse.move(x, y); await sleep(250);
    const r0 = await rings(), before = await shot(); await page.mouse.down(); await sleep(120); const r1 = await rings(), during = await shot(); await page.mouse.up(); await sleep(350); const r2 = await rings(), after = await shot();
    const d = await diff(before, during), a = await diff(before, after);
    if (r0 !== r1 || r0 !== r2) bad.push({ how, info, r0, r1, r2 });
    else if (d || a) noise.push(`${how} ${info} d=${d} a=${a}`);
  };
  for (let i = 0; i < 30; i++) {
    const info = await page.evaluate((k) => { const e = document.activeElement; if (e.nodeName === "DIALOG") return ""; if (e.dataset.qa) return null; e.dataset.qa = k; return (e.tagName + (e.type ? "[" + e.type + "]" : "") + " " + (e.dataset.testid ?? "")).trim(); }, n);
    if (info === null) break;
    if (info) { kinds.add(info.split(" ")[0]); n++; await check("tab", info); }
    await page.keyboard.press("Tab"); await sleep(150);
  }
  for (let k = 0; k < n; k++) {
    const el = dlg.locator(`[data-qa="${k}"]`); if (!(await el.count())) continue;
    const tag = await el.evaluate((e) => e.tagName + (e.type ? "[" + e.type + "]" : ""));
    if (!/^(INPUT|SELECT|TEXTAREA)/.test(tag) || !(await el.isEnabled())) continue;
    await el.click(); await sleep(250); if (tag.startsWith("SELECT")) { await page.keyboard.press("Escape"); await sleep(200); }
    if (!(await dlg.count())) break; mouse++; await check("mouse", tag);
  }
  console.log(B, T, name, "controls", n, "mouse-focused", mouse, "ring changes", bad.length, [...kinds].join(","));
  for (const b of bad.slice(0, 4)) console.log("   ", JSON.stringify(b));
  if (noise.length) console.log("    pixel-only", noise.length, noise.slice(0, 5).join(" ; "));
}
await end();
