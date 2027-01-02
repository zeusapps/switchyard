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
for (const kind of ["Discard all", "Ignore the untracked"]) {
  await open(kind);
  console.log(B, "##", kind, "focus", await focus(), await hints());
  const title = await rect(dlg.getByRole("heading")), para = await rect(dlg.locator(".body p").first()), last = await rect(page.getByTestId("confirmation-items").locator("li").last()), first = await rect(page.getByTestId("confirmation-items").locator("li").first());
  const cases = [["title ltr", [title.x, title.y], [title.x2, title.y]], ["title rtl", [title.x2, title.y], [title.x, title.y]], ["title to list end", [title.x, title.y], [last.x2, last.y]], ["list end to title", [last.x2, last.y], [title.x, title.y]], ["over list lines", [first.x, first.y], [last.x2, last.y]], ["list lines back", [last.x2, last.y], [first.x, first.y]], ["paragraph lines", [para.x, para.y], [para.x2, para.y2]]];
  for (const [name, f, t] of cases) {
    await blank(); const during = await drag(f, t, name.includes("back") ? 400 : 0); const after = await sel(); const c = await copy();
    console.log(" ", name, short(after), "same as while pressed", during === after, "copy", c === after && after.length > 0, "focus", await focus(), (await hints()).includes("[Esc,Enter]") || (await hints()).includes("[Enter]"));
  }
  for (const count of [2, 3]) for (const [name, r] of [["title", title], ["paragraph", para], ["list", first]]) {
    await blank(); await page.mouse.click(r.x + 12, r.y, { clickCount: count }); await sleep(300); const s = await sel();
    console.log("  x" + count, name, short(s), "copy", (await copy()) === s && s.length > 0, "focus", await focus());
    await sleep(600);
  }
  // plain clicks end the selection
  for (const [name, where, hold] of [["on selection", [para.x + 20, para.y], 0], ["on selection, held", [para.x + 20, para.y], 600], ["elsewhere text", [title.x + 10, title.y], 0], ["blank", null, 0], ["list item of selection", [first.x + 3, first.y], 0]]) {
    await blank(); await sleep(600);
    if (name.startsWith("list item")) await drag([first.x, first.y], [last.x2, last.y]); else await drag([para.x, para.y], [para.x2, para.y2]);
    const had = (await sel()).length; await sleep(600);
    if (!where) await blank(); else { await page.mouse.move(...where); await page.mouse.down(); await sleep(hold); await page.mouse.up(); await sleep(250); }
    console.log("  click", name, "had", had, "now", short(await sel()), "focus", await focus());
  }
  await blank(); await drag([para.x, para.y], [para.x2, para.y2]); await page.mouse.click(para.x + 30, para.y, { button: "right" }); await sleep(250); console.log("  right press on selection: kept", (await sel()).length, "focus", await focus());
  await page.keyboard.down("Shift"); await page.mouse.click(title.x + 30, title.y); await page.keyboard.up("Shift"); await sleep(250); console.log("  shift click", short(await sel()), "focus", await focus());
  const before = (await sel()).length; await cancel.hover(); console.log("  selection before Tab", before);
  await blank(); await page.keyboard.press("Tab"); const t1 = await focus(); if (t1 !== "confirm") await page.keyboard.press("Tab");
  await drag([title.x, title.y], [last.x2, last.y]); console.log("  Tab to confirm, drag: selected", (await sel()).length, "focus", await focus(), await hints());
  await page.keyboard.press("Enter"); await sleep(1500); console.log("  Enter: open", await dlg.count(), "status", status(p).join("|"));
  git(p, "checkout", "-q", "--", "."); git(p, "clean", "-qfd"); try { rmSync(p + "/.gitignore"); } catch {} dirty(); await sleep(2500);
}
console.log("errors", errors.slice(0, 5));
await a.stop(); rmSync(root, { recursive: true, force: true });
