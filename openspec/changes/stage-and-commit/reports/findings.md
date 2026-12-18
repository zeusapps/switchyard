# Findings: stage-and-commit

Orchestrator-owned ledger. Preserve entries and dated history across rechecks, resumption and archive.

## Current orchestrator

- Client / version: Claude Code 2.1.352
- Session identity: 34600cc8-e160-42ff-b16f-c6627b7385c9
- Since (UTC): 2026-12-18 00:00
- Previous owner: none

## Gates

- Gate A: on 2026-12-17 the user asked for steps 5a and 6 to be built overnight and let the PM approve both plans. The PM approved this plan after `openspec validate --strict` passed.
- Gate B, merge into the local `main`: waits for the user, after steps 5 and 5a.
- Nothing is pushed. The branch `change/stage-and-commit` is built in the worktree `D:/Code/ZeusApps.Git.6` and starts at step 5a's last commit `11cc17d`.
- Two milestones: task group 1 (writing in Core and Server), then task group 2 (interface), each reviewed by QA and the code analyzer.

## Choices for the user's review

The PM made these choices in place of the user. Each can change after the trial.

1. Staging and unstaging never ask; discarding always asks and names what is lost; discarding an untracked file deletes it permanently (no recycle bin).
2. Hunk and line staging only in the source view. Untracked files, rendered Markdown and diffs with whitespace ignored offer whole-file actions only.
3. Line choice: click a changed line's gutter, Shift extends, Ctrl toggles, Space for the keyboard; a bar above the diff offers the action.
4. Commit box at the bottom of the details panel with a summary and a description, "Commit N files", Ctrl+Enter, and an Amend checkbox that fills the last message.
5. The draft message lives per tab while the app runs and is not saved across restarts.
6. Amending a commit that a remote branch contains asks first. Committing during a merge, rebase, cherry-pick or revert is unavailable until steps 10 and 11.
7. Hooks and signing run as git is configured. There is no "skip hooks" option and no timeout.
8. Conflicted files offer no staging action in this step.
9. In All files, only changed entries offer staging actions.
10. A typed commit message keeps lines that start with `#` (issue references such as `#123`); git only trims trailing spaces and blank lines.
11. Single lines cannot be chosen in a renamed file or in part of an added or deleted file; whole-file actions remain.

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | Tasks 1.1–1.4 | inline handoff | none | Received |
| QA 1 | QA | Claude Code | none: role default | Milestone 1: tasks 1.1–1.4 | `qa-001.md` | QA-001–020 | Received |
| Analysis 1 | Code analyzer | Claude Code | none: role default | Milestone 1: tasks 1.1–1.4 | `analysis-001.md` | ANALYSIS-001–020 | Received |
| Build 2 | Developer | Claude Code | none: role default | ANALYSIS-001–008, QA-001 | inline handoff | none | Received |
| Analysis 2 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-001–008 | `analysis-002.md` | ANALYSIS-021–030 | Received |
| Build 3 | Developer | Claude Code | none: role default | Tasks 2.1–2.4, ANALYSIS-021–023 | inline handoff | none | Assigned |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [QA 1](qa-001.md) | 1.3, a no-final-newline replacement | warning (raised by the PM from suggestion) | Yes | duplicate | ANALYSIS-001 | Same cause: a line without a final newline is joined to the next |
| QA-002 | [QA 1](qa-001.md) | 1.3, a staged line that differs only in invalid UTF-8 bytes | suggestion | No: whole-file actions work | deferred | Task 3.2 notes | The diff classification predates this step; recorded as a known limitation |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.3, `PatchBuilder` joins a line without a final newline to the next | critical | Yes: git applies it and changes lines the user did not choose, in the index or the working tree | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.3, mode lines go with a partial patch | warning | Yes: unstaging one line drops a staged executable bit | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.3, diff read without fixed prefixes | warning | Yes: with `diff.noprefix` a line goes to the wrong file | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.2, unstage before the first commit | warning | Yes: a file edited after staging cannot be unstaged | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.4, last message read without plain log options | warning | Yes: a signature check can fill the Amend box | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.2, nested repository refused after other paths changed | suggestion | No, taken along: the refusal must come before any change | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | Design against code, and two comments on 400 | suggestion | No; the PM corrected decisions 1, 2, 3 and 5 on 2026-12-18; the comments go to Build 2 | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | Two diff parsers must number lines alike | suggestion | No, taken along: a small count check | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-021 | [Analysis 2](analysis-002.md) | 1.3, the property test compares lines as a multiset | suggestion | No, taken along: it is the only regression guard for the final-newline rule | assigned | Build 3 | Pending |
| ANALYSIS-022 | [Analysis 2](analysis-002.md) | 1.3, `diff.suppressBlankEmpty` cuts a diff at a blank context line | suggestion | No, taken along: one option in `DiffBase`, like ANALYSIS-003; recorded by the PM from the report's notes | assigned | Build 3 | Pending |
| ANALYSIS-023 | [Analysis 2](analysis-002.md) | 1.3, the refusal message names the wrong side | suggestion | No, taken along: wording; recorded by the PM from the report's notes | assigned | Build 3 | Pending |

## Finding details and history

### Build 1

Build 1 built tasks 1.1 to 1.4 (write queue, stage, unstage, discard, hunks and lines, commit, amend) with 86 new .NET tests in temporary repositories and an isolated git configuration. Developer checks on Windows: Release build with 0 warnings, format, .NET 426, interface 622, full Edge suite 273 passed and 55 skipped. Handed off at `head=11cc17d baseline=11cc17d files=16 diff=62da08a7a626 untracked=9/b1da19fbbe18`, confirmed by the PM. The PM folded its choices into the plan on 2026-12-18: the hash comes with the diff; mirrored rules and paired lines for unstage and discard; line choice refused for renamed, copied and type-changed entries and part of an added or deleted file; `#` lines kept in a typed message. Carried to group 2: the interface must skip the outside-change notice when `summary.ownWrite` is set. Open questions for milestone 1: whether the two link discard tests ran on this account; why a form content type gives 404; a rare no-final-newline layout that git refuses; separate queues for two worktrees of one repository.

### QA 1

[QA 1](qa-001.md) matched the target before and after. Release build with 0 warnings, format, .NET 426 and interface 622 passed; 120 of 123 scripted HTTP checks against the real server passed and the other 3 are explained. Both link discard tests ran on this account; discarding a link removed only the link, and a junction or a path below a link is refused. No folder or ignored file was touched. A form or plain-text body gives 404 and writes nothing. An outside change made during a write is folded into the own-write notice, which design decision 1 accepts. Not run: the full Edge suite, macOS, two worktrees of one repository, and discard of a tracked link.

### Analysis 1 and triage

[Analysis 1](analysis-001.md) matched the target before and after. Its property probe of the patch rules (about 4,500 choices against real `git apply`) found every wrong result in one case: a line without a final newline joined to the next (ANALYSIS-001, which QA-001 also found). With final newlines it found no wrong result; recounts, pairing, CRLF, mixed endings and `autocrlf` were right. The queue has no deadlock and no write escapes it; separate queues for two worktrees are correct; the 404 for a form body comes from the catch-all route and writes nothing. The PM decided on 2026-12-18: fix 001 to 006 and 008 in Build 2 before group 2; refuse the joining choice with a reason (the spec now says so); unstage with `git reset -q --`; corrected design decisions 1 to 5 for ANALYSIS-004, 007 and the fixes; QA-002 becomes a known limitation.

### Build 2

Build 2 fixed ANALYSIS-001 to 008: the joining choice is refused with "The file has no newline at its end, so the change at the end of the file has to be chosen too."; partial patches drop mode lines; fixed `a/` and `b/` prefixes; unstage is `git reset -q --`; the last message is read through `GitCommands.LastMessage`; the nested repository is refused before any change; a line-count check between the two parsers. 12 new tests in `StagingEdgeCaseTests.cs`, among them a seeded property test that compares lines as a multiset (not order) and a signed-commit test with a throwaway SSH key. Developer checks on Windows: Release build with 0 warnings, format, .NET 438, interface 622. Handed off at `head=11cc17d baseline=11cc17d files=17 diff=8d2df917f98a untracked=10/88b8303c5848`.

### Analysis 2

[Analysis 2](analysis-002.md), saved by the PM from the analyzer's inline text, matched the target before and after and verified ANALYSIS-001 to 008. Its probe tried 28,204 line choices in both directions with real `git apply` and exact bytes: no wrong result, no git failure, and no choice refused that could have been written; whole hunks are never refused. ANALYSIS-021 to 023 go with Build 3. Milestone 1 is complete and committed with tasks 1.1 to 1.4 checked.

## Completion assessment

Not started.
