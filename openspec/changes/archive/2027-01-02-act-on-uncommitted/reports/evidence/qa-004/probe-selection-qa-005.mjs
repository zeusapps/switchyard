// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge.
import { app, repo, write, git, status, root } from "./harness-engines.mjs";
import { rmSync } from "node:fs";
const B = process.env.B; const a = await app(B); const page = a.page;
const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
const sleep = (ms) => page.waitForTimeout(ms);
const graph = page.getByTestId("graph"), wip = graph.locator("app-graph-row.wip"), dlg = page.locator("dialog[open]");
const cancel = page.getByTestId("confirmation-cancel"), confirm = page.getByTestId("confirmation-confirm");
const p = repo("ui1"); write(p, "a.txt", "two\n"); write(p, "x.tmp"); write(p, "y.tmp");
git(p, "branch", "feat/one"); git(p, "branch", "feat/two"); git(p, "branch", "fix/three"); git(p, "branch", "fix/four");
await a.open(p); await sleep(1500);
const focus = () => page.evaluate(() => { const e = document.activeElement; return e?.getAttribute("data-testid") ?? (e?.tagName + " " + (e?.textContent ?? "").trim().slice(0, 12)); });
const ring = () => page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle}/${document.activeElement.matches(":focus-visible")}`; });
const hints = () => dlg.locator("button").evaluateAll((bs) => bs.map((b) => `${b.textContent.trim()}=[${[...b.querySelectorAll("app-dialog-keys:not([hidden]) app-keys")].map((k) => k.getAttribute("aria-label")).join(",")}]`).join(" "));
const open = async (name) => { await wip.click({ button: "right" }); await sleep(500); await page.getByRole("menuitem", { name, exact: !name.includes("untracked") }).click(); await sleep(600); };
const command = async (t) => { await page.keyboard.press("ControlOrMeta+p"); await sleep(300); await page.keyboard.type(t); await sleep(300); await page.keyboard.press("Enter"); await sleep(700); };
const record = () => page.evaluate(() => { window.__hits = []; window.__rec = (e) => { window.__hits.push(e.target.closest?.("dialog button")?.textContent.trim() ?? e.target.tagName); e.stopPropagation(); e.preventDefault(); }; window.addEventListener("click", window.__rec, true); });
const unrecord = () => page.evaluate(() => window.removeEventListener("click", window.__rec, true));
async function edges(label, sel, froms) {
  const buttons = dlg.locator(sel); const n = await buttons.count(); let total = 0, outside = 0, outsideBad = 0; const bad = [];
  await record();
  for (let t = 0; t < n; t++) for (const from of froms(buttons, n)) {
    const name = (await buttons.nth(t).textContent()).trim();
    await from.focus(); await sleep(60); const b = await buttons.nth(t).boundingBox();
    const pts = [];
    for (const f of [0.2, 0.5, 0.8]) for (const dx of [0.6, 1.5, 3, 5, 7, 9, 12, 15, 18, 22]) pts.push([b.x + dx, b.y + b.height * f], [b.x + b.width - dx, b.y + b.height * f]);
    for (let k = 1; k < 8; k++) pts.push([b.x + (b.width * k) / 8, b.y + 1], [b.x + (b.width * k) / 8, b.y + b.height - 1]);
    for (const [i, [x, y]] of pts.entries()) {
      await from.focus(); await sleep(30);
      const on = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("button")?.textContent.trim(), [x, y]);
      if (on !== name) continue;
      await page.evaluate(() => (window.__hits = [])); await page.mouse.move(x, y); await page.mouse.down(); await sleep(50); await page.mouse.up();
      const hits = await page.evaluate(() => window.__hits); total++;
      if (hits.length !== 1 || hits[0] !== name) bad.push([name, Math.round(x - b.x), Math.round(y - b.y), hits.join()]);
      if (i % 12 === 0) { // release outside
        await from.focus(); await sleep(30); await page.evaluate(() => (window.__hits = [])); await page.mouse.move(x, y); await page.mouse.down(); await sleep(50); await page.mouse.move(x, b.y - 40, { steps: 3 }); await page.mouse.up();
        outside++; const h = await page.evaluate(() => window.__hits); if (h.some((v) => !["DIALOG", "FOOTER", "SECTION", "FORM", "DIV"].includes(v))) outsideBad++;
      }
    }
  }
  await unrecord();
  console.log(B, "edges", label, "presses", total, "bad", bad.length, JSON.stringify(bad.slice(0, 5)), "| released outside", outside, "clicked a button", outsideBad, "| open", await dlg.count());
}
const others = (bs, n) => Array.from({ length: n }, (_, i) => bs.nth(i));
const drag = async (x1, y1, x2, y2) => { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 6 }); };
const selected = () => page.evaluate(() => JSON.stringify(document.getSelection().toString().slice(0, 50)));
for (const [label, block] of [["app handlers", []], ["no mouseup handler", ["mouseup"]], ["neither handler", ["mousedown", "mouseup"]]]) {
  await open("Discard all");
  await page.evaluate((types) => { window.__no ??= (e) => e.stopPropagation(); for (const t of ["mousedown", "mouseup"]) window.removeEventListener(t, window.__no, true); for (const t of types) window.addEventListener(t, window.__no, true); }, block);
  const l = dlg.locator(".body p").first(); const r = await l.evaluate((e) => { const g = document.createRange(); g.selectNodeContents(e); const x = g.getClientRects()[0]; return { x: x.x, y: x.y, w: x.width, h: x.height }; });
  await drag(r.x + 1, r.y + r.h / 2, r.x + r.w - 1, r.y + r.h / 2); await page.mouse.up(); await sleep(200);
  console.log(B, label, "selection after release", await selected(), "focus", await focus());
  await page.keyboard.press("Escape"); await sleep(300);
}
await a.stop(); rmSync(root, { recursive: true, force: true });
