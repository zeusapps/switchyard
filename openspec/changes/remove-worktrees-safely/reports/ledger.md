Ledger format: 1

# Ledger: remove-worktrees-safely

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24T17:38Z
- Stage: 3. Final reviews
- Target: base `7dae974`, the commit "Step 9a: menus, question, marks and cleanup"
- Waiting for the user: nothing
- Next: triage, then the trial by the user

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-23T22:46Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23 | Removal comes before creation; links must be safe; a check for files in use that names the program; deleting the branch as a choice; cleanup of finished worktrees | Roadmap step 9a |
| 2026-12-23T22:46Z | For the night's work: only the plan of this step. The user approves it in person | No build before gate A |
| 2026-12-24T15:54Z | Gate A: approved the plan. The build is on its own branch | No merge and no push before the user has tried it |
| 2026-12-24T16:27Z | Chosen by the PM: ignored folders alone, such as build output, are named in the question but do not count as lost work, so the cleanup chooses such worktrees at first (other option: they count, and nearly no worktree is chosen) | To be shown at gate B |
| 2026-12-24T17:38Z | Chosen in the build: the cleanup never deletes branches (other option: one choice for the merged ones); the first focus is on Cancel also when nothing would be lost; marks are words, `merged` and `remote gone` | To be shown at gate B |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Group 1: tasks 1.1-1.5, and the server part of 3.1 | the commit "Step 9a: build starts" | 2026-12-24T15:54Z | 2026-12-24T16:27Z | handed off, one question | inline handoff; target `head=67a0019 files=26 diff=33e2bf2ac708 untracked=15/1b0d8405fad9` (PM re-ran it, matches) | none |
| Build 2 | Developer | Claude Code / role default | none | Task 1.6 | the commit "Step 9a: the server part of the removal" | 2026-12-24T16:27Z | 2026-12-24T16:48Z | handed off | inline handoff; target `head=d588079 files=26 diff=af5473c84fab` (PM re-ran it, matches) | none |
| Build 3 | Developer | Claude Code / role default | none | Group 2: tasks 2.1-2.3, and the interface part of 3.1 | the commit "Step 9a: a last look before files are deleted" | 2026-12-24T16:48Z | 2026-12-24T17:38Z | handed off | inline handoff; target `head=7e69aaa files=55 diff=68cfbfa6d215 untracked=17/c5786748821b` (PM re-ran it, matches) | none |
| qa-001 | QA | Claude Code / role default | none | Final review of the whole change, with the full browser suite in Edge | the commit "Step 9a: menus, question, marks and cleanup" | 2026-12-24T17:38Z |  | running | `reports/qa-001.md` | QA-001 to QA-030 |
| analysis-001 | Code analyzer | Claude Code / role default | none | Final review of the whole change | the commit "Step 9a: menus, question, marks and cleanup" | 2026-12-24T17:38Z |  | running | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-23T22:46Z · Planned

- The PM probed git and Windows in throwaway repositories; the results are in `design.md`.

### 2026-12-24T15:54Z · Build starts

- `main` with steps 8h, 8i and 8j merged in; the plan stays valid.
- Taken along from step 8j (QA-072): a tab whose worktree was just removed can say that files are left in a folder that is gone. The removal in the app must not end in that message.

### 2026-12-24T16:27Z · Group 1 built

- On Windows: Release build with 0 warnings; 1125 .NET tests, before two small corrections; after them the build, the format and the new test classes 5 times, 33 of 33. Not run: macOS.
- The developer found that `git branch -d` refuses a merged branch when the local `main` is behind. The design now checks the merge itself. The PM adds three points to task 1.6 that keep the rule that nothing is lost without a word.
- Known limits: for a path of 260 characters or more the Restart Manager is not asked, so a program that runs from there ends as files that are left, with Try again.

### 2026-12-24T16:48Z · Task 1.6 built

- On Windows: Release build with 0 warnings; 1130 .NET tests; the new test classes 5 times, 38 of 38; format. Not run: macOS. The PM read the change.
- Known limits: the last look compares names, not contents; a program that writes into the renamed folder after it can lose that file.

### 2026-12-24T17:38Z · Group 2 built

- On Windows: Release build with 0 warnings; 987 interface tests; format; six specs in Edge and in WebKit, 140 passed and 22 skipped in each; the new spec 5 times in each engine, 35 of 35. The .NET code did not change. Not run: macOS, the full browser suite. The PM looked at the pictures.
- Known limit: the menu does not know about a lock or a submodule. The window opens, says why the worktree cannot be removed, and has no button for it.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: in the build.
