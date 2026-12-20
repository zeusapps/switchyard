# Findings: sync-and-manage-branches

## Current orchestrator

- Client: Claude Code, PM session of 2026-12-20. Since: 2026-12-20. Previous owner: none.

## Gates

- Gate A: on 2026-12-20 the user asked for step 8 to be built overnight and chose that the PM approves its plan in their place ("Night of 2026-12-20" in the roadmap), for all of step 8. The PM approved the plan after `openspec validate --strict` passed. The choices the user would notice are listed below for the morning.
- Gate B: open.

## Choices made in the user's place

The trial script repeats these so that the user can reverse any of them.

1. **Pull only fast-forwards.** A diverged branch gets a message and nothing changes; merge or rebase on pull comes with step 10, together with conflicts, continue and abort. The user's `pull.rebase` and `pull.ff` settings are not used by the app's Pull.
2. **Fetch fetches every remote and prunes** remote branches that are gone. No automatic fetch in the background.
3. **A toolbar above the graph** with Fetch, Pull, Push, Branch, Stash and Pop, with the behind and ahead counts on Pull and Push.
4. **A new branch is checked out by default** (a check box in the prompt).
5. **Double-click checks out** a branch in the sidebar and on graph labels; a single click still selects its commit.
6. **Stash includes untracked files.** Pop returns staged changes as unstaged, git's default.
7. **First push** sets the upstream to the same name on the only remote, or asks for the remote when there are several.
8. **Network work holds the repository's write queue**, so staging during a push waits for it and says so.
9. **Deleting a merged branch asks nothing**; deleting an unmerged one asks and names the commits. Deleting a tag always asks.
10. **Included beyond the roadmap line:** delete a branch on its remote, and push a tag. **Left out:** detached check out of a commit, setting an upstream by hand, deleting a tag on a remote.

## Assignments and reservations

| Assignment | Role | Client | Model | Scope | Report | IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default (resolved claude-sonnet-5-5) | Tasks 1.1–1.5, 2.1–2.5 (Core, Server, .NET tests) at baseline `b9ec5c6`; local bare remotes only, isolated git config, below-normal priority | inline handoff | none | Received: Release build 0 warnings, .NET 627/627, format of changed files, all on Windows; target `head=b9ec5c6 files=23 diff=cb573a448a2a untracked=17/b03d59005360` (the PM re-ran the identity and it matches) |
| QA 1 | QA | Claude Code | none: role default (resolved claude-sonnet-5-5) | Milestone review of groups 1–2 (paths `src`, `tests`) | `qa-001.md` | QA-001–040 (004–040 unused) | Received; identity matched before and after; Release build, .NET 627/627 and about 90 probes with real git on Windows; format verification exited 0 with a warning that references did not load; hygiene clean |
| Build 3 | Developer | Claude Code | none: role default (resolved claude-sonnet-5-5) | Fix round 1 (backend): PM-001–004, ANALYSIS-001, 005, 006, QA-001–003; paths `src`, `tests` | inline handoff | none | Received: Release build 0 warnings, .NET 647/647, format verification clean, on Windows; target `head=b9ec5c6 files=25 diff=b348679712a3 untracked=17/fa5ff00a7932` (the PM re-ran the identity and it matches). New network kind `prepareForcePush`; `SyncFinished` gains `lostCount` and `lostSubjects` |
| QA 2 | QA | Claude Code | none: role default (resolved claude-sonnet-5-5) | Fix recheck of PM-001–004, QA-001–003 and regression of groups 1–2 | `qa-002.md` | QA-041–060 (all unused) | Received; identity matched before and after; Release build 0 warnings, .NET 647/647, format verification clean without the earlier warning, seven probes with real git, all on Windows |
| Analysis 2 | Code analyzer | Claude Code | none: role default (resolved claude-opus-5-5) | Fix recheck of ANALYSIS-001, 005, 006 and the new structure | `analysis-002.md` | ANALYSIS-041–060 (all unused) | Received; identity matched before and after; no build run (QA 2 used the folders) |
| Analysis 1 | Code analyzer | Claude Code | none: role default (resolved claude-opus-5-5) | Milestone review of groups 1–2 (paths `src`, `tests`) | `analysis-001.md` | ANALYSIS-001–040 (009–040 unused) | Received; identity matched before and after; build and tests not run because QA 1 used the same build folders |
| Build 2 | Developer | Claude Code | none: role default (resolved claude-sonnet-5-5) | Tasks 3.1–3.3, 4.1–4.3 (paths `ui`) and ANALYSIS-002 | inline handoff | none | Received: interface 790/790, type check and build; browser specs in Edge (branches 22, remote-sync and overlays 38, sync-mascot 9, screenshots 2; earlier regression run of mascot, sidebar, commit-graph, layout and commit specs) and in WebKit for Windows (51); on Windows; target `head=b9ec5c6 files=46 diff=c26836c8b63b untracked=20/ca2794015f00` for `ui` (the PM re-ran the identity and it matches). The PM looked at the toolbar, prompt, progress, rejected notice and force-push question screenshots |
| Build 4 | Developer | Claude Code | none: role default (resolved claude-sonnet-5-5) | The two Analysis 2 leftovers (ANALYSIS-001, 005); paths `src`, `tests` | inline handoff | none | Received: Release build 0 warnings, .NET 649/649, format clean, on Windows; whole target `head=b9ec5c6 files=72 diff=38af1c9082fa untracked=37/3396668aac9f` for `src tests ui` (the PM re-ran the identity and it matches) |
| QA 3 | QA | Claude Code | none: role default (resolved claude-sonnet-5-5) | Milestone review of the whole change (focus groups 3–4), full browser suite once, recheck of the Build 4 leftovers | `qa-003.md` | QA-061–100 (065–100 unused) | Received; identity matched before and after; on Windows: Release build 0 warnings, .NET 649/649, format clean, interface 790/790, full browser suite in Edge 469 passed, 78 skipped, 0 failed, this step's specs in WebKit for Windows 69 passed, 2 skipped; hygiene clean; 69 screenshots; the crate one-shot recorded and looked at. Left the disposable folder `D:\qa3tmp`, whose removal the safety check blocked |
| Build 5 | Developer | Claude Code | none: role default (resolved claude-sonnet-5-5) | Final fix round: ANALYSIS-002 (reopened), 061–065, QA-061–064, PM-005; task 5.2 docs | inline handoff | none | Received: interface 793/793, type check, Release build 0 warnings; browser specs in Edge (branches, remote-sync, sync-mascot, overlays, layout: 76 passed, 2 skipped) and WebKit for Windows (70 passed, 2 skipped); on Windows; target `head=b9ec5c6 files=76 diff=d2a06b8f22a5 untracked=37/d3c775f7d9e9` for `src tests ui docs README.md` (the PM re-ran the identity and it matches). The README's claim about a passphrase key outside the agent is unprobed |
| QA 4 | QA | Claude Code | none: role default (resolved claude-sonnet-5-5) | Final completion review: rechecks of the final round, scenario map, full browser suite once, hygiene for the commit | `qa-004.md` | QA-101–130 (102–130 unused) | Received; identity matched before and after; on Windows: Release build 0 warnings, .NET 649/649, format clean, interface 793/793, full browser suite in Edge 470 passed, 78 skipped, 0 failed, this step's specs in WebKit for Windows 76 passed, 2 skipped; every scenario of the seven deltas mapped to evidence; hygiene passed (four own pictures with a home path retaken before the report) |
| Build 6 | Developer | Claude Code | none: role default (resolved claude-sonnet-5-5) | Docs round: ANALYSIS-101–103 and QA-101; `README.md`, `docs/architecture.md` | inline handoff | none | Received: both files strict UTF-8; target `head=b9ec5c6 files=76 diff=d9def4ff103e untracked=37/d3c775f7d9e9` (the PM re-ran the identity and it matches) |
| QA 5 | QA | Claude Code | none: role default (resolved claude-sonnet-5-5) | Light docs review of Build 6 and hygiene of the PM's newer files | `qa-005.md` | QA-131–140 (all unused) | Received; identity matched before and after; UTF-8 and hygiene passed |
| Analysis 4 | Code analyzer | Claude Code | none: role default (resolved claude-opus-5-5) | Final completion analysis: structural rechecks, documentation against the code | `analysis-004.md` | ANALYSIS-101–130 (104–130 unused) | Received; identity matched before and after; no build run (QA 4 used the folders) |
| Analysis 3 | Code analyzer | Claude Code | none: role default (resolved claude-opus-5-5) | Milestone analysis (focus `ui`), recheck of the Build 4 leftovers and ANALYSIS-002 | `analysis-003.md` | ANALYSIS-061–100 (066–100 unused) | Received; identity matched before and after; no build run (QA 3 used the folders) |

## Summary

| ID | Source | Task, requirement | Severity | Valid | Status | Fix | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PM-001 | Build 1 handoff, QA 1 note | 2.3, 4.2; Rejected push and force push | warning | Yes: after a "fetch first" rejection, and after a rejected first push (no remote-tracking branch), the lease is stale or empty, so Force push is always refused | verified | Fix round 1: a network kind `prepareForcePush` fetches the one branch and returns its hash and the commits the remote would lose; the question uses them and the hash is the lease | QA 2 |
| PM-002 | Build 1 handoff | 2.4; Delete a branch on its remote | suggestion | Yes: delete on a remote has no lease, so a branch someone pushed to since the last fetch is deleted with their commits | verified | PM decision: `--force-with-lease=refs/heads/<b>:<hash>` with the remote-tracking hash the user saw | QA 2 |
| PM-003 | Build 1 handoff | 2.3; Pull | suggestion | Yes: `merge.autoStash` in the user's configuration would stash and pop around the fast-forward, which the plan rules out (the app never stashes on its own) | verified | PM decision: `git merge --ff-only --no-autostash` | QA 2 |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 2.2; Progress and cancel | warning | Yes: network work holds the tab's lock, so every `/check` of that tab hangs until git ends; held checks and queued writes may use up the browser's connections so Cancel cannot reach the server (hypothesis); shutdown waits on them | verified | Fix round: a check answers at once while that tab's write runs; at most one waiting check per tab; cancel network work when the app starts stopping | Analysis 2 |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 4.1 | suggestion | Yes: `SyncFinished` can arrive before the 202, and names only the starting tab | verified | Passed to Build 2 (interface matching by tab, `GET sync` for other worktree tabs) | Analysis 4 (structure); QA 4 for behaviour |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 5.2 | suggestion | Yes: the hash guard runs just before git, so another program can change the reference in between | deferred | Known limitation in `docs/architecture.md` (task 5.2) | Final review |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 2.2 | suggestion | Partly: about 45 lines of operation bookkeeping repeat `DraftManager`'s | deferred | Follow-up; extract only if a later change touches both | Recorded |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 2.3 | suggestion | Yes: an unread field, a split argument list, triple redaction, an unneeded `git remote` | verified | Fix round (same file as PM-001–003) | Analysis 2 |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.2, 2.3 | suggestion | Yes: a doubled hash check and doubled reads of remotes and upstream | verified | Fix round, if it stays small | Analysis 2 |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 2.5 | suggestion | Yes, informational: git 2.51 strips user info itself, so the sign-in test's assertions do not prove the redactor; the redactor is proved by its own tests and the hook test | deferred | No change | Recorded |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 5.2 | suggestion | Hypothesis, macOS: started from a Terminal, `ssh` asks in that terminal and waits; Cancel ends it | deferred | macOS checklist line (task 5.2) | Tester |
| QA-001 | [QA 1](qa-001.md) | 2.3; Push (Pre-push hook fails) | warning | Yes: a failing pre-push hook's standard output is dropped, so the user sees only "failed to push" | verified | Fix round 1 | QA 2 |
| QA-002 | [QA 1](qa-001.md) | 1.2; Rename a branch | suggestion | Yes, taken: a rename that changes only the letter case fails on Windows | verified | Fix round 1: `-M` only for a case-only rename | QA 2 |
| QA-003 | [QA 1](qa-001.md) | 2.1 | suggestion | Yes, taken: a failure message starts with git's "Delta compression" line | verified | Fix round 1 | QA 2 |
| PM-004 | QA 1 note | 2.2; Progress and cancel | warning | Yes: a cancel that arrives after git already succeeded is reported as cancelled, so a push that happened looks as if it did not | verified | Fix round 1: report the real outcome unless the process was ended by the cancel | QA 2 |
| ANALYSIS-061 | [Analysis 3](analysis-003.md) | 4.1; Progress and cancel | suggestion | Yes, taken: a cancel clicked before the 202 is never sent when progress arrived first | verified | Final fix round | Analysis 4 (structure); QA 4 for behaviour |
| ANALYSIS-062 | [Analysis 3](analysis-003.md) | 4.2; Rejected push and force push | suggestion | Yes, taken: the force-push question is lost when another overlay is open, and the notice is already gone | verified | Final fix round: wait for the overlay to close | Analysis 4 (structure); QA 4 for behaviour |
| ANALYSIS-063 | [Analysis 3](analysis-003.md) | 3.2 | suggestion | Yes, taken: quick writes handle a refusal they can never get | verified | Final fix round: remove it; share small helpers with `withWrites` only if small | Analysis 4 (structure); QA 4 for behaviour |
| ANALYSIS-064 | [Analysis 3](analysis-003.md) | 4.1 | suggestion | Plausible, not measured: the toolbar state is a new object on every progress message, so the toolbar and the command panel list rebuild up to ten times a second | verified | Final fix round: compare by value | Analysis 4 (structure); QA 4 for behaviour |
| ANALYSIS-065 | [Analysis 3](analysis-003.md) | 4.1 | suggestion | Yes, taken: two browser tests repeat unit-tested rules, one with an 8 s sleep | verified | Final fix round: cover the sign-in hint with a unit test on fake timers and drop both browser tests | Analysis 4 (structure); QA 4 for behaviour |
| QA-061 | [QA 3](qa-003.md) | 4.1; Progress and cancel | warning | Yes, the PM looked at the screenshot: the status bar does not shrink, so with progress, the sign-in hint and the outside-change notice it widens the window and pushes the top bar and details panel past the right edge (1280 px; also at 800 px without the notice) | verified | Final fix round | QA 4 |
| QA-062 | [QA 3](qa-003.md) | 3.1 | suggestion | Yes, taken: Enter within about 200 ms of typing is ignored while the name is checked | verified | Final fix round: Enter waits for the check and confirms when it is valid | QA 4 |
| QA-063 | [QA 3](qa-003.md) | 3.1, 4.1 | suggestion | Yes, taken: Enter on the remote choice does not confirm | verified | Final fix round | QA 4 |
| QA-064 | [QA 3](qa-003.md) | 4.2 | suggestion | Yes, taken: cancelling the force-push question removes the rejected notice with Pull and Force push | verified | Final fix round: the notice stays until acted on or dismissed | QA 4 |
| ANALYSIS-101 | [Analysis 4](analysis-004.md) | 5.2 | suggestion | Yes: the README and the architecture notes say a locked SSH key waits in the starting terminal without saying that this is macOS only | verified | Docs round: add "on macOS" | QA 5 |
| ANALYSIS-102 | [Analysis 4](analysis-004.md) | 5.2 | suggestion | Yes: one invalid byte instead of "…" in `docs/architecture.md` | verified | Docs round | QA 5 |
| ANALYSIS-103 | [Analysis 4](analysis-004.md) | 5.2 | suggestion | Yes: the store list, the `core/` line and the quick-write answer line disagree with the code | verified | Docs round | QA 5 |
| QA-101 | [QA 4](qa-004.md) | 5.2 | suggestion | Yes, duplicate of ANALYSIS-102 | verified | Docs round | QA 5 |
| PM-005 | The PM's look at the screenshots | 4.2; Rejected push and force push | suggestion | Yes: the force-push question says "Anyone who has them keeps no branch that holds them", which reads as nonsense | verified | Final fix round: say plainly that the remote branch will no longer hold these commits | QA 4 |

## Finding details and history

### Build 1 (2026-12-20)

Deviations accepted by the PM: `--exclude=<name>` without the prefix (measured); `branch -D` after the app's own reachability check in the same queue slot; the extra name refusals (`HEAD`, `@`, `@{`, control characters); `--cleanup=whitespace` for annotated tags; no fetch for an upstream on `.`; synchronous 409 refusals before 202 with the same checks again in the queue; a first fetch reports `done` because git creates `origin/HEAD`. Accepted limitation: on Windows a cancel cannot reach MSYS children whose parent has ended (seen only with `sleep` under a hook script in tests); real transports are direct Win32 processes; the wait for output pipes after a kill is bounded at 2 s. The sign-in hint after five seconds without progress is built in the interface from the last progress time.

### Analysis 2 (2026-12-20)

[Analysis 2](analysis-002.md) verified ANALYSIS-001, 005 and 006 and found no lock cycle or regression in the PM-001 and PM-004 structure. Two optional leftovers under the existing IDs, both taken by the PM for the next backend round because each is a few lines: raise the writing counter right after the queue wait, so a check during a write that waited for a watcher check does not wait behind the network work (ANALYSIS-001); return the head state from `ReadBranchAsync` instead of reading `HEAD` twice (ANALYSIS-005).

### QA 2 (2026-12-20)

[QA 2](qa-002.md) verified PM-001 to PM-004 and QA-001 to QA-003 with real git on Windows; PM-004 through the suite's simulated race, because it cannot be timed live. The format warning of QA 1 did not recur without a concurrent build. Groups 1 and 2 are built and reviewed; the two Analysis 2 leftovers ride with the next backend round.

### Analysis 3 (2026-12-20)

[Analysis 3](analysis-003.md) verified the Build 4 leftovers of ANALYSIS-001 and ANALYSIS-005 (their rows stay verified) and half of ANALYSIS-002; the other half is reopened as a warning and goes into the final fix round with ANALYSIS-061 to 065 and PM-005. The composite store feature is sound and must be listed in `docs/architecture.md` (task 5.2).

### QA 3 (2026-12-20)

[QA 3](qa-003.md) found the interface clear and pleasant in both themes apart from QA-061 to QA-064, and saw no regression from the Build 4 leftovers. Its probe of two worktree tabs did not hit the adoption path of ANALYSIS-002 that Analysis 3 found by reading; the fix round covers it with a test. The PM looked at the status bar screenshot at 1280 px (the version and the theme buttons are cut off) and the crate contact sheets (clear).

### Analysis 4 (2026-12-20)

[Analysis 4](analysis-004.md) verified the structure of ANALYSIS-002 and 061 to 065, found no regression from the status bar and prompt fixes, and corrected Analysis 3 on one point: Cancel works in an adopted tab, because the server matches by operation. Three documentation findings go to a short docs round after QA 4, so that QA 4's target stays stable.

### QA 4 (2026-12-20)

[QA 4](qa-004.md) verified QA-061 to 064, PM-005, and the behaviour of ANALYSIS-002, 061 and 062 by probes in the real backend, with no functional regression from ANALYSIS-063 to 065. Every scenario of the seven spec deltas has evidence; the weakest are a branch checked out in another worktree (.NET test only), a tag push without a remote (unit test), and sign-in (a closed-input fake, no real credential helper). At 800 px the status bar texts are cut short but the layout holds, with the full text on hover; not a finding.

## Completion assessment (2026-12-20)

- Every task of groups 1 to 4 and tasks 5.1 and 5.2 are done. Every scenario of the seven spec deltas has evidence (QA 4's map). The PM looked at the screenshots of the toolbar, prompt, progress, rejected notice, force-push question, status bar at 1280 and 800 px, and the crate one-shot.
- All findings are verified or deferred with a reason: ANALYSIS-003 (documented limitation), ANALYSIS-004 (follow-up), ANALYSIS-007 (no change), ANALYSIS-008 (macOS checklist).
- Checked on Windows only. Not verified: macOS (the Mac items are on the macOS checklist for the tester), a real credential helper's sign-in window, SSH with a passphrase key, and a real window trial by the user.
- Commit `be585f0` on `change/sync-and-manage-branches`; nothing pushed, no Validate run (GitHub builds stay off by the user's decision of 2026-12-16).
- Trial package `switchyard-0.1.0-be585f0-win-x64` built by the PM from the change commit with `scripts/build.ps1` at below-normal priority, with a clean tree; smoke test passed on Windows. Trial script: [trial-script.md](trial-script.md).
