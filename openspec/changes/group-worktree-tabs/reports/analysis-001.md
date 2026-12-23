# Analysis report: group-worktree-tabs / 001

Result: 2 warnings, 8 suggestions, no critical finding. The design is followed. Most findings remove code. `docs/architecture.md` describes what the code does now, so task 4.1 passes.

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.357 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-23T13:03Z
- Change root / assignment: `openspec/changes/group-worktree-tabs` / analysis-001, final review
- Task and requirement references: tasks 1.1-4.1 and 4.2, [design](../design.md), [specs](../specs/)
- Scope and relevant neighboring paths: the diff `be0992e..HEAD` in `src`, `tests`, `ui/src`, `ui/e2e`, `docs/architecture.md`; also `OpenRepository`, `GitClient`, `ProcessRunner`, `RepositoryOpener`, `with-mascot.ts`
- Baseline commit: `be0992e`
- Implementation identity (before): `head=3290be0 baseline=be0992e files=60 diff=58b57776d45f untracked=0/e3b0c44298fc`; tracked diff SHA-256 `58b57776d45f6fb13731e33a23c57708fbe7e131badb8ccced29e77a84c6449d`
- Before/after identity: the same summary line after the analysis. No unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Races, locks, endless waits | Read `RepositoryManager`, `RepositoryTab`, `OpenRepository`; probe C | See below | ANALYSIS-002. No lock cycle found. |
| Cost at start and of the sidebar read | Probe A | See below | ANALYSIS-001, ANALYSIS-006 |
| Cost of a pushed tab list | Read; probe A for the size | 7,475 bytes for 15 tabs. Sent only when a number, a state or the list changes. | No finding. The cost in the interface was read, not measured. |
| `EndIfRemovedAsync` before each endpoint | Read; probe B | One `File.Exists`, one small read, one `Directory.Exists` for a linked worktree. Nothing for a main worktree. | The cost is fine by reading (not measured). For the place, see ANALYSIS-005. |
| Owner of grouping and order | Read `TabGroups`, `tab-order.ts` | The server groups, names and orders. The interface only computes which order to ask for. | No finding |
| Path comparison | Read `RepositoryPath`, `TabGroups.Key`, `same-path.ts` | The server has one rule; `TabGroups.Key` derives its case rule from it. | ANALYSIS-004 for the interface |
| Repeated tests | Read all changed tests | | ANALYSIS-010 |
| Task 4.1 | Compared each changed paragraph with the code | | Passes |

Not run: test suites, build, format, macOS. QA owns the suites.

**The probe.** A script started a copy of the Release build of this target with `--no-window`, a disposable data folder and repositories that it created. It went through `scripts/quiet.ps1`, so the times are for half of the processors at low priority. `GIT_TRACE2_EVENT` recorded each git process. The copy and the repositories are deleted and no process is left.

- **A.** Main and 14 linked worktrees of one repository (2,000 commits, 3,000 files) as remembered tabs. The probe sent the requests that the interface sends at start. Three runs.
- **B.** A folder inside a main worktree whose `.git` file was deleted, with and without `GIT_CEILING_DIRECTORIES`.
- **C.** A repository with 150,000 commits as the active tab, and a changed worktree in the background. The first graph request was cancelled at 14 different times, then sent again.

**Pushes with 15 tabs.** A tab checks at most once for each quiet period (300 ms) or each 2 s, and an edit of a file that is already counted pushes nothing. A push replaces the tab objects. The bar tracks by ID, `loadActive` does not run, the bar does not scroll, and the command list is computed only while the panel is open.

## Findings

### ANALYSIS-001: The sidebar read runs `git status` for every open tab at start, and the interface ignores the answers

- Severity: warning
- Related task / requirement: 1.4, 1.5; design decisions 5 and 6
- Locations: `src/ZeusApps.Git.Server/Repositories/RepositoryManager.cs:471`; `ui/src/app/layout/sidebar/sidebar.ts:42-43`
- Observation: `ReadWorktreeChangesAsync` uses a tab's number only when it is known. After a start the numbers are unknown, so it runs `git status` in each open tab's worktree, up to four at a time. The background worker checks the same worktrees at the same moment. The sidebar never uses the extra answers: for a worktree with a tab it shows `tab.changedFiles`, also when that is null. This breaks "one tab at a time" of decision 5.
- Measured (probe A): 31 `git status` runs after the start for 15 tabs. 14 of them are this duplicate. The request took 3.4 to 4.6 s. The same request with known numbers took 0.13 to 0.20 s and ran no `git status`.
- Proposed improvement and benefit: when a worktree has a tab, return the tab's number, also when it is null. This is one changed condition. It removes one `git status` for each open tab at the busiest moment.
- Behavior-preservation risks: none in the interface. `WorktreeTabsTests.The_changes_of_the_worktrees_are_read...` expects a number for the open tab before its first check; that assertion must change. The sentence "the tab's number where it has one" in `docs/architecture.md` changes too.
- Evidence type: measured result
- Verification / measurement plan: count `git status` in a trace after a start; expect about 17 for 15 tabs.
- Relationship: none

### ANALYSIS-002: The worker for the marks can wait without end, and its wait can be replaced by the read itself

- Severity: warning
- Related task / requirement: 1.4; "Mark for uncommitted changes", scenario "After a start"
- Locations: `RepositoryManager.cs:74, 522-537, 560, 595, 641`; `RepositoryTab.cs:96-100, 229-239`
- Observation: the worker waits until the active tab is `Loaded`. `GetSnapshotAsync` sets `Loaded` only when the request was not cancelled. If the request ends after git finished but before the method returns, the snapshot is stored and `Loaded` stays false. Every later request returns the stored snapshot early, so `Loaded` never becomes true. No other tab gets its first mark until the user switches to another tab. A page reload late in the first read does this.
- Measured (probe C): the first read took 2.6 s. The cancel at 2,052 ms left the stored snapshot (the next request took 13 ms), and the other tab still had no number after 4 s. All 13 other times gave the number. The window is short, so this is rare.
- Proposed improvement and benefit: let the worker read the active tab itself: `await active.GetSnapshotAsync(stopped.Token)`, with a failure logged and passed over. The interface's request shares that read through the tab's `loading` lock. This removes `Loaded`, `LoadEnded`, `moved`, `Moved()` and the inner loop, about 30 lines, and the endless wait with them. The smallest fix without that is to set `Loaded` whenever a snapshot is stored.
- Behavior-preservation risks: the active tab's history is then read also when no interface asks for it. `docs/architecture.md` ("reads its history when the interface first asks") and the two tests about the first numbers must follow. A read that the worker started goes on when that tab closes.
- Evidence type: measured result
- Verification / measurement plan: the existing test for the numbers after a start. No new test is asked for.
- Relationship: none

### ANALYSIS-003: `keepWorktreeChanges` copies a number where a new read is simpler and correct

- Severity: suggestion
- Related task / requirement: 3.1
- Locations: `ui/src/app/state/with-references.ts:120-127`; `ui/src/app/state/app.store.ts:210`; `with-references-and-search.spec.ts:65-66`
- Observation: when a tab closes, this method rewrites the stored numbers of all repositories to keep the tab's last number. That number is then old until the next read, which the ledger records as a known limitation.
- Proposed improvement and benefit: remove the method. When a tab closed, call `loadWorktreeChanges` for the active tab at the end of `applyTabList`. This removes about 8 lines and a test part, and the limitation goes away.
- Behavior-preservation risks: the row can show the number of the last read for a moment. A close costs one `git worktree list` and one `git status` for each worktree without a tab.
- Evidence type: source observation
- Verification / measurement plan: `sidebar.spec.ts` already checks the mark after a close.
- Relationship: best done with ANALYSIS-001

### ANALYSIS-004: The sidebar finds a worktree's tab in two ways, and `samePath` handles a difference that does not occur

- Severity: suggestion
- Related task / requirement: 3.1
- Locations: `ui/src/app/layout/sidebar/sidebar.ts:41-42`; `ui/src/app/core/same-path.ts`
- Observation: the lookup tries the tab ID and then the path. The path alone finds the tab in both cases, because one worktree has at most one tab. Both paths come from `RepositoryPath.Normalize`, so they have the same separators and no separator at the end. The comment that git and the system write them differently is not true for these values.
- Proposed improvement and benefit: look up by path only, and compare the two paths ignoring case. After ANALYSIS-003 this is the only use, so the file can go.
- Behavior-preservation risks: none found.
- Evidence type: source observation
- Verification / measurement plan: `sidebar.spec.ts`
- Relationship: after ANALYSIS-003

### ANALYSIS-005: One git setting can keep git out of the repository around a leftover folder

- Severity: suggestion
- Related task / requirement: 1.3; design decision 4
- Locations: `RepositoryTab.cs:370-374`; `RepositoryManager.cs:479-480`; `RepositoryEndpoints.cs:288-289`; `src/ZeusApps.Git.Core/Repositories/GitClient.cs`
- Observation: several checks look at the `.git` file just before or after git runs. They leave a gap. The endpoint checks before the write waits in the repository's queue, and a fetch in another tab can hold that queue for minutes. If a removal stops halfway in that time, the write runs in the repository around the folder.
- Measured (probe B): in such a folder `git rev-parse --show-toplevel` answers with the main worktree. With `GIT_CEILING_DIRECTORIES` set to the folder's parent, it and `git add -A` fail with "not a git repository". A live worktree in the same place still works.
- Proposed improvement and benefit: set the variable to the parent of the working folder for every git call of an opened repository, but not for the call that identifies a folder. Then the check after the reads and the `HasGitEntry` test before the sidebar's `git status` can go. Keep the check in `WithTab`: it gives the clear "removed" answer.
- Behavior-preservation risks: hooks inherit the variable. It blocks only the search upward from below that parent. Try a repository with a hook and a tab opened from a subfolder.
- Evidence type: the git behavior is measured; the gap in the queue is a source observation
- Verification / measurement plan: the existing tests for removed and leftover folders.
- Relationship: the check before every endpoint is an accepted deviation; this finding is about its place, not about its existence

### ANALYSIS-006: The start runs `git worktree list` once for each linked worktree, one after the other

- Severity: suggestion
- Related task / requirement: 1.1
- Locations: `RepositoryManager.cs:156, 215, 563-582`
- Observation: `ReadHomeAsync` asks git for the main worktree for each linked tab, although all tabs of a repository have the same answer. `RestoreAsync` runs before the window gets its address.
- Measured (probe A, runs 2 and 3): 14 calls of 67 to 119 ms each, about 1.2 s of a start of 6.0 to 6.3 s.
- Proposed improvement and benefit: take the `Home` of an open tab with the same common folder first. With Main open this needs no call; otherwise one for each repository. It adds about 3 lines, so weigh it against the measured gain.
- Behavior-preservation risks: a tab opened after the main worktree was moved gets the old place, as the tabs that are already open do.
- Evidence type: measured result
- Verification / measurement plan: count `worktree list` in a trace of a start.
- Relationship: none

### ANALYSIS-007: The rule for tabs with the same folder name exists twice

- Severity: suggestion
- Related task / requirement: 2.1, 2.5; "Repository tabs"
- Locations: `ui/src/app/layout/tab-bar/tab-bar.ts:78-90`; `ui/src/app/layout/overlays/actions.ts:309`
- Observation: the tab bar and the command panel each compute which plain tabs share a folder name. This change had to add "not in a group" to both.
- Proposed improvement and benefit: one computed set of these tabs in `withRepositories`, used by both. About 8 lines less.
- Behavior-preservation risks: small; both compare in lower case.
- Evidence type: source observation
- Verification / measurement plan: the existing unit tests of both
- Relationship: none

### ANALYSIS-008: Three methods repeat how a tab stops being ready

- Severity: suggestion
- Related task / requirement: 1.3
- Locations: `RepositoryTab.cs:131-149, 165-171`
- Observation: `MarkMissing`, `MarkError` and `EndIfRemovedAsync` each stop the watcher and clear the repository, the number and the refresh error. This change had to add `ChangedFiles = null` to each.
- Proposed improvement and benefit: one private method that takes the state, the message and what is left of the worktree. About 10 lines less, and a later field is cleared in one place.
- Behavior-preservation risks: none found.
- Evidence type: source observation
- Verification / measurement plan: the existing tests
- Relationship: none

### ANALYSIS-009: `open-main` has its own error path for a case that the interface does not show

- Severity: suggestion
- Related task / requirement: 2.4
- Locations: `RepositoryManager.cs:375-378`; `RepositoryEndpoints.cs:141-152`; `ui/src/app/state/with-repositories.ts:86-92`
- Observation: for a tab that is not removed, the manager throws, the endpoint catches and answers 409, and the interface only writes the error to the console. The other refusal of the same method is a normal `Refused` outcome, which the interface shows.
- Proposed improvement and benefit: return `Refused` here too. The `try` and `catch` go, about 8 lines, and the user would see the reason.
- Behavior-preservation risks: the test that expects 409 changes to the outcome.
- Evidence type: source observation
- Verification / measurement plan: `Opening_the_main_worktree_from_a_removed_tab_closes_that_tab`
- Relationship: none

### ANALYSIS-010: Some behaviors are tested again in a second layer

- Severity: suggestion
- Related task / requirement: 2.2, 2.5, 3.2; the profile's rule "one test per behavior"
- Locations and observation:
  - Checkout routes: `actions.spec.ts:270` covers the panel and the menus. `branches.spec.ts:386-403` runs the same routes again in the browser, five of its eight.
  - Moves by keyboard: `tab-order.spec.ts` covers each step and edge. `repository-tabs.spec.ts:549` repeats six moves.
  - Names of a tab in a group: `tab-name.spec.ts`, `actions.spec.ts:249` and the first browser test of "worktree tabs".
- Proposed improvement and benefit: keep the unit tests. In the browser keep the routes with no unit test (double-click in the sidebar, the graph label, the commit dot), one move inside a group and one move of the group. The slow suite gets shorter.
- Behavior-preservation risks: less proof that each menu entry works in a real browser.
- Evidence type: source observation
- Verification / measurement plan: run the changed specs.
- Relationship: none

## Re-verification

None. This is the first analysis.

## Assessment and limitations

- Fix ANALYSIS-001 first: it is one condition and has the largest measured effect. ANALYSIS-002 removes the most code.
- The other findings are optional. None blocks the user's trial.
- Checked with no finding: a close during a queued check, an open during a removal, two endpoints that find a removal at once, and the order of the wait and its signal in the worker. The remaining overlaps are microseconds long and correct themselves at the next check.
- The times come from one computer under the quiet limits, with small repositories. Use them to compare, not as absolute values.
- Not measured: the drawing time of a pushed list, memory, macOS.
- No unexpected writes. Triage belongs to the orchestrator.
