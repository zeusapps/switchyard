// Probe of analysis-006, on a copy of the built app (target diff=42ae43b3f307). Put it beside QA's probe-common-qa-009.mjs and
// probe-harness-qa-009.mjs; run with QA_WORKTREE, APP (the switchyard.exe) and B=edge or B=webkit.
// 1 Enter with a modifier on a button that refuses Enter; 2 a press on a disabled checkbox; 3 a press whose release never comes;
// 5 the plan for a lost focus; 4 on a plain page, a disabled button with a rule of user-select in place of the look at its place.
import { start } from "./probe-common-qa-009.mjs";
const { B, page, dlg, open, close, end, who, snap, delta, sleep } = await start();
const say = (...words) => console.log(B, "|", ...words);
const sent = [];
await page.route(/worktrees\/remove$/, (route) => { sent.push("REMOVAL SENT"); return route.abort(); });
const middle = async (locator) => { const b = await locator.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const hint = async () => (await snap()).filter((line) => line.endsWith(" ENTER")).map((line) => line.split(" @")[0]).join() || "none";
const reach = async (id) => { for (let i = 0; i < 12 && !(await who()).startsWith(id); i++) { await page.keyboard.press("Tab"); await sleep(40); } };

for (const key of ["Enter", "Shift+Enter", "Control+Enter", "Alt+Enter"]) for (const held of [false, true]) {
  await open("removal"); await reach("removal-confirm");
  const words = (await page.getByTestId("removal-confirm").textContent()).trim();
  if (held) { await page.mouse.move(...(await middle(dlg.getByRole("heading")))); await page.mouse.down(); await sleep(80); }
  sent.length = 0;
  const before = `${await who()}, hint ${await hint()}`;
  await page.keyboard.press(key); await sleep(300);
  say(`1 "${words}", focus ${before}, ${held ? "mouse down on text, " : ""}${key}: ${sent.join() || "refused"}`);
  if (held) await page.mouse.up();
  await close(); await page.reload(); await sleep(1200);
}

const disabled = async (name, box) => {
  if (!(await box.count()) || (await box.isEnabled())) return say("2", name, "has no disabled checkbox");
  await page.getByTestId("cleanup-cancel").focus(); await sleep(60);
  const line = [`before focus ${await who()}, hint ${await hint()}`];
  await page.mouse.move(...(await middle(box))); await page.mouse.down(); await sleep(150); line.push(`down focus ${await who()}, hint ${await hint()}`);
  await page.mouse.up(); await sleep(250); line.push(`after focus ${await who()}, hint ${await hint()}`);
  say("2", name, "press on a disabled checkbox:", line.join("; "));
};
await open("cleanup");
for (const box of await dlg.getByTestId("cleanup-worktree").getByRole("checkbox").all()) if (await box.isEnabled() && await box.isChecked()) { await box.focus(); await page.keyboard.press("Space"); }
await page.evaluate(() => { document.querySelector('[data-testid="cleanup-worktree"] input').disabled = true; });
for (const rule of ["as built", "with the rule for every disabled control"]) {
  if (rule !== "as built") await page.addStyleTag({ content: "dialog :disabled { pointer-events: none; }" });
  await disabled(`cleanup, branches, ${rule}`, page.getByTestId("cleanup-branches"));
  await disabled(`cleanup, in the list (disabled by the probe), ${rule}`, dlg.getByTestId("cleanup-worktree").getByRole("checkbox").first());
}
await close();

await open("branch"); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Shift+Tab");
await page.evaluate(() => { window.lost = true; addEventListener("mouseup", (e) => window.lost && e.stopImmediatePropagation(), true); });
await page.mouse.move(...(await middle(dlg.getByRole("heading")))); await page.mouse.down(); await page.mouse.up(); await page.evaluate(() => (window.lost = false));
const clicks = [];
for (let i = 0; i < 2; i++) { const b = await page.getByTestId("prompt-name").boundingBox(); await page.mouse.click(b.x + 30, b.y + b.height / 2); await sleep(150); clicks.push(await who()); }
say("3 after a lost release: first click on the name:", clicks[0], "; second click:", clicks[1]);
await close();

// 5 The plan for QA-081: a lost focus goes always to the dialog. The built script gets a selector that finds nothing.
for (const plan of [false, true]) {
  if (plan) {
    let changed = 0;
    await page.route(/\/main-[^/]+\.js$/, async (route) => { const answer = await route.fetch(); const text = await answer.text(); const other = text.replaceAll("button:enabled:has(> app-dialog-keys[escape])", "no-such-element"); changed += Number(other !== text); await route.fulfill({ response: answer, body: other }); });
    await page.reload(); await sleep(1500); say("5 script changed:", changed);
  }
  await open("stash"); await page.getByTestId("stash-draft-button").focus(); await page.keyboard.press("Enter"); await sleep(500);
  const line = [`after Draft by Enter: focus ${await who()}, hint ${await hint()}`];
  await page.keyboard.press("Enter"); await sleep(300); line.push(`second Enter: dialogs open ${await dlg.count()}`);
  if (await dlg.count()) { await sleep(3500); line.push(`draft there: focus ${await who()}, hint ${await hint()}, value ${await page.getByTestId("prompt-name").inputValue()}`); }
  await close(); line.push(`closed: dialogs ${await dlg.count()}, focus ${(await who()).slice(0, 30)}`);
  say("5", plan ? "plan:" : "as built:", line.join("; "));
}

await page.goto("about:blank");
for (const rule of ["", "footer:has(> button:disabled) { user-select: none; -webkit-user-select: none }"]) {
  await page.setContent(`<!doctype html><style>button:disabled { pointer-events: none } ${rule}</style><dialog><p id="text">Some text to select</p><input id="name" value="typed"><footer><button>Cancel</button> <button id="off" disabled>Create branch</button></footer></dialog>
  <script>document.querySelector("dialog").showModal(); document.querySelector("#name").focus();</script>`);
  const off = await middle(page.locator("#off")), text = await middle(page.locator("#text"));
  const read = () => page.evaluate(() => JSON.stringify(document.getSelection().toString()));
  await page.mouse.dblclick(...off); const twice = await read();
  await page.evaluate(() => document.getSelection().removeAllRanges());
  await page.mouse.move(...off); await page.mouse.down(); await page.mouse.move(...text, { steps: 5 }); await page.mouse.up(); const drag = await read();
  await page.evaluate(() => document.getSelection().removeAllRanges());
  await page.mouse.move(text[0] - 60, text[1]); await page.mouse.down(); await page.mouse.move(...text, { steps: 5 }); await page.mouse.up();
  say("4 disabled button,", rule ? "user-select: none" : "no rule", "| double click selects", twice, "| drag to the text selects", drag, "| drag in the text selects", await read());
}
await end();
