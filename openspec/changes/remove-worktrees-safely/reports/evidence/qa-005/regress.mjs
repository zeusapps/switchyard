import { startApp, makeRepo, addWorktree, git, fs, join, ROOT, log, wait, listed } from "./lib.mjs";
for (const on of [false, true]) {
  const dir = on ? "on" : "off"; const repo = makeRepo(dir); const at = join(ROOT, dir, "wt-done");
  addWorktree(repo, "done", { path: at, merged: true }); fs.rmSync(at, { recursive: true });
  const app = await startApp(); const page = app.page; await app.open(repo); await page.reload();
  await page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').first().waitFor(); await wait(1500);
  await page.getByRole("button", { name: "Commands" }).click(); await page.getByRole("combobox").fill("clean up worktrees"); await page.keyboard.press("Enter");
  const win = page.getByTestId("cleanup"); await win.getByTestId("cleanup-confirm").waitFor();
  log("choice", on, "chosen", await win.getByTestId("cleanup-worktree").locator("input").isChecked());
  if (on) await win.getByTestId("cleanup-branches").check();
  log("button", await win.getByTestId("cleanup-confirm").innerText()); await win.getByTestId("cleanup-confirm").click(); await wait(2500);
  log("result", (await win.innerText()).replace(/\n+/g, " | "), "| worktrees", listed(repo).length, "| branch kept", git(repo, "branch", "--list", "done").trim() !== "");
  await app.stop();
}
