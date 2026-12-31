Ledger format: 1

# Ledger: review-screenshots

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-31 19:06
- Stage: closed
- Target: `d58aa85`; the finished change: `head=93b433a files=23 diff=21e312c71a8b untracked=2/df59d7f70c35`
- Waiting for the user: nothing
- Next: nothing

## Current orchestrator

- Client / version: Claude Code
- Session identity: c45c6a5b-1c38-4ff5-a145-44edb177377d
- Since (UTC): 2026-12-31 15:21
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-31 15:21 | Gate A: the user asked to start step 10i, first after the merge of step 10h and then, after an outline of what the step brings and of the PM's choices, at once. The choices named were the key `2`, the tag "current" and the match by ticket only | The build starts from the branch of step 10h, before its merge. This change merges after that one |
| 2026-12-31 18:30 | Gate B: the user accepted step 10i after the report with the trial build and the list of the PM's choices, and named no choice to change | The PM's choices stay. Push of the branch, the merge into `main` after the hosted Windows checks, the archive and the clean-up. No release |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev-001 | developer | Claude Code / claude-sonnet-5-6 | none | Group 1, tasks 1.1-1.3 | `d58aa85` | 2026-12-31 15:21 | 2026-12-31 15:39 | handed off | the code of group 1 | none |
| dev-002 | developer | Claude Code / claude-sonnet-5-6 | none | Group 2, tasks 2.1-2.3 | `d58aa85`, `diff=03944130f2cf` | 2026-12-31 15:39 | 2026-12-31 15:55 | handed off | the code of group 2 | none |
| dev-003 | developer | Claude Code / claude-sonnet-5-6 | none | Group 3, tasks 3.1, 3.2 | `d58aa85`, `diff=9333e2681f22` | 2026-12-31 15:55 | 2026-12-31 15:59 | handed off | `screenshots/`, the documents | none |
| qa-001 | QA | Claude Code / sonnet (role default) | none | Final review of the finished change | `d58aa85`, `diff=3281915d2ff0` | 2026-12-31 15:59 | 2026-12-31 17:28 | handed off | `reports/qa-001.md`, `reports/evidence/qa-001/`, `screenshots/qa-001-*` | QA-001 to QA-030 |
| analysis-001 | code analyzer | Claude Code 2.1.358 / claude-opus-5-6 | none | Final review of the finished change | `d58aa85`, `diff=3281915d2ff0` | 2026-12-31 15:59 | 2026-12-31 16:16 | handed off | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| dev-004 | developer | Claude Code / sonnet (role default) | none | Fix ANALYSIS-001 | `d58aa85`, `diff=3281915d2ff0` | 2026-12-31 17:28 | 2026-12-31 17:37 | handed off | the fix and its test | none |
| qa-002 | QA | Claude Code / sonnet (role default) | none | Recheck of QA-001, regression, WebKit and the .NET suite on the last target | `d58aa85`, `diff=21e312c71a8b` | 2026-12-31 17:37 | 2026-12-31 18:06 | handed off | `reports/qa-002.md` | QA-031 to QA-060 |
| analysis-002 | code analyzer | Claude Code / opus (role default) | none | Recheck of ANALYSIS-001 and its fix | `d58aa85`, `diff=21e312c71a8b` | 2026-12-31 17:37 | 2026-12-31 17:40 | handed off | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-060 |

## Findings

Open 0 · deferred 4 · verified 2 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.1 / The fit uses the room of the view | warning | yes: a tall picture can flash too large at a step to the next one | verified | developer | [analysis-002](analysis-002.md) |
| QA-001 | [qa-001](qa-001.md) | 2.2 / The change of a worktree | warning | yes: the main spec would hold two rules that contradict each other | verified | PM | [qa-002](qa-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no | deferred | none | none |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 2.2 | suggestion | no | deferred | none | none |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no | deferred | none | none |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.3 | suggestion | no | deferred | none | none |

## History

### 2026-12-31 15:21 · Build started

- The branch was moved onto the finished branch of step 10h. When the hosted checks of 10h need a fix, the fix comes here too and the affected checks run again.

### 2026-12-31 15:39 · Group 1 handed off

- dev-001: tasks 1.1-1.3 are built. On Windows: the Release build, 1,416 interface unit tests, and eleven spec files in Edge passed. Two new tests of `image-zoom` failed first on wrong expectations and passed after a correction of the tests. Three older tests that stated the removed rule "The zoom starts fresh" were replaced. Not run: WebKit, macOS, the .NET tests.
- The PM read the diff and accepted four choices: the actual size of a small picture stays the actual size; a picture that is opened again after the diff was closed starts at its top; Before and After one under the other get the height of the view each; in the fit to the width the four arrows move the picture.

### 2026-12-31 15:39 · The user asked for a hand to drag a zoomed picture

- It exists since step 10c, and version 0.1.5 has it: an open hand over a picture that is larger than its frame, a closed one while dragging. The PM read this in the code and the tests; nobody looked at the pointer in the real window.
- The user does not see it. The cause is not known, so the PM asked where. No new requirement: "Move inside a zoomed preview" covers it. Group 2 adds a test for the fit to the width, and QA tries the drag in its review.

### 2026-12-31 15:55 · Group 2 handed off

- dev-002: tasks 2.1-2.3 are built. On Windows: the Release build, 43 .NET tests of the OpenSpec rules, 1,418 interface unit tests, the format check, and seven spec files in Edge. One new test of `openspec-mode` failed on two wrong expectations and passed after a correction of the test. Not run: the full .NET suite, WebKit, macOS.
- The hand: a new test covers the open and the closed hand and the drag in the fit to the width. The developer found no case where the hand is missing. Nobody looked in the real window.
- Accepted: when several changes hold the ticket of the folder, the branch is not asked, as the requirement says; the next file of an OpenSpec file also works while the list shows another mode.

### 2026-12-31 15:59 · Group 3 handed off, final review started

- dev-003: ten pictures and the documents. The build and the picture test passed on Windows. No code of the app changed.
- The PM looked at four of the pictures. In a panel of 260 pixels the tag stays and the name of the change is cut; accepted, because the row's name for a screen reader is whole and the panel can be made wider.
- The hosted Windows checks of step 10h passed, so nothing from there changes this branch.

### 2026-12-31 16:16 · Step 10h closed, analyzer's report triaged

- Step 10h is merged into `main` with `7286b2c` and archived with `9c65806`. This branch takes `main` in before its own merge.
- ANALYSIS-001 gets the fix of one line that the analyzer tried: measure the room before the first drawing. The rebuild by styles (ANALYSIS-002) would also fix it, but it changes design decision 2 and the narrow layout for no gain that the user sees, so it is deferred.
- The fix waits for the end of the QA run, so that QA's target stays as it is.

### 2026-12-31 17:28 · QA's report triaged, fix round 1 started

- qa-001: the Release build, 1,304 .NET tests, 1,418 interface unit tests, the format check and the full suite in Edge (780 passed, 135 skipped) passed on Windows. The target was the same before and after.
- QA-001 is a gap in the spec delta, so the PM corrects it: the requirement "The change of a worktree" becomes a modified one. No code changes for it.
- The hand: 1,118 checks with real pointer input found no case where it is missing. A picture inside a rendered Markdown file is only a placeholder without zoom.
- Accepted as limits: after the open OpenSpec file is deleted, the user picks the next one in the list; a version such as `release-1` can count as a ticket.

### 2026-12-31 17:37 · Fix round 1 handed off, recheck started

- dev-004: the room is measured before the first drawing, one line in `raster-view.ts`. A new test in `image-zoom` reads each frame of 12 opens; it failed without the line and passed with it. On Windows the Release build, 1,418 interface unit tests, the `image-zoom` specs in Edge and the format check passed.
- The PM corrected the spec delta for QA-001. The behavior is the same.
- The full suite in Edge is not repeated: the fix is one measurement in the picture view, and the specs that show pictures cover it. The .NET suite runs once more, and WebKit runs for the views that changed.

### 2026-12-31 18:06 · Recheck done, ready for gate B

- analysis-002: ANALYSIS-001 is verified. qa-002: QA-001 is verified. No new findings.
- On the last target, on Windows: the Release build, 1,304 .NET tests, 1,418 interface unit tests, the format check, and 17 spec files of the changed views, 184 passed and 11 skipped, in Edge and again in WebKit.
- Not checked: macOS, and the pointer in the real window.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-002 | The height of a fitted picture could come from the styles | Roadmap, completion note of step 10i |
| ANALYSIS-003 | The ticket rule has a second copy of "a whole part" | Roadmap, completion note of step 10i |
| ANALYSIS-004 | Two leftovers of the old limit | Roadmap, completion note of step 10i |
| ANALYSIS-005 | The test for clashes of keys is there twice | Roadmap, completion note of step 10i |

## Completion

- Current reports: `qa-002.md` and `analysis-002.md` on the last target; `qa-001.md` and `analysis-001.md` on the target before fix round 1, whose fix is one line in the picture view
- Acceptance: accepted by the PM on 2026-12-31; gate B passed by the user on 2026-12-31
- Findings: 2 verified, 4 deferred, none open
- Gaps not verified: macOS and a real Mac (the hosted Mac job had no result at the merge); the pointer in the real window was not seen by the reviewers
- Commits on `change/review-screenshots`: `dcf8e43`, the change; `6a1859a`, `main` taken in, records only; `6856717`, the records; merged into `main` with `211340e`
- Hosted check: Validate run 53017411700 on `6856717`, Windows passed
- Trial package: a development build of `dcf8e43`
- OpenSpec tasks: 9 of 9 done
