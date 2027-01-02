// Probe of analysis-004: how many controls of a dialog show a ring while the mouse is down, with the rule of styles.scss and with the
// proposed one. A plain page with the code of holdFocus and returnFocus (e263052 and the newest part); not the app itself.
import { createRequire } from "node:module";
const { webkit, chromium } = createRequire(process.argv[2] + "/ui/package.json")("@playwright/test");
const html = `<!doctype html><style id="rule"></style><style>
  :focus-visible { outline: 2px solid blue; outline-offset: 1px } dialog:focus { outline: none } dialog { width: 420px } .scroll { height: 40px; overflow: auto }
</style><dialog><h2 id="text">Instructions for drafts</h2><textarea id="one">first field</textarea><textarea id="two">second field with text</textarea>
<select id="select"><option>a<option>b</select><div class="scroll" tabindex="0" id="scroll"><p>line</p><p>line</p><p>line</p></div><button id="cancel">Cancel</button></dialog><script>
  const dialog = document.querySelector("dialog"); let last = null, held = null; window.ups = 0;
  dialog.addEventListener("mousedown", (event) => {
    const active = document.activeElement; const control = active !== dialog && dialog.contains(active) ? active : null;
    if (control) last = control;
    const button = event.button === 0 ? event.target.closest("button:enabled") : null;
    if (!button) { if (!control) return; held = control; control.toggleAttribute("data-held", control.matches(":focus-visible")); return; }
    event.preventDefault(); button.focus({ preventScroll: true, focusVisible: false });
  });
  const back = () => setTimeout(() => {
    const focusVisible = held || !window.fixed ? !!held?.hasAttribute("data-held") : undefined; held?.removeAttribute("data-held"); held = null;
    if (document.activeElement !== dialog) return;
    const s = document.getSelection(); const { anchorNode, anchorOffset, focusNode, focusOffset, isCollapsed } = s;
    if (last.matches("textarea") && !isCollapsed) return;
    last.focus({ preventScroll: true, focusVisible }); if (!isCollapsed) s.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
  });
  document.addEventListener("mouseup", () => { window.ups++; back(); }); document.addEventListener("dragend", back);
  dialog.showModal();
  window.rings = () => [...dialog.querySelectorAll("*")].filter((e) => getComputedStyle(e).outlineStyle !== "none").map((e) => e.id).join("+") || "none";
</script>`;
const wait = (page) => page.evaluate(() => new Promise((done) => setTimeout(done, 40)));
for (const [name, launch] of [["edge", () => chromium.launch({ channel: "msedge" })], ["webkit", () => webkit.launch()]]) {
  const browser = await launch();
  for (const [rule, css] of [["as built", "dialog [data-held]"], ["proposed", "dialog:focus [data-held]"]]) {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.evaluate((selector) => (document.querySelector("#rule").textContent = `${selector} { outline: 2px solid blue; outline-offset: 2px }`), css);
    for (const target of ["text", "two", "scroll", "select"]) {
      await page.locator("#one").focus();
      const box = await page.locator("#" + target).boundingBox();
      await page.evaluate(() => (window.ups = 0));
      await page.mouse.move(box.x + 8, box.y + 10); await page.mouse.down(); await wait(page);
      const during = await page.evaluate(() => `rings on ${window.rings()}, focus on ${document.activeElement.id || "dialog"}`);
      await page.mouse.up(); await wait(page);
      const after = await page.evaluate(() => `rings on ${window.rings()}, mouseup came ${window.ups} time(s)`);
      if (target === "select") await page.keyboard.press("Escape");
      console.log(`${name}, ${rule}: field one has the focus, press on ${target}: ${during}; after the release: ${after}`);
    }
    // Select text while the field has the focus; the field waits. The next click gives the focus back: has the field its ring again?
    for (const fixed of [false, true]) {
      await page.evaluate((on) => { window.fixed = on; document.getSelection().removeAllRanges(); document.querySelector("#cancel").focus(); document.querySelector("#one").focus(); }, fixed);
      const box = await page.locator("#text").boundingBox();
      const before = await page.evaluate(() => window.rings());
      await page.mouse.move(box.x + 2, box.y + 10); await page.mouse.down(); await page.mouse.move(box.x + 150, box.y + 10, { steps: 4 }); await page.mouse.up(); await wait(page);
      const selected = await page.evaluate(() => `"${document.getSelection()}" with the focus on ${document.activeElement.id || "dialog"}`);
      await page.mouse.click(box.x + 300, box.y + 10); await wait(page);
      console.log(`${name}, ${rule}${fixed ? ", focusVisible left out when no press state is there" : ""}: before rings on ${before}; selected ${selected}; after the next click: focus on ${await page.evaluate(() => document.activeElement.id || "dialog")}, rings on ${await page.evaluate(() => window.rings())}`);
    }
    await page.close();
  }
  await browser.close();
}
