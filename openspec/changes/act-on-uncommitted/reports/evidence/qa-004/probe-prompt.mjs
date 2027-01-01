import { app, repo, write, git, status, root } from "./harness.mjs";
import { join } from "node:path";
import { rmSync } from "node:fs";
const OUT = process.env.SHOTS;
const a = await app(); const page = a.page;
await a.context.grantPermissions(["clipboard-read", "clipboard-write"]);
const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
const sleep = (ms) => page.waitForTimeout(ms);
const graph = page.getByTestId("graph"), wip = graph.locator("app-graph-row.wip"), dlg = page.locator("dialog[open]"), q = page.getByTestId("confirmation");
const cancel = page.getByTestId("confirmation-cancel"), confirm = page.getByTestId("confirmation-confirm");
const p = repo("ui1"); write(p, "a.txt", "two\n"); write(p, "x.tmp"); write(p, "y.tmp");
await a.open(p); await sleep(1500);
const focus = () => page.evaluate(() => { const e = document.activeElement; return e?.getAttribute("data-testid") ?? e?.tagName; });
const hints = () => dlg.locator("button").evaluateAll((bs) => bs.map((b) => `${b.textContent.trim()}=[${[...b.querySelectorAll("app-dialog-keys:not([hidden]) app-keys")].map((k) => k.getAttribute("aria-label")).join(",")}]`).join(" "));
const open = async (name) => { await wip.click({ button: "right" }); await sleep(500); await page.getByRole("menuitem", { name, exact: !name.includes("untracked") }).click(); await sleep(600); };
const press = async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); await sleep(60); };
const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 5 }); await page.mouse.up(); await sleep(150); };
const name = page.getByTestId("prompt-name");
const command = async (t) => { await page.keyboard.press("ControlOrMeta+p"); await sleep(300); await page.keyboard.type(t); await sleep(300); await page.keyboard.press("Enter"); await sleep(700); };
const active = () => page.evaluate(() => { const e = document.activeElement; return `${e.getAttribute("data-testid") ?? e.tagName} ${e.selectionStart ?? ""}-${e.selectionEnd ?? ""}`; });
for (const prompt of ["Create branch", "Stash changes with a message"]) {
  await command(prompt); const field = dlg.locator("input:not([type=checkbox]),textarea").first();
  console.log("##", prompt, await active(), await hints());
  await field.fill("topicname"); await field.evaluate((e) => e.setSelectionRange(2, 5));
  const head = dlg.getByRole("heading"); const h = await head.boundingBox();
  await press(h.x + 2, h.y + 2); console.log("  click title:", await active(), await field.inputValue(), await hints());
  const d = await dlg.boundingBox(); await press(d.x + 4, d.y + d.height - 4); console.log("  click empty:", await active());
  await drag([h.x + 1, h.y + h.height / 2], [h.x + h.width - 1, h.y + h.height / 2]);
  await page.keyboard.press("ControlOrMeta+c"); await sleep(200);
  console.log("  selected:", JSON.stringify(await page.evaluate(() => document.getSelection().toString())), "clip:", JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())), "focus", await active(), "value", await field.inputValue(), "ring", await dlg.evaluate((e) => getComputedStyle(e).outlineStyle));
  await press(d.x + 4, d.y + d.height - 4); console.log("  click after selection:", await active(), await field.inputValue(), await hints());
  // select inside the field, release outside it
  const f = await field.boundingBox(); await drag([f.x + 5, f.y + f.height / 2], [d.x + d.width - 6, f.y + f.height / 2]); console.log("  drag in field to dialog edge:", await active(), "open", await dlg.count());
  // disabled confirm
  await field.fill(""); await sleep(200); const dis = dlg.locator("button[disabled]");
  if (await dis.count()) { const b = await dis.first().boundingBox(); await press(b.x + b.width / 2, b.y + b.height / 2); console.log("  press disabled button:", await active(), "open", await dlg.count()); }
  await page.keyboard.press("Escape"); await sleep(300);
}
// middle and right press on the text
await open("Discard all");
for (const button of ["right", "middle"]) { await dlg.locator(".body p").first().click({ button }); await sleep(200); console.log(button, "press on text: focus", await focus()); }
await page.keyboard.press("Escape"); await sleep(300);
// the old behaviour of drags, with the new handlers kept away
await page.evaluate(() => { window.__no = (e) => e.stopPropagation(); for (const t of ["mousedown", "mouseup"]) window.addEventListener(t, window.__no, true); });
await open("Discard all").catch(() => {});
await page.evaluate(() => { for (const t of ["mousedown", "mouseup"]) window.removeEventListener(t, window.__no, true); });
const dropOld = () => page.evaluate(() => { const d = document.querySelector("dialog[open]"); for (const t of ["mousedown", "mouseup"]) d.parentElement.addEventListener(t, (e) => e.stopPropagation(), true); });
if (await dlg.count()) { await dropOld(); const inside = await mid(dlg.locator(".body p").first()); await press(...inside); console.log("without handlers, click text: focus", await focus()); await drag(inside, [20, 500]); console.log("without handlers, press inside release outside: open", await dlg.count()); }
await page.reload(); await sleep(2000);
// a list of files that scrolls
for (let i = 0; i < 12; i++) write(p, `long/${String(i).padStart(2, "0")}-${"segment-".repeat(18)}.tmp`);
await sleep(2500);
await open("Discard all");
const list = page.getByTestId("confirmation-items");
console.log("long list scrolls", await list.evaluate((e) => [e.scrollHeight, e.clientHeight, e.tabIndex]));
await page.keyboard.press("Tab"); console.log("  focus", await focus());
const lb = await list.boundingBox(); await press(lb.x + 30, lb.y + 30); console.log("  click in list: focus", await focus(), await hints());
await list.hover(); await page.mouse.wheel(0, 100); await sleep(200); await press(lb.x + lb.width - 5, lb.y + 60); console.log("  click on scroll bar: focus", await focus(), await hints());
await page.keyboard.press("Escape"); await sleep(300);
console.log("errors", errors);
await a.stop(); rmSync(root, { recursive: true, force: true });
