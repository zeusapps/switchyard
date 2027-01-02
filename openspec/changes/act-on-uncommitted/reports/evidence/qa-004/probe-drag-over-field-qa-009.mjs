// Run with QA_WORKTREE=<top of the worktree> and B=webkit or B=edge. The harness starts fake claude and codex, never a real client.
import { start } from "./probe-common-qa-009.mjs";
const { B, page, dlg, open, close, end, who, snap, delta, sleep, p: p0, git } = await start();
for (const [name, tabs, wait] of [["tag", 0, 0], ["tag", 0, 800], ["stash", 1, 0], ["stash", 1, 800], ["stash", 0, 800]]) {
  await open(name); for (let i = 0; i < tabs; i++) { await page.keyboard.press("Tab"); await sleep(100); }
  const p = await dlg.locator("p").first().boundingBox(), d = await dlg.boundingBox(); const before = await snap(), f0 = await who();
  const from = [p.x + Math.min(p.width / 2, 60), p.y + p.height / 2], to = [d.x + 4, d.y + d.height - 4];
  await sleep(wait); await page.mouse.move(...from); await page.mouse.down(); await sleep(150); const path = [await who()];
  for (let i = 1; i <= 3; i++) { await page.mouse.move(from[0] + (to[0] - from[0]) * i / 3, from[1] + (to[1] - from[1]) * i / 3); await sleep(100); path.push((await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e.dataset.testid ?? e.tagName; }, [from[0] + (to[0] - from[0]) * i / 3, from[1] + (to[1] - from[1]) * i / 3])) + "=>" + (await who())); }
  await page.mouse.up(); await sleep(400);
  console.log(B, name, "tabs", tabs, "wait", wait, "| before", f0, "| path", path.join(" ; "), "| after", await who(), "|", delta(before, await snap()).slice(0, 200));
  if (name === "stash" && tabs === 1) { await page.keyboard.press("Enter"); await sleep(1200); console.log("    Enter after it: open", await dlg.count(), "draft value", await page.getByTestId("prompt-name").inputValue().catch(() => "-"), "| stashes", git(p0, "stash", "list").length); }
}
await end();
