// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge.
import { app, repo, write, git, status, root } from "./harness-engines.mjs";
import { rmSync } from "node:fs";
const B = process.env.B; const a = await app(B); const page = a.page;
const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const sleep = (ms) => page.waitForTimeout(ms);
const wip = page.getByTestId("graph").locator("app-graph-row.wip"), dlg = page.locator("dialog[open]");
const cancel = page.getByTestId("confirmation-cancel"), confirm = page.getByTestId("confirmation-confirm");
const p = repo("ui1");
const dirty = () => { write(p, "a.txt", "two\n"); write(p, "x.tmp"); write(p, "y.tmp"); write(p, "z.tmp"); };
dirty(); await a.open(p); await sleep(1500);
const focus = () => page.evaluate(() => { const e = document.activeElement; return (e?.getAttribute("data-testid") ?? e?.tagName).replace("confirmation-", ""); });
const sel = () => page.evaluate(() => document.getSelection().toString());
const short = (s) => JSON.stringify(s.length > 44 ? s.slice(0, 20) + ".." + s.slice(-20) : s) + `(${s.length})`;
const hints = () => dlg.locator("footer button").evaluateAll((bs) => bs.map((b) => `${b.textContent.trim()}=[${[...b.querySelectorAll("app-dialog-keys:not([hidden]) app-keys")].map((k) => k.getAttribute("aria-label")).join(",")}]`).join(" "));
const copy = async () => { await page.evaluate(() => { window.__copy = null; addEventListener("copy", (e) => { window.__copy = document.getSelection().toString(); e.preventDefault(); }, { once: true, capture: true }); }); await page.keyboard.press("Control+c"); await sleep(100); return page.evaluate(() => window.__copy); };
const open = async (name) => { for (let i = 0; i < 20; i++) { await sleep(300); if (await wip.count()) break; } await wip.click({ button: "right" }); await sleep(500); await page.getByRole("menuitem", { name, exact: !name.includes("untracked") }).click(); await sleep(600); };
const rect = (l, end) => l.evaluate((e) => { const g = document.createRange(); g.selectNodeContents(e); const r = [...g.getClientRects()].filter((x) => x.width > 1); const x = r[0], y = r[r.length - 1]; return { x: x.x + 1, y: x.y + x.height / 2, x2: y.x + y.width - 1, y2: y.y + y.height / 2 }; });
const drag = async (from, to, hold = 0) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 8 }); const during = await sel(); await sleep(hold); await page.mouse.up(); await sleep(200); return during; };
const blank = async () => { const d = await dlg.boundingBox(); await page.mouse.click(d.x + 4, d.y + d.height - 4); await sleep(150); };
await open("Discard all"); const vp = page.viewportSize() ?? await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
for (const [label, block] of [["app", []], ["no handlers", ["mousedown", "mouseup"]]]) {
  for (const where of ["backdrop", "outside window", "back inside"]) {
    if (!(await dlg.count())) await open("Discard all");
    await page.evaluate((types) => { window.__no ??= (e) => e.stopPropagation(); for (const t of ["mousedown", "mouseup"]) removeEventListener(t, window.__no, true); for (const t of types) addEventListener(t, window.__no, true); }, block);
    await blank(); const para = await rect(dlg.locator(".body p").first()); const d = await dlg.boundingBox();
    await page.mouse.move(para.x + 40, para.y); await page.mouse.down(); await page.mouse.move(d.x - 40, para.y + 30, { steps: 5 });
    if (where === "outside window") await page.mouse.move(-20, para.y, { steps: 3 });
    if (where === "back inside") await page.mouse.move(para.x + 140, para.y, { steps: 5 });
    await page.mouse.up(); await sleep(300);
    console.log(B, label, "drag", where, "open", await dlg.count(), "selected", (await sel()).length, "focus", await focus(), "status", status(p).join("|"));
    if (await dlg.count()) { await blank(); console.log("    next click: selected", (await sel()).length, "focus", await focus()); }
  }
  if (await dlg.count()) { await page.keyboard.press("Escape"); await sleep(300); }
}
await page.evaluate(() => { for (const t of ["mousedown", "mouseup"]) removeEventListener(t, window.__no, true); });
// short press probe at the edges
for (const kind of ["Discard all", "Ignore the untracked"]) {
  await open(kind);
  await page.evaluate(() => { window.__hits = []; window.__rec = (e) => { window.__hits.push(e.target.closest?.("dialog button")?.textContent.trim() ?? e.target.tagName); e.stopPropagation(); e.preventDefault(); }; addEventListener("click", window.__rec, true); });
  const buttons = dlg.locator("footer button"); let total = 0; const bad = [];
  for (const selected of [false, true]) for (let t = 0; t < 2; t++) for (let f = 0; f < 2; f++) {
    await blank(); await buttons.nth(f).focus(); await sleep(80);
    const name = (await buttons.nth(t).textContent()).trim(); const b = await buttons.nth(t).boundingBox();
    for (const [x, y] of [[1, .5], [5, .5], [12, .5], [18, .5], [b.width / 2, .5], [b.width - 1, .5], [b.width - 12, .5], [b.width / 2, .05], [b.width / 2, .95]].map(([dx, fy]) => [b.x + dx, b.y + b.height * fy])) {
      await buttons.nth(f).focus(); await sleep(40);
      if (selected) await page.evaluate(() => document.getSelection().selectAllChildren(document.querySelector("dialog[open] h2")));
      if ((await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("button")?.textContent.trim(), [x, y])) !== name) continue;
      await page.evaluate(() => (window.__hits = [])); await page.mouse.move(x, y); await page.mouse.down(); await sleep(60); await page.mouse.up(); await sleep(30);
      const h = await page.evaluate(() => window.__hits); total++; if (h.length !== 1 || h[0] !== name) bad.push([name, f, selected, Math.round(x - b.x), h.join()]);
    }
  }
  await page.evaluate(() => removeEventListener("click", window.__rec, true));
  console.log(B, "edges", kind, total, "bad", bad.length, JSON.stringify(bad.slice(0, 4)));
  await page.keyboard.press("Escape"); await sleep(300);
}
// prompt with a field
await page.keyboard.press("ControlOrMeta+p"); await sleep(300); await page.keyboard.type("Stash changes with a message"); await sleep(300); await page.keyboard.press("Enter"); await sleep(900);
const field = page.getByTestId("prompt-name"); await field.fill("topic"); await field.press("Home"); await field.press("ArrowRight"); await sleep(100);
const h2 = await rect(dlg.getByRole("heading"));
const caret = () => field.evaluate((e) => `${e.selectionStart}-${e.selectionEnd}`);
for (const [name, f, t] of [["ltr", [h2.x, h2.y], [h2.x2, h2.y]], ["rtl", [h2.x2, h2.y], [h2.x, h2.y]]]) {
  await drag(f, t); const s = await sel(); console.log(B, "prompt", name, short(s), "copy", (await copy()) === s && s.length > 0, "focus", await focus(), await hints());
  await page.mouse.click(h2.x + 12, h2.y); await sleep(300); console.log("    click on selection: selected", short(await sel()), "focus", await focus(), "caret", await caret(), await hints());
  await sleep(600);
}
for (const count of [2, 3]) { await page.mouse.click(h2.x + 12, h2.y, { clickCount: count }); await sleep(300); const s = await sel(); console.log("  prompt x" + count, short(s), "copy", (await copy()) === s && s.length > 0, "focus", await focus()); await sleep(600); await blank(); console.log("    blank: selected", (await sel()).length, "focus", await focus()); }
await page.keyboard.press("Tab"); console.log("  Tab", await focus(), await hints()); await drag([h2.x, h2.y], [h2.x2, h2.y]); let s = await sel(); console.log("  button held: selected", short(s), "copy", (await copy()) === s, "focus", await focus(), await hints());
await page.mouse.click(h2.x + 12, h2.y); await sleep(300); console.log("    click: selected", (await sel()).length, "focus", await focus());
await field.focus(); await page.keyboard.press("Enter"); await sleep(1500); console.log("  Enter: open", await dlg.count(), "stash", git(p, "stash", "list").trim().slice(0, 40));
console.log("errors", errors.slice(0, 5));
await a.stop(); rmSync(root, { recursive: true, force: true });
