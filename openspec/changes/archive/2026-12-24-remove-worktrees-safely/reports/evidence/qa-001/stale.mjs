import { startApp, makeRepo, addWorktree, git, write, fs, join, ROOT, log, wait } from "./lib.mjs";
const base = process.argv[2];
for (const [name, goneWhen, members] of [["a", "before", ["one", "two", "gone"]], ["b", "before", ["gone", "one"]], ["c", "before", ["one", "gone"]], ["d", "after", ["one", "gone"]], ["e", "before", ["gone"]], ["f", "before", ["g1", "g2"]]]) {
  const repo = makeRepo(base + name, "shop");
  const paths = {};
  for (const m of members) paths[m] = addWorktree(repo, m, { merged: true, path: join(ROOT, base + name, "shop-" + m) });
  const gones = members.filter((m) => m.startsWith("g"));
  const app = await startApp();
  if (goneWhen === "before") for (const g of gones) fs.rmSync(paths[g], { recursive: true });
  await app.open(repo); const page = app.page; await page.reload();
  await page.locator('[data-testid="sidebar-row"][data-kind="local"]').first().waitFor();
  if (goneWhen === "after") { await wait(1000); for (const g of gones) fs.rmSync(paths[g], { recursive: true }); }
  await wait(1500);
  const rows = () => page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').allInnerTexts().then((a) => a.map((t) => t.replace(/\s+/g, " ")));
  log(name, "before", await rows());
  await page.getByRole("button", { name: "Commands" }).click(); await page.getByRole("combobox").fill("clean up worktrees"); await page.keyboard.press("Enter");
  const win = page.getByTestId("cleanup");
  await win.getByTestId("cleanup-confirm").click();
  await win.getByTestId("cleanup-removed").waitFor();
  for (const d of [0, 1000, 4000]) { await wait(d); log(name, "open +" + d, await rows()); }
  await win.getByTestId("cleanup-cancel").click(); await wait(3000);
  log(name, "closed", await rows(), "git", git(repo, "worktree", "list").trim().split("\n").length - 1);
  await app.stop();
}
