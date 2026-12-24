# Analysis report: explain-merge-and-rebase / analysis-006

Result: both fixes are right. ANALYSIS-061 and ANALYSIS-062 are verified, and the merge contradicts no menu rule. One suggestion: the new test proves the order of arrival, but not that a list is built inside the lock (ANALYSIS-071).

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, 2.1.357 (as observed in analysis-001), subagent, `claude-opus-5-6`
- Date: 2026-12-24 (UTC)
- Change root / assignment: `openspec/changes/explain-merge-and-rebase`, analysis-006
- Task and requirement references: ANALYSIS-061 and ANALYSIS-062 of [analysis-005](analysis-005.md); "Build 7" in the [ledger](ledger.md)
- Scope and relevant neighboring paths: `335c978` (the fix) and `edd0829` (the merge). Neighbors: `AppHub.cs`, `LocalServer.cs`, `OpenRepository.cs`, `PreferencesStore.cs`, `WorktreeReader.cs`, the menu rules in `overlays.ts` and `context-menus.ts`
- Baseline commit: `4bb3398`
- Implementation identity: `head=f448405 baseline=4bb3398 files=36 diff=396b4659ee88 untracked=0/e3b0c44298fc`, as expected
- Before/after identity: the same summary line before and after. No unexpected difference
- Prior reports / rechecked findings: ANALYSIS-061, ANALYSIS-062

## Analysis performed

| Area | Evidence | Outcome |
| --- | --- | --- |
| Senders of the tab list | `TabsMessage` is sent in one place, `SendListAsync`. Every change goes there through `ChangedWithoutSaveAsync`, a new connection through `SendTabsToAsync` | Complete |
| Deadlock | See "Locks" | None possible |
| A client that stops reading | A trial of my own, see "A stalled connection" | At most about 10 seconds. One small new effect, acceptable |
| Errors | The lock is released in `finally`, so a failed send or a failed build of the list leaves it free | Correct |
| Dispose and shutdown | See "Shutdown" | Correct |
| `TabListOrderTests` | Read, with the old code and with a wrong fix in mind | Proves the order. One gap: ANALYSIS-071 |
| Order of the two looks | See "Folder and `.git` file" | Correct in every order |
| The merge | Compared the merged files with the menu rules | No contradiction |

No suite and no browser ran, as assigned.

### Locks

A holder of `pushing` does two things. It builds the list, which takes `gate` and then the lock of the preferences for a moment. Then it sends.

| Lock that a caller can hold while it waits for `pushing` | Does a holder of `pushing` need it? |
| --- | --- |
| `opening` (open a folder, open worktrees) | No |
| The write queue of the repository and the lock of the tab (a check after a write) | No |
| `gate` | Never held here. The compiler refuses to wait inside this kind of lock, and no caller starts a push in it without waiting |

A new connection waits for `pushing` in `OnConnectedAsync`. The holder can be sending to that same connection at that time. That is safe, because a send does not need the end of `OnConnectedAsync`.

### A stalled connection

The trial is a small server with the same live-connection library and default settings, a client that never reads, and lists of 6 KB. It ran three times for each form.

| | Before the fix | After the fix |
| --- | --- | --- |
| Lists that fit before a send waits | 50 to 58 (about 300 to 350 KB) | 49 to 51 |
| The waiting send ends, because the server drops the client | after 10.2 to 10.3 s | after 10.2 to 10.3 s |
| Another, healthy connection gets its first list | after 20 to 25 ms | after about 8.2 s, when the stalled client is dropped |

- For the stalled connection itself nothing changed. The library sends one message at a time to each connection, so an action on a tab waited for it before too.
- New: other connections also wait. The app has one window with one connection. A reload or a process that ends closes the old connection at once. So a user would need two live connections with one of them frozen. I accept this, and it needs no code.
- A client that stops reading is dropped by the send limit of the library, 10 seconds by default. The app does not change that limit.
- Two earlier rounds of the trial are not used. In the first, a short pause counted as a stall. In the second, the stalled client was not kept alive.

### Shutdown

The stop of the server closes the connections. That ends a waiting send, and `finally` releases the lock. The stop is limited to 3 seconds in any case. `pushing` is not disposed, like `opening`. That is right: a late push would else meet a disposed lock, and a semaphore used this way holds nothing that must be freed.

### Folder and `.git` file

The check now looks in this order: the folder, the `.git` file, the text of the `.git` file, the git folder that it names.

| What is gone, and when | Linked worktree | Main or plain repository |
| --- | --- | --- |
| The folder, before the first look | `removed`: the `.git` file is gone too | `missing`, as before |
| The folder, after the first look and before the look at `.git` | `removed` | Git fails and the error line shows. The deletion itself asks for another check, which gives `missing` |
| `.git` or the folder, between the look at `.git` and the read of its text | The check goes on. After the git reads, or when git fails, it looks again: `removed` | Not looked at |
| Only `.git`, the folder stays | `removed` with files left. When it goes during the git reads, the look after them finds it, and nothing that git read is used | Git fails, as before |
| The git folder that `.git` names (a prune) | `removed` | Not applicable |

- A linked worktree cannot become `missing` in a check any more, also when a request sets `removed` at the same time.
- A linked worktree whose repository is not known stays `missing`. That is as before: without that knowledge the app cannot call it a worktree.
- One new order exists: a folder that is gone at the first look and is back at the second gives `missing` for a folder that exists. It needs a delete and a new folder within a moment. The return to the window opens it again. Not worth code.
- `RestoreAsync` (`RepositoryManager.cs`, at start) still looks in the old order. It matters only for a worktree that is deleted in the moment in which the app starts. The return to the window corrects the active tab. Not worth a change.

**No test of its own: acceptable.** The gap is between two lines. A test needs a new seam in the product only for it. The end states have tests: a removed worktree with and without files left (`WorktreeTabsTests`), and a deleted plain repository (`RepositoryRefreshTests`, "A deleted folder turns the tab into the missing state"). The probe of analysis-005 gave 0 of 12,499 with the new order. The comment in the code gives the reason for the order, so a later reader does not swap it without notice.

### The merge

- The drop menu closes, and the menu of a reference closes, when another tab becomes active. The menu of a tab or a group stays. All use the active tab of the last list. That list is now always the newest, so an old list can no longer close or keep a menu wrongly.
- A push can wait for another push, so a tab can become active a little later. The rules of this change already allow for a late answer, and their tests hold it back on purpose.
- The new line in `update-branches.spec.ts` waits until the clicked tab is active. That agrees with the rule for the menu of a reference.
- The new paragraph "Order of tab lists" in `docs/architecture.md` matches the code and the paragraph about menus.

## Findings

### ANALYSIS-071: The order test does not see a list that is built before the lock

- Severity: suggestion
- Related task / requirement: ANALYSIS-062; "builds and sends a list under one lock" in `docs/architecture.md`
- Locations: `tests/ZeusApps.Git.Tests/TabListOrderTests.cs:42-49`
- Observation: the test holds the send of the first list, asks for a second one, and expects the second one to arrive last. The old code fails this, so the test proves the order of arrival. But if someone later moves the build of the list in front of the lock, the test still passes, because the two lists are also built in the right order. The fault would then be back in a smaller form. The code is right today.
- Proposed improvement and benefit: activate `first` once more while the first send is held, then `second`, and expect `second` in both of the last two lists. A list that is built inside the lock shows the newest state in both. One line and one more value in the assertion:

  ```csharp
  var older = repositories.ActivateAsync(first);
  var between = repositories.ActivateAsync(first);
  var newer = repositories.ActivateAsync(second);
  ...
  Assert.Equal([second, second], hub.Delivered.TakeLast(2).Select(list => list.ActiveId));
  ```

- Behavior-preservation risks: none; only the test changes. It must also wait for `between`
- Evidence type: source observation
- Verification plan: move `List()` in front of `WaitAsync` for a trial. The test of today passes, and the new one must fail
- Relationship: ANALYSIS-062. Optional. It holds nothing back

## Re-verification

| Finding ID | Status | Evidence and regression checks |
| --- | --- | --- |
| ANALYSIS-061 | verified | "Folder and `.git` file" above. A missing main folder stays `missing` |
| ANALYSIS-062 | verified | All senders use one lock, and the list is built inside it. No deadlock. The cause of the run that read `ready` stays an inference; the ledger reports 20 of 20 in each engine after the fix, which I did not repeat |

## Assessment and limitations

- Highest-value recommendation: none is needed before the merge. ANALYSIS-071 is a small extra for the test.
- Missing measurements or unavailable environments: no suite, no browser, no Mac. The trial of the stalled connection ran on Windows only, with a small server and not with the app.
- The trial and its files are in a scratch folder outside the repository. No process of mine is left.
- Unexpected artifact mutations: none
