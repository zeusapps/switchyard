// D=<dialog names> for probe-press-pixels and probe-ring-by-control; see probe-common-qa-007.mjs.
import { start, git, status, write } from "./probe-common-qa-007.mjs";
const { B, page, p, dirty, sleep, dlg, diff, shot, who, state, command, dialogs, close, end } = await start();
const spots = () => page.evaluate(() => { const d = document.querySelector("dialog[open]"), b = d.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(d.querySelector("h2")); const t = r.getBoundingClientRect(); return { blank: [b.x + 5, b.bottom - 5], title: [t.x + 12, t.y + t.height / 2], out: [b.x - 60, b.y + 40], tx: t.x, ty: t.y + t.height / 2, tr: t.right }; });
const line = async (label) => console.log("  ", label, "| open", await dlg.count(), "|", await who(), "|", await state());
for (const name of ["discard", "stash"]) {
  await close(); await dialogs[name](); console.log(B, "##", name); await line("start");
  let s = await spots();
  await page.mouse.move(...s.blank); await page.mouse.down(); await page.mouse.move(-30, -30, { steps: 4 }); await page.mouse.up(); await sleep(350); await line("release outside the page");
  s = await spots(); await page.mouse.move(...s.title); await page.mouse.down({ button: "right" }); await sleep(100); await line("right down"); await page.mouse.up({ button: "right" }); await sleep(350); await line("right up");
  await page.mouse.move(...s.blank); await page.mouse.down(); await page.keyboard.press("Tab"); await sleep(150); await line("Tab while down"); await page.mouse.up(); await sleep(350); await line("release after Tab");
  await page.mouse.down(); await page.keyboard.press("Enter"); await sleep(200); await line("Enter while down"); await page.mouse.up(); await sleep(350); await line("release");
  // release on the backdrop
  await page.mouse.move(...s.title); await page.mouse.down(); await page.mouse.move(...s.out, { steps: 4 }); await page.mouse.up(); await sleep(500); await line("release on backdrop");
  await close(); await dialogs[name](); s = await spots(); await page.mouse.move(...s.blank); await page.mouse.down(); await page.keyboard.press("Escape"); await sleep(500); await line("Escape while down"); await page.mouse.up(); await sleep(300); await line("release after close");
  await dialogs[name](); await line("next dialog");
  // a press with no release heard: the events of the release are stopped before they reach the app
  s = await spots(); await page.evaluate(() => { window.__no = (e) => e.stopImmediatePropagation(); addEventListener("mouseup", window.__no, true); });
  await page.mouse.move(...s.blank); await page.mouse.down(); await sleep(50); await page.mouse.up(); await sleep(300); await line("(simulated lost release)");
  await page.keyboard.press("Tab"); await sleep(200); await line("then Tab");
  console.log("   rings", await page.evaluate(() => [...document.querySelectorAll("dialog[open] *")].filter((e) => getComputedStyle(e).outlineStyle === "solid").map((e) => (e.textContent.trim() || e.tagName).slice(0, 14))));
  await page.evaluate(() => removeEventListener("mouseup", window.__no, true));
}
// the dialog changes during a press: the named field's branch is taken while the button is down
await close(); await command("New worktree"); await page.getByTestId("create-name").fill("topic"); await sleep(1500);
let s = await spots(); await page.getByTestId("create-cancel").focus(); await page.keyboard.press("Tab"); await sleep(100); await line("worktree, on the control after Cancel");
await page.mouse.move(...s.blank); await page.mouse.down(); await sleep(100); await line("down"); git(p, "branch", "topic"); await sleep(6000); await line("branch made during the press"); await page.mouse.up(); await sleep(400); await line("release");
await close();
// copy after a drag, and Enter after the release
await dialogs.discard(); s = await spots(); await page.mouse.move(s.tx + 1, s.ty); await page.mouse.down(); await page.mouse.move(s.tr - 1, s.ty, { steps: 6 }); await sleep(300); const during = await page.evaluate(() => document.getSelection().toString()); await page.mouse.up(); await sleep(350);
await page.evaluate(() => { window.__copy = null; addEventListener("copy", (e) => { window.__copy = document.getSelection().toString(); e.preventDefault(); }, { once: true, capture: true }); }); await page.keyboard.press("Control+c"); await sleep(150);
console.log("  drag selection", JSON.stringify(during), "copy", await page.evaluate(() => window.__copy)); await line("after the drag");
await page.keyboard.press("Enter"); await sleep(700); await line("Enter (on Cancel)"); console.log("   status", status(p).join("|"));
// drag of selected text (dragend)
await dialogs.discard(); s = await spots(); await page.mouse.move(s.tx + 1, s.ty); await page.mouse.down(); await page.mouse.move(s.tr - 1, s.ty, { steps: 6 }); await page.mouse.up(); await sleep(300);
await page.evaluate(() => { window.__drag = []; for (const t of ["dragstart", "dragend"]) addEventListener(t, () => window.__drag.push(t), true); });
await page.mouse.move(s.tx + 30, s.ty); await page.mouse.down(); await page.mouse.move(s.tx + 120, s.ty + 60, { steps: 10 }); await sleep(200); await line("dragging the selection"); await page.mouse.up(); await sleep(500); await line("dropped"); console.log("   drag events", await page.evaluate(() => window.__drag));
await close();
// command panel by mouse
await dialogs.panel(); s = await spots().catch(() => null); const f = dlg.getByRole("combobox"); const h = await dlg.getByRole("heading").boundingBox(); await page.mouse.click(h.x + 5, h.y + 5); await sleep(300); await line("panel title click"); await f.fill("Keyboard shortcuts"); await sleep(300); await dlg.getByRole("option").first().click(); await sleep(600); await line("entry click");
await close();
// ring elsewhere in the app: Tab, then a mouse press
const ring = () => page.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e); return `${(e.getAttribute("aria-label") ?? e.textContent.trim()).slice(0, 20)} ${c.outlineStyle} ${c.outlineWidth} off ${c.outlineOffset} held=${!!document.querySelector("[data-held]")}`; });
await page.mouse.click(700, 5); for (let i = 0; i < 4; i++) { await page.keyboard.press("Tab"); console.log("   app Tab", await ring()); }
const btn = page.getByRole("button", { name: "Stage all", exact: true }); await dialogs.panel(); await close(); await page.getByTestId("graph").locator("app-graph-row.wip").click(); await sleep(600);
if (await btn.count()) { const b = await btn.boundingBox(); await page.mouse.move(b.x + 5, b.y + 5); await page.mouse.down(); await sleep(100); console.log("   app mouse down", await ring()); await page.mouse.move(700, 5); await page.mouse.up(); await sleep(200); console.log("   app mouse up", await ring()); }
await end();
