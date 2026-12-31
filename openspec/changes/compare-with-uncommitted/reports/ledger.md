Ledger format: 1

# Ledger: compare-with-uncommitted

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-31 23:18
- Stage: 5 Accept, gate B
- Target: `734f72d`; after fix round 1: `head=45320ed files=32 diff=8effb17316dc untracked=1/db0aa134dd3d`
- Waiting for the user: the trial and the approval of push and merge
- Next: task 3.3, push, hosted check, merge and archive, after the approval

## Current orchestrator

- Client / version: Claude Code
- Session identity: c45c6a5b-1c38-4ff5-a145-44edb177377d
- Since (UTC): 2026-12-31 19:11
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-31 19:11 | Gate A: the user approved the start of step 10j after an outline: Ctrl+click on the row of the uncommitted changes compares, untracked files included; "Since the split" shows all the work of a branch; the comparison only reads | The build starts from `main` after the merge of step 10i |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev-001 | developer | Claude Code / sonnet (role default) | none | Group 1, task 1.1 | `734f72d` | 2026-12-31 19:11 | 2026-12-31 19:18 | handed off | the code of group 1 | none |
| dev-002 | developer | Claude Code / sonnet (role default) | none | Group 2, tasks 2.1-2.4 | `734f72d`, `diff=f9b5dfe47df4` | 2026-12-31 19:18 | 2026-12-31 19:49 | handed off | the code of group 2 | none |
| dev-003 | developer | Claude Code / sonnet (role default) | none | Group 3, tasks 3.1, 3.2 and the architecture part of 3.3 | `734f72d`, `diff=4046b82fa185` | 2026-12-31 19:49 | 2026-12-31 20:01 | handed off | browser specs, `screenshots/`, the documents | none |
| qa-001 | QA | Claude Code / sonnet (role default) | none | Final review of the finished change | `734f72d`, `diff=081824c274d4` | 2026-12-31 20:01 | 2026-12-31 21:16 | handed off | `reports/qa-001.md`, `reports/evidence/qa-001/` | QA-001 to QA-030 |
| analysis-001 | code analyzer | Claude Code / opus (role default) | none | Final review of the finished change | `734f72d`, `diff=081824c274d4` | 2026-12-31 20:01 | 2026-12-31 20:45 | handed off | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| dev-004 | developer | Claude Code / sonnet (role default) | none | Fix round 1: QA-001, QA-002, ANALYSIS-001, 003, 004, 007, and the arrow | `734f72d`, `diff=081824c274d4` | 2026-12-31 21:16 | 2026-12-31 21:37 | handed off | the fixes and their tests | none |
| qa-002 | QA | Claude Code / sonnet (role default) | none | Recheck of QA-001 and QA-002, regression, WebKit and the full suites on the last target | `734f72d`, `diff=8effb17316dc` | 2026-12-31 21:37 | 2026-12-31 23:17 | handed off | `reports/qa-002.md`, `reports/evidence/qa-002/` | QA-031 to QA-060 |
| analysis-002 | code analyzer | Claude Code / opus (role default) | none | Recheck of ANALYSIS-001, 003, 004, 007 and the new code that follows the files | `734f72d`, `diff=8effb17316dc` | 2026-12-31 21:37 | 2026-12-31 21:53 | handed off | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-060 |

## Findings

Open 0 · deferred 5 · verified 6 · dismissed 0 · duplicate 1

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 2.1, 2.4 / Choosing two commits | warning | yes: a menu entry does something else than it says | verified | developer | [analysis-002](analysis-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 2.3 / The comparison follows the disk | warning | yes: the list stands still while files change again and again in a large repository | duplicate of QA-001 | none | none |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 2.3 | warning | yes: each commit in another worktree and each fetch reads everything again | verified | developer | [analysis-002](analysis-002.md) |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 2.3 | suggestion | no; goes with 003, same lines | verified | developer | [analysis-002](analysis-002.md) |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 2.1, 2.3 | suggestion | no | deferred | none | none |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 2.1 | suggestion | no | deferred | none | none |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | 2.2 / The comparison only reads | suggestion | no; taken, because one place then keeps a write out of this view | verified | developer | [analysis-002](analysis-002.md) |
| ANALYSIS-008 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no | deferred | none | none |
| ANALYSIS-009 | [analysis-001](analysis-001.md) | 3.1 | suggestion | no | deferred | none | none |
| ANALYSIS-031 | [analysis-002](analysis-002.md) | 2.3 | suggestion | no | deferred | none | none |
| QA-001 | [qa-001](qa-001.md) | 2.3 / The comparison follows the disk | warning | yes: with changes that go on all the time the list never updates, or never appears | verified | developer | [qa-002](qa-002.md) |
| QA-002 | [qa-001](qa-001.md) | 3.3 | suggestion | no; one line in the architecture document, taken | verified | developer | [qa-002](qa-002.md) |

## History

### 2026-12-31 19:11 · Build started

- The planning branch was moved onto `main` after step 10i. The plan was read again and needed no change.

### 2026-12-31 19:18 · Group 1 handed off

- dev-001: task 1.1 is built. On Windows: the Release build, 159 .NET tests of the touched classes and the format check passed. Not run: the full .NET suite, macOS.
- Measured on a generated repository of 5,000 files and 301 commits: the list against the oldest commit, 3,484 files, takes 1.1 s; against a recent one 0.5 to 0.7 s; the unstaged list of today 0.3 to 0.6 s. With every file time stale it takes 3.4 to 4.5 s, the unstaged list then 2.8 to 3.2 s.
- The PM read the diff. Accepted: a file that the commit has and that is untracked now is shown whole, as added; the PM wrote this rule into the spec delta. A conflicted file has no line counts, as in the unstaged list.
- Known limit, a rare path: a file that the commit has, that was removed from the index and is ignored now, is listed as deleted although it is on the disk.
- The endpoints that write take paths only, so the interface must keep their actions and keys away from this view.

### 2026-12-31 19:49 · Group 2 handed off

- dev-002: tasks 2.1-2.4 are built. On Windows: the Release build, 1,425 interface unit tests, 20 spec files in Edge (283 passed, 21 skipped) and the format check passed. Not run: WebKit, macOS, the .NET tests, a trial in the real window.
- The PM read the diff. Writing stays away because a comparison has neither the selection nor the groups that every writing action asks for. "Mark resolved" went by the conflict alone and now needs its group.
- Accepted choices: "Swap sides" is hidden, not greyed out; when the row of the uncommitted changes was chosen first, the end of the comparison selects it again; when the compared commit leaves the graph, as after an amend, the comparison ends, as it does for two commits; by keys the comparison starts from the menu of a row.
- Fixed on the way: a comparison with a stash as its base and no differences said that the stash saved no files.
- The warning about the size of the first bundle was there before; the change adds 3.4 kB.

### 2026-12-31 20:01 · Group 3 handed off, final review started

- dev-003: three browser specs, eight pictures and the architecture document. On Windows the `commit-comparison` specs passed in Edge (9 passed, 4 skipped), and the picture tests and the format check passed. No defect was found, and no code of the app changed.
- The cost of reading the comparison again in a large repository, a risk of the design, was measured in the backend only; QA looks at it in the app.

### 2026-12-31 20:45 · Analyzer's report triaged

- ANALYSIS-001, 002, 003, 004 and 007 go into fix round 1. For 002 the PM takes the fix now and not later: agents that change files all the time are the reason for this step. It is limited to the comparison; the uncommitted changes keep their present rule, which has the same limit.
- ANALYSIS-005, 006, 008 and 009 are deferred: they change nothing that the user sees.
- The PM adds one point of the look: in the details panel the arrow stands alone on its line above "Uncommitted changes".
- The fix waits for the end of the QA run, so that QA's target stays as it is.

### 2026-12-31 21:16 · QA's report triaged, fix round 1 started

- qa-001: the Release build, 1,318 .NET tests, 1,425 interface unit tests, the format check and the full suite in Edge (784 passed, 137 skipped) passed on Windows. The target was the same before and after. No probe wrote anything through the comparison, and 202 git commands of another program during the reads all worked.
- QA-001 and ANALYSIS-002 are one defect, found by both; QA-001 is the ID that goes on. QA measured it in the app: 5,000 files, the oldest commit, a file written about every second. A new comparison showed no list within 30 s.

### 2026-12-31 21:37 · Fix round 1 handed off, recheck started

- dev-004: all fixes are built. On Windows: the Release build, 1,428 interface unit tests, ten spec files in Edge (210 passed, 16 skipped) and the format check passed. The new test for QA-001 failed with the old code and passes now.
- The developer repeated QA's load in the built app: the first list came after 2.5 s; of 15 reads of the list 14 finished while the files changed, none was ended, and 2.4 s after the last change it was at rest.
- The full suite in Edge runs once more: the fix touches the functions that read every list and every diff.
- Accepted: "Create tag" got the same correction of its name as "Create branch". Known limit: the counts in the row of the uncommitted changes can lag while files change faster than a read of the status, as before.

### 2026-12-31 21:53 · Analyzer's recheck

- analysis-002: ANALYSIS-001, 003, 004 and 007 are verified, and the new loop has no defect: 400 random runs ended, lost no last notice and left nothing behind.
- ANALYSIS-031 is deferred: the read after a notice of the graph never has work to do, because the server adds the status whenever `HEAD` moves. It is dead code of about 8 lines and harms nothing; removing it now would change the target while QA tests it.

### 2026-12-31 23:18 · QA's recheck, stage 5

- qa-002: QA-001 and QA-002 are verified, no new finding. On Windows: the Release build, 1,318 .NET tests, 1,428 interface unit tests, the format check, the full suite in Edge (784 passed, 137 skipped) and 26 specs of the changed views in WebKit (393 passed, 24 skipped) passed. The target was the same before and after.
- With a file written every 0.7 to 1.5 s in a repository of 5,000 files, the first list comes after 2.4 to 3.1 s, no read is ended, and the last read ends within 3.7 s after the last change.
- Not checked: macOS, the real window, and the All files mode and linked folders under repeated changes.

### 2026-12-31 23:30 · Hosted check of `main` failed

- Validate run 53022451284 on `main`, `734f72d`: 2 browser tests failed on Windows, macOS passed. The same code of the app passed on the branch in run 53017411700. The saved recordings point to the tests and not to the app:
  - `openspec-mode.spec.ts`, "the next and the previous file go through the pictures": it reads the zoom level right after the click on "Width" and gets the old 100%. The picture has the fit to the width at 38%, as it should.
  - `keyboard-scenario.spec.ts`, "a press on a button of the diff that takes the last change": it presses the key to the uncommitted changes about 0.1 s before the status has arrived.
- Proposed at gate B: a developer corrects both tests on this branch before the push. No code of the app changes, so the trial build stays valid.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Not complete.
