Ledger format: 1

# Ledger: create-worktrees

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-25T02:32Z
- Stage: 3. Review, recheck of fix round 1
- Target: the commit "Step 9c: fixes after the reviews", the same files as head=56acc26 baseline=e52d7ed files=42 diff=cdfa3d068fc0 untracked=2/b826d7cc92f3
- Waiting for the user: nothing until gate B
- Next: triage of the rechecks, then the trial package

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-24T21:31Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-24T21:31Z | Gate A: approved the plan. A ticket ID or any short name; always fetch first; the new tab opens at once; links of other worktrees on offer, off the first time and remembered; links shown in All files | Scope of this change |
| 2026-12-24T21:31Z | The work on this change is unattended, overnight. Limits: its own branch, only throwaway repositories, and no push, merge or release of this change before the user agrees | The PM decides routine choices and lists them at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: New worktree from here on a branch starts with its name in the field, so Enter opens that branch and typing starts a new one (other option: always ask for a new name) | To be shown at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: a name that exists as a branch opens that branch, and the window says so (other option: refuse it as in the create-branch prompt) | To be shown at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: files behind a link that git does not ignore stay in the list of changes, because staging would take them; the window warns beside such a link (other option: hide them) | To be shown at gate B |
| 2026-12-24T21:31Z | Chosen by the PM: a start from a commit or a local branch does not fetch, because a fetch cannot change it (other option: fetch there too) | To be shown at gate B |
| 2026-12-25T00:20Z | Chosen by the PM, after the build: in All files a folder link does not open its content; its menu opens the target (other option: browse into it) | To be shown at gate B |
| 2026-12-25T00:20Z | Chosen by the PM, after the build: Create stays off after a failed fetch until the user tries again or goes on with the last known state | To be shown at gate B |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Groups 1 and 2: tasks 1.1-2.4, 3.1 | the commit "Step 9c: build starts" | 2026-12-24T22:04Z | 2026-12-25T00:20Z | done; head=2f6df3a baseline=e52d7ed files=40 diff=52c11b6d7bff untracked=15/8b9d52ee7d5c | inline handoff, `screenshots/step9c-*` | none |
| qa-001 | QA | Claude Code / role default | none | The finished change, with the full browser suite once | the commit "Step 9c: worktrees are created" | 2026-12-25T00:20Z | 2026-12-25T01:31Z | done: 0 critical, 2 warnings, 3 suggestions | `reports/qa-001.md` | QA-001 to QA-005 used |
| analysis-001 | Code analyzer | Claude Code / role default | none | The finished change | the commit "Step 9c: worktrees are created" | 2026-12-25T00:20Z | 2026-12-25T01:31Z | done: 0 critical, 4 warnings, 4 suggestions | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-008 used |
| Fix 1 | Developer | Claude Code / role default | none | QA-001 to QA-004, ANALYSIS-002, ANALYSIS-004 to ANALYSIS-006 | the commit "Step 9c: reviews are in" | 2026-12-25T01:31Z | 2026-12-25T02:32Z | done; head=56acc26 baseline=e52d7ed files=42 diff=cdfa3d068fc0 untracked=2/b826d7cc92f3 | inline handoff, six new pictures | none |
| qa-002 | QA | Claude Code / role default | none | Recheck of QA-001 to QA-004 and what the fixes touch | the commit "Step 9c: fixes after the reviews" | 2026-12-25T02:32Z |  | running | `reports/qa-002.md` | QA-031 to QA-050 |
| analysis-002 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-002 and ANALYSIS-004 to ANALYSIS-006 and the fix diff | the commit "Step 9c: fixes after the reviews" | 2026-12-25T02:32Z |  | running | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-050 |

## Findings

Open 8 · deferred 3 · verified 0 · dismissed 0 · duplicate 2

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | qa-001 | Nothing left after a failure: a folder below a link | warning | yes | fixed, recheck running | developer |  |
| QA-002 | qa-001 | Nothing left after a failure: a branch of another program | warning | yes | fixed, recheck running | developer |  |
| QA-003 | qa-001 | Fresh starting point: a remote that never answers | suggestion | no | fixed, recheck running | developer |  |
| QA-004 | qa-001 | Branch of the new worktree: held by a missing worktree | suggestion | no | fixed, recheck running | developer |  |
| QA-005 | qa-001 | Tasks 2.1-2.3: unit tests | suggestion | no | deferred | PM |  |
| ANALYSIS-001 | analysis-001 | Nothing left after a failure | warning | yes | duplicate of QA-002 | - |  |
| ANALYSIS-002 | analysis-001 | Fresh starting point: the shown commit | warning | yes | fixed, recheck running | developer |  |
| ANALYSIS-003 | analysis-001 | Nothing left after a failure | warning | no | duplicate of QA-001 | - |  |
| ANALYSIS-004 | analysis-001 | Reading the links is slow with many worktrees | warning | no | fixed, recheck running | developer |  |
| ANALYSIS-005 | analysis-001 | A message that disappears | suggestion | no | fixed, recheck running | developer |  |
| ANALYSIS-006 | analysis-001 | A waiting Enter after the name changed | suggestion | no | fixed, recheck running | developer |  |
| ANALYSIS-007 | analysis-001 | Server code copied from the removal | suggestion | no | deferred | PM |  |
| ANALYSIS-008 | analysis-001 | Size of the interface bundle | suggestion | no | deferred | PM |  |

## History

### 2026-12-24T21:31Z · Planned

- The PM probed git's creation of worktrees in throwaway repositories; the results are in `design.md`.
- The branch starts from the finished step 9a, whose hosted checks are still running.

### 2026-12-24T22:04Z · Build starts

- Step 9a is on `main` after its Windows checks passed; `main` is merged into this branch.

### 2026-12-25T00:20Z · Build 1 is back

- Tasks 1.1 to 2.4 and 3.1 are built. The developer reports 1175 .NET tests, 1001 interface unit tests and 12 browser specs in Edge and WebKit as passed. Ten WebKit tests failed while the computer was out of memory and passed when run again.
- The PM confirmed the target identity, read the server code and looked at the pictures.
- Not checked yet: the full browser suite, the real window, a real file manager, macOS, and a branch held by a worktree whose folder is missing.
- The interface bundle is 46 kB over its 1 MB warning; it was 15.5 kB over before this change.

### 2026-12-25T01:31Z · Triage 1

- Every scenario of both specs has evidence. The full browser suite passed 644 tests; 8 failed under load and passed when run again with one worker.
- The three blocking findings are fixed. The PM adds ANALYSIS-004, because the window is slow with many worktrees, and the small suggestions QA-003, QA-004, ANALYSIS-005 and ANALYSIS-006 in the same files.
- QA-005 is deferred: browser tests cover the window, and test coverage alone is no reason for a fix. ANALYSIS-007 waits for the next change of that code. ANALYSIS-008 has little effect, because the app loads from the same computer.

### 2026-12-25T02:32Z · Fix round 1 is back

- The developer reports 1177 .NET tests, 1004 interface unit tests and six browser specs in Edge and WebKit as passed. Two WebKit tests passed only when run again with one worker.
- With ten worktrees the name can be typed after about 1 to 2 seconds, before 3.5 to 5.6. From the first Enter to the new tab takes about 7 to 9 seconds, before 11 to 16. One run took 33 seconds with no known cause; QA looks at it.
- The PM read the diff, looked at the new pictures and brought `design.md` up to date with the fixes.
- Chosen by the PM: "Go on with the last known state" also cancels a running fetch, and the user then presses Create again. To be shown at gate B.
- Known limit: after a failed creation, an empty folder that another program made in the same moment can be removed. It holds nothing.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| QA-005 | Unit tests for the window and the link menu, with the next change of them | roadmap note of 9c, at the close |
| ANALYSIS-007 | One shared piece for the queue and tab locks of removal and creation | roadmap note of 9c, at the close |
| ANALYSIS-008 | Load the three worktree windows on demand | roadmap note of 9c, at the close |

## Completion

Not complete: planned.
