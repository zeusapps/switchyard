// Probe of analysis-005: what Enter and Tab do while the mouse has left the focus on the dialog, as built and with the general form
// of ANALYSIS-065 and ANALYSIS-066, and what a drag that ends outside the dialog does. A plain page with the code of holdFocus,
// returnFocus, giveBack and cycleFocus (target diff=16f082906368); not the app itself.
import { createRequire } from "node:module";
const { webkit, chromium } = createRequire(process.argv[2] + "/ui/package.json")("@playwright/test");
const html = `<!doctype html><style>dialog { width: 420px; padding: 0 } section { padding: 20px } button:disabled { pointer-events: none }</style>
<dialog><section><h2 id="text">Some text of the dialog to select</h2>
<button id="first">First</button><button id="plain">Plain</button><button id="refuses">Refuses Enter</button><input id="panel" value="panel">
<form id="form"><input id="name" value="name"><button id="submit">Submit</button></form><select id="select"><option>a<option>b</select></section></dialog><script>
  const dialog = document.querySelector("dialog"); const $ = (id) => document.getElementById(id); window.log = [];
  const isText = (e) => !!e && e.matches("input,textarea");
  $("plain").onclick = () => log.push("plain clicked"); $("first").onclick = () => log.push("first clicked");
  $("refuses").onclick = () => log.push("LOSES WORK"); $("refuses").onkeydown = (e) => e.key === "Enter" && e.preventDefault();
  $("panel").onkeydown = (e) => { if (e.key === "Enter") { log.push("panel ran"); e.preventDefault(); } };
  const submit = (e) => { e.preventDefault(); log.push("submitted"); };
  $("form").onsubmit = submit; $("name").onkeydown = (e) => e.key === "Enter" && submit(e); $("select").onkeydown = (e) => e.key === "Enter" && submit(e);
  dialog.addEventListener("mousedown", (event) => {
    if (event.target.closest("button")) return event.preventDefault();
    const active = document.activeElement;
    if (active !== dialog && dialog.contains(active)) { dialog.querySelector("[data-held]")?.removeAttribute("data-held"); active.setAttribute("data-held", ""); }
  });
  const giveBack = () => { const held = dialog.querySelector("[data-held]"); held?.focus({ preventScroll: true }); return held; };
  document.addEventListener("mouseup", () => setTimeout(() => {
    if (document.activeElement !== dialog) return;
    if (!document.getSelection().isCollapsed && isText(dialog.querySelector("[data-held]"))) return;
    giveBack();
  }));
  dialog.addEventListener("keydown", (event) => {
    const onDialog = event.target === dialog;
    if (event.key === "Enter" && onDialog) {
      const back = giveBack();
      if (window.general) { if (back && !back.dispatchEvent(new KeyboardEvent("keydown", event))) event.preventDefault(); }
      else if (back instanceof HTMLSelectElement) { event.preventDefault(); back.dispatchEvent(new KeyboardEvent("keydown", event)); }
      return;
    }
    if (event.key !== "Tab") return;
    event.preventDefault(); if (window.general && onDialog) giveBack();
    const controls = [...dialog.querySelectorAll("button:enabled, input:enabled, select:enabled")];
    controls[(controls.indexOf(document.activeElement) + 1) % controls.length].focus();
  });
  dialog.addEventListener("click", (event) => event.target === dialog && log.push("DIALOG CLOSED"));
  dialog.showModal();
</script>`;
const wait = (page) => page.evaluate(() => new Promise((done) => setTimeout(done, 40)));
for (const [name, launch] of [["edge", () => chromium.launch({ channel: "msedge" })], ["webkit", () => webkit.launch()]]) {
  const browser = await launch();
  for (const general of [false, true]) {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.evaluate((on) => (window.general = on), general);
    const say = async (what) => {
      await wait(page);
      const seen = await page.evaluate(() => { const s = `${log.join(", ") || "nothing"}; focus on ${document.activeElement.id || document.activeElement.nodeName}`; log.length = 0; return s; });
      console.log(`${name}, ${general ? "general" : "as built"}: ${what}: ${seen}`);
    };
    const text = await page.locator("#text").boundingBox();
    const y = text.y + text.height / 2;
    const start = async (id) => { await page.evaluate((i) => { document.getSelection().removeAllRanges(); document.getElementById(i).focus(); }, id); };
    for (const id of ["plain", "refuses", "panel", "name", "select"]) {
      await start(id);
      await page.mouse.move(text.x + 4, y); await page.mouse.down(); await wait(page);
      await page.keyboard.press("Enter"); await say(`focus on ${id}, mouse down on text, Enter`);
      await page.mouse.up(); await wait(page);
    }
    for (const id of ["panel", "name"]) {
      for (const key of ["Enter", "Tab"]) {
        await start(id);
        await page.mouse.move(text.x + 4, y); await page.mouse.down(); await page.mouse.move(text.x + 150, y, { steps: 4 }); await page.mouse.up(); await wait(page);
        await page.keyboard.press(key); await say(`focus on ${id}, text selected, ${key}`);
      }
    }
    if (!general) for (const id of ["text", "name"]) {
      await start("name");
      const box = await page.locator("#" + id).boundingBox();
      await page.mouse.move(box.x + 30, box.y + box.height / 2); await page.mouse.down();
      await page.mouse.move(text.x - 60, box.y + box.height / 2, { steps: 5 }); await page.mouse.up();
      await say(`drag from ${id} to a place outside the dialog`);
    }
    await page.close();
  }
  await browser.close();
}
