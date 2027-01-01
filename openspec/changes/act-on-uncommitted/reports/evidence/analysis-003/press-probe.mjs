// Probe of analysis-003: where the focus goes when a button or the text of a modal dialog is pressed, and whether a press on Cancel
// still clicks it when the Enter hint leaves the other button. A plain page with the rules of overlays.ts, dialog-keys.ts and
// button-plain; not the app itself.
import { createRequire } from "node:module";
const { webkit, chromium } = createRequire(process.argv[2] + "/ui/package.json")("@playwright/test");
const html = `<!doctype html><style>
  body { font: 13px "Segoe UI", sans-serif } dialog { width: 388px; padding: 16px; border: 1px solid }
  footer { margin-top: 20px; display: flex; justify-content: flex-end; gap: 8px }
  button { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 4px; height: 24px; padding: 0 8px; border: 1px solid; font-size: 12px; line-height: 1; white-space: nowrap }
  .keys { --lead: 2px; display: inline-flex; gap: calc(4px + var(--lead)); margin-inline-start: var(--lead); font-size: 10px }
  .keys[hidden] { display: none } kbd { border: 1px solid; box-sizing: border-box; min-width: 12px; padding: 0 2px; text-align: center; font: inherit } kbd[hidden] { display: none }
</style><dialog><h2>Close the tab?</h2><p>The repository itself will not change.</p><footer>
<button id="cancel">Cancel<span class="keys"><kbd>Esc</kbd><kbd class="enter">&#8629;</kbd></span></button>
<button id="confirm">Close tab<span class="keys"><kbd class="enter">&#8629;</kbd></span></button></footer></dialog><script>
  const dialog = document.querySelector("dialog"); let held = null; window.clicks = [];
  const look = () => { for (const b of document.querySelectorAll("button")) { const on = document.activeElement === b; b.querySelector(".enter").hidden = !on; if (b.id === "confirm") b.querySelector(".keys").hidden = !on; } };
  document.addEventListener("focusin", look); document.addEventListener("focusout", () => { look(); queueMicrotask(look); });
  dialog.addEventListener("mousedown", (event) => { const b = event.target.closest("button"); if (window.fixed && b) { event.preventDefault(); b.focus(); } const a = document.activeElement; if (a !== dialog && dialog.contains(a)) held = a; });
  dialog.addEventListener("mouseup", () => setTimeout(() => { if (document.activeElement === dialog) held?.focus(); }));
  for (const b of document.querySelectorAll("button")) b.addEventListener("click", () => window.clicks.push(b.id));
  dialog.showModal();
  window.start = () => { document.getElementById("confirm").focus(); look(); window.clicks = []; held = null; };
</script>`;
const active = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.tagName.toLowerCase());
for (const [name, launch] of [["webkit", () => webkit.launch()], ["edge", () => chromium.launch({ channel: "msedge" })]]) {
  const browser = await launch();
  const page = await browser.newPage();
  await page.setContent(html);
  await page.evaluate(() => window.start());
  const box = async (id) => { const b = await page.locator("#" + id).boundingBox(); return { x: +b.x.toFixed(1), width: +b.width.toFixed(1), y: b.y, height: b.height }; };
  for (const fixed of [false, true]) {
  await page.evaluate((on) => { window.fixed = on; window.start(); }, fixed);
  const before = await box("cancel");
  const missed = [], hit = [];
  let during, moved;
  for (let at = 1; at < before.width; at += 3) {
    await page.evaluate(() => window.start());
    await page.mouse.move(before.x + at, before.y + before.height / 2);
    await page.mouse.down();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    during = await active(page); moved = await box("cancel");
    await page.mouse.up();
    await page.evaluate(() => new Promise((done) => setTimeout(done, 20)));
    ((await page.evaluate(() => window.clicks.join())) === "cancel" ? hit : missed).push(at);
  }
  console.log(`${name}${fixed ? ", with the proposed fix" : ""}: pressed Cancel: focus on ${during} during the press, left edge ${before.x} -> ${moved.x}, width ${before.width} -> ${moved.width}; clicked at ${hit.length} places, missed at ${missed.length} (px from the left: ${missed.join(" ") || "none"})`);
  }
  await page.evaluate(() => { window.fixed = false; });
  await page.evaluate(() => window.start());
  const text = await page.locator("p").boundingBox();
  await page.mouse.move(text.x + 5, text.y + 5); await page.mouse.down();
  const pressed = await active(page); await page.mouse.up();
  await page.evaluate(() => new Promise((done) => setTimeout(done, 20)));
  console.log(`${name}: pressed the text: focus on ${pressed} during the press, on ${await active(page)} after it`);
  await browser.close();
}
