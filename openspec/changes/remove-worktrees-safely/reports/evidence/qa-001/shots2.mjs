import { startApp, makeRepo, addWorktree, git, write, fs, join, ROOT, WT, log, wait, env } from "./lib.mjs";
import { spawn } from "node:child_process";
const base = process.argv[2];
const shots = join(WT, "openspec", "changes", "remove-worktrees-safely", "screenshots");
const repo = makeRepo(base, "shop"); const at = (n) => join(ROOT, base, "shop-" + n);
const app = await startApp(); const page = app.page; await app.open(repo);
for (const theme of ["light", "dark"]) {
  const n = "held-" + theme; addWorktree(repo, n, { path: at(n) });
  for (let f = 0; f < 5000; f++) write(join(at(n), "node_modules", "d" + (f % 40), "f" + f)); write(join(at(n), "node_modules", "zz-held.txt"));
  await app.context.request.put("/api/preferences", { data: { theme, lightTheme: "switchyard", darkTheme: "switchyard", calmMode: false, sidebarWidth: 280, detailsWidth: 360, labelsWidth: 220, fileListMode: "path", diffLayout: "unified", ignoreWhitespace: false, markdownView: "rendered", authorPictures: false } });
  await page.reload();
  const row = page.locator('[data-testid="sidebar-row"][data-kind="worktree"]').filter({ has: page.getByText("shop-" + n, { exact: true }) });
  await row.click({ button: "right" }); await page.getByRole("menuitem", { name: "Remove worktree" }).click(); await page.getByTestId("removal-confirm").waitFor();
  write(join(at(n), "late.txt"));
  await page.getByTestId("removal-confirm").click(); await page.getByTestId("removal-again").waitFor(); await wait(300);
  await page.screenshot({ path: join(shots, `qa-001-question-asked-again-${theme}.png`) });
  const meta = join(repo, ".git", "worktrees", "shop-" + n);
  const c = spawn("pwsh", ["-NoProfile", "-NonInteractive", "-Command", `$end=(Get-Date).AddSeconds(60); while((Get-Date) -lt $end){ if(-not [IO.Directory]::Exists('${meta}')){ $f=[IO.File]::Open('${at(n)}.removing-1\\node_modules\\zz-held.txt','Open','Read','Read'); Start-Sleep 20; break } Start-Sleep -Milliseconds 1 }`], { stdio: "ignore", windowsHide: true });
  await wait(2000);
  await page.getByTestId("removal-confirm").click(); await page.getByTestId("removal-left").waitFor(); await wait(400);
  await page.screenshot({ path: join(shots, `qa-001-result-files-left-${theme}.png`) });
  log(theme, (await page.getByTestId("removal").innerText()).replace(/\n+/g, " | "));
  if (c.exitCode === null) { const e = new Promise((d) => c.once("exit", d)); c.kill(); await e; }
  await wait(300); await page.getByTestId("removal-retry").click(); await wait(2000);
  log("after retry window", await page.getByTestId("removal").count(), fs.existsSync(at(n) + ".removing-1"), await page.getByRole("status").allInnerTexts());
}
await app.stop();
