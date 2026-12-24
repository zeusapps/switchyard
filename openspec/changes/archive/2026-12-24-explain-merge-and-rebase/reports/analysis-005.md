# Analysis report: explain-merge-and-rebase / analysis-005

Result: task 1.7 is sound. ANALYSIS-051 is verified, and by reading QA-041 is closed. The test that fails at times points at two small faults of the app, both older than this change: a removed worktree can be shown as a missing folder (ANALYSIS-061), and an older tab list can overwrite a newer one (ANALYSIS-062). The test itself is right.

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, 2.1.357 (as observed in analysis-001), subagent, `claude-opus-5-6`
- Date: 2026-12-24 (UTC)
- Change root / assignment: `openspec/changes/explain-merge-and-rebase`, analysis-005
- Task and requirement references: task 1.7 of [tasks.md](../tasks.md); ANALYSIS-051; QA-041; the failure of `ui/e2e/repository-tabs.spec.ts:839` in the [ledger](ledger.md)
- Scope and relevant neighboring paths: `git diff bd1e6d7 900c0d6 -- ui docs/architecture.md`. For the test: `RepositoryTab.cs`, `RepositoryManager.cs`, `RepositoryEndpoints.cs`, `SyncEndpoints.cs`, `WorktreeReader.cs`, `ChangeSources.cs`, `app.store.ts`, `with-repositories.ts`, `main-view.html`
- Baseline commit: `4bb3398`
- Implementation identity: `head=900c0d6 baseline=4bb3398 files=31 diff=6e24eb9eba8d untracked=0/e3b0c44298fc`, as expected
- Before/after identity: the same summary line before and after. No unexpected difference
- Prior reports / rechecked findings: ANALYSIS-051 of [analysis-004](analysis-004.md); QA-041 by reading

## Analysis performed

| Area | Evidence | Outcome |
| --- | --- | --- |
| Ways from the drop menu to a write | Read each step from the drop to the request | All stay in the tab of the drop. See "Re-verification" |
| Callers of `integrate` | Four callers. Two pass `tab`, two leave it out | Safe. See "Callers without `tab`" |
| How a tab becomes `missing` | Two places: `RepositoryTab.cs:358` (a check) and `RepositoryManager.cs:174` (start of the app) | ANALYSIS-061 |
| How the interface can keep `ready` | A click on the active tab sends nothing. A tab that is not ready reads nothing. Only a pushed list changes the state | ANALYSIS-062 |
| Probe of the two folder tests | A small program of my own in a throwaway folder. It copies `IsRemoved` and the test after it, and deletes the folder at the same time. It ran 45 seconds at low priority | Order of today: `missing` in 579 of 12,500 rounds. Folder looked at first: 0 of 12,499 |

No suite and no browser ran, as assigned. The timing of the probe was chosen to hit the gap. Its numbers show that the gap is real, not how often a user meets it.

### Callers without `tab`

| Caller | Why it is safe |
| --- | --- |
| `Actions.branchIntegration`, three entries of a branch menu (`actions.ts:571-574`) | The entries exist only when the options were read for the tab of the menu. The menu of a reference closes when another tab becomes active |
| `ExplainWindow.run` (`explain-window.ts:67`) | The window closes when its tab is not the active one |

In both, one rule protects the write, and the drop menu has two. Both callers know the ID (`id` and `explanation.id`). If the developer edits these lines anyway, `tab` can become required and the special case for `undefined` goes away. This is a remark and not a finding.

### What the failing test does

1. It deletes the folder of the worktree "gone" and prunes the repository.
2. The poll clicks the tab "gone". The first click makes it active. Every later click sends nothing (`with-repositories.ts:87`).
3. So the poll waits for the server to push the state `removed`. The server does that by itself, from its watcher or from the first reads of the tab.

This is a fair test. A user gets no more help than the poll does. A poll that asks the server for a check would pass, but it would hide both faults. Do not change it.

## Findings

### ANALYSIS-061: A worktree that is removed during a check is shown as a missing folder

- Severity: suggestion
- Related task / requirement: none of this change; older. "Removed worktrees" in `docs/architecture.md`
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:351-361`; `src/ZeusApps.Git.Core/Repositories/WorktreeReader.cs:15-32`
- Observation: the check asks first whether the worktree was removed, and then whether the folder exists. When the folder disappears between the two, the first answer is "not removed" and the second is "no folder". The tab becomes `missing`. The gap is wider than one step: when the `.git` file disappears between the test for it and the read of it, the read throws, and `IsRemoved` answers "not removed". The same step can also overwrite a `removed` state that a request set in between.
  A `missing` tab has no watcher, and the interface reads nothing for it. So the state stays until the window gets the focus while the tab is active, or until the app starts again. Another click on the tab does not help. Meanwhile the user reads "The folder is gone" and has no "Open main worktree". "Close removed worktrees" leaves the tab out.
  No data is at risk. A user who removes a worktree in a terminal comes back to the window, and that corrects the active tab. So a wrong state for long is possible but rare.
- Proposed improvement and benefit: look at the folder first and use the answer after the question about the worktree. The change moves one test:

  ```csharp
  var exists = Directory.Exists(repository.Location.TopFolder);
  if (await EndIfRemovedAsync())
  {
      return [];
  }

  if (!exists)
  {
      MarkMissing("The folder no longer exists.");
      ...
  ```

  When the folder is already gone, its `.git` file is gone too, so a linked worktree always becomes `removed`. The change adds no step and no lock.
- Behavior-preservation risks: a repository that is not a linked worktree stays `missing`, because `EndIfRemovedAsync` ignores it. A folder that disappears just after the first look goes on to the git read. That read fails, and the existing code after it asks again. For a plain repository this shows the error line until the next check, as it does today when the folder disappears a moment later.
- Evidence type: confirmed by code; the probe confirms the gap. That this caused the one `missing` in the ledger is an inference: it is the only way to that state for a linked worktree in a running app
- Verification plan: the .NET tests of removed worktrees and of missing folders stay green. Then repeat the browser test, for example 60 times. A test that forces the gap would need a new seam, and that is not worth its size
- Relationship: ANALYSIS-062 explains the other failure of the same test

### ANALYSIS-062: An older tab list can arrive after a newer one and stay

- Severity: warning
- Related task / requirement: none of this change; older. "Repository model" in `docs/architecture.md`
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs:970` (all pushes) and `:328` (a new connection); `ui/src/app/state/with-repositories.ts:87`
- Observation: each push first builds the list and then sends it. Several run at the same time: a click on a tab, the count of changed files of each tab, a check, and a removal. Nothing keeps building and sending together. So push A can build a list with "gone" as `ready`. Then push B builds and sends the list with `removed`. Then A sends its older list. The interface applies the last list that arrives, and the list has no version.
  The wrong list stays until the next push. The return to the window does not correct it: the server already has `removed`, so `EndIfRemovedAsync` pushes nothing (`RepositoryTab.cs:156`). A click on the active tab sends nothing. A click on another tab does correct it.
  This fits the run that read `ready` until the time limit. When "gone" becomes active, the interface reads its history, and that request makes the server set `removed`. So the server cannot have stayed on `ready`. In the test, the first counts of the tabs just opened can still be on their way, which gives the second push.
  The same fault can hit every other part of the list: the active tab, a closed tab that shows again, a name, a color or a count. The gap is very short, so it is rare. A write in a tab that is wrongly shown as `ready` is refused by the server, so no data is at risk.
- Proposed improvement and benefit: build and send the list under one lock, so the last list sent is always the newest:

  ```csharp
  private async Task ChangedWithoutSaveAsync()
  {
      await pushing.WaitAsync();
      try
      {
          await hub.Clients.All.SendAsync(TabsMessage, List());
      }
      finally
      {
          pushing.Release();
      }
  }
  ```

  Use the same lock for the list in `SendTabsToAsync`. `pushing` is a `SemaphoreSlim(1, 1)`. The list must be built inside the lock. A version number in the list with a test in the interface would also work, but it changes more places.
- Behavior-preservation risks: small. No caller holds `gate` during a push, and a push starts no other push, so there is no deadlock. A client that does not read could make later pushes wait for the earlier one; the app has one local window
- Evidence type: the missing order is confirmed by code. That it caused the run that read `ready` is a hypothesis: I did not reproduce it, and I found no other way that fits
- Verification plan: a .NET test with a fake hub that holds the first send, changes a tab meanwhile, and expects the last list sent to have the new state. Then the repeats of the browser test in WebKit and Edge under load. If it still reads `ready`, compare the page with `GET /api/repositories` at that moment: a server that says `removed` confirms a wrong order or a lost push
- Relationship: ANALYSIS-061. The two are independent, and each needs its own correction

## Re-verification

| Finding ID | Status | Evidence and regression checks |
| --- | --- | --- |
| ANALYSIS-051 | verified | `overlays.ts:26-32` chooses the item first, compares elements and not places, and focuses once. Without a marked entry the start is the first item, as before. When every entry that can run changes nothing, the start is the first item that is not disabled. The new browser test expects exactly one focus event (read, not run by me) |
| QA-041 | closed by reading; QA decides | See the steps below |

The steps from a drop to a write:

1. `drop` opens the menu only when the tab of the drop is still active, and stores that tab in the menu.
2. The menu closes when another tab becomes active, also when the answer to the tab click comes late.
3. An entry passes the stored tab to `integrate`, which does nothing when another tab is active.
4. `integrate` keeps the ID before it asks about pushed commits. So a rebase that is confirmed later runs in the tab of the drop, also when the active tab changed in between.
5. "Open worktree" writes nothing.

The browser tests of the change hold the answer to the tab click and the read of the options, so they cover steps 1 and 2. The paragraph "Menus" of `docs/architecture.md` matches the code.

## Assessment and limitations

- Highest-value recommendations: ANALYSIS-062, then ANALYSIS-061. Both are a few lines in the server.
- Neither is a reason to hold this change: both are older, rare, and without risk for data. Together they should remove the failure of the test. If they wait for a later step, record the test as failing at times because of them.
- Missing measurements or unavailable environments: no suite, no browser, no Mac. The two failures of the test left no trace that I could read, so I matched them with causes by reasoning.
- My first try of the probe did not end, because its reads blocked its own delete. I stopped that one process. The second try had a time limit. Both used only a throwaway folder outside the repository.
- Unexpected artifact mutations: none
