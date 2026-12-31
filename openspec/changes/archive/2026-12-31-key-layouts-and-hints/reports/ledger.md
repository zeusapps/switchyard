Ledger format: 1

# Ledger: key-layouts-and-hints

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-31 15:59
- Stage: complete; merged and archived 2026-12-31
- Target: `9e80b90`; after fix round 1: `head=96b1c52 files=59 diff=91cd80a19791 untracked=7/a299c1055e1c`
- Waiting for the user: nothing
- Next: nothing

## Current orchestrator

- Client / version: Claude Code
- Session identity: c45c6a5b-1c38-4ff5-a145-44edb177377d
- Since (UTC): 2026-12-31 10:59
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-31 10:59 | Gate A: after reading the points, their split into four steps and the order in the chat, the user asked the PM to update the roadmap, to create the changes and to start the implementation. The PM reads this as the approval of this change's plan as it was described. The written files were not shown before the build; the PM names its own choices to the user | The build of this change may start. The plans of steps 10i to 10k are written and wait. Push, merge and release still wait for the user |
| 2026-12-31 15:18 | Gate B: the user approved the push of the branch and the merge into main, and asked to start step 10i after it. The question had named the archive and the removal of the branch, the worktree and the trial folder. The user did not say whether they had tried the package, and changed none of the choices named to them | Push, merge after the hosted Windows checks, archive, clean up. No release |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev-001 | developer | Claude Code / claude-sonnet-5-6 | none | Group 1, tasks 1.1-1.3 | `9e80b90` | 2026-12-31 10:59 | 2026-12-31 11:43 | handed off | the code of group 1 | none |
| dev-002 | developer | Claude Code / claude-sonnet-5-6 | none | Group 2, tasks 2.1-2.3 | `9e80b90`, `diff=25aacca7e9c5` | 2026-12-31 11:43 | 2026-12-31 12:04 | handed off | the code of group 2 | none |
| dev-003 | developer | Claude Code / claude-sonnet-5-6 | none | Groups 3 and 4, tasks 3.1, 4.1, 4.2 | `9e80b90`, `diff=03ae99821a9b` | 2026-12-31 12:04 | 2026-12-31 12:37 | handed off | the code of group 3, `screenshots/`, the documents | none |
| qa-001 | QA | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Final review of the finished change | `9e80b90`, `diff=343ea89bd9c7` | 2026-12-31 12:37 | 2026-12-31 13:33 | handed off | `reports/qa-001.md`, `reports/evidence/qa-001/`, `screenshots/qa-001-*` | QA-001 to QA-030 |
| analysis-001 | code analyzer | Claude Code 2.1.358 / claude-opus-5-6 | none | Final review of the finished change | `9e80b90`, `diff=343ea89bd9c7` | 2026-12-31 12:37 | 2026-12-31 13:32 | handed off | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| dev-004 | developer | Claude Code / claude-sonnet-5-6 | none | Fix round 1: QA-001, ANALYSIS-001, ANALYSIS-002 | `9e80b90`, `diff=343ea89bd9c7` | 2026-12-31 13:33 | 2026-12-31 13:47 | handed off | the diff view and its tests | none |
| qa-002 | QA | Claude Code 2.1.358 / claude-sonnet-5-6 | none | Recheck of QA-001; WebKit and the full .NET suite on the last target | `9e80b90`, `diff=91cd80a19791` | 2026-12-31 13:47 | 2026-12-31 14:23 | handed off | `reports/qa-002.md`, `reports/evidence/qa-002/` | QA-031 to QA-040 |
| analysis-002 | code analyzer | Claude Code 2.1.358 / claude-opus-5-6 | none | Recheck of ANALYSIS-001 and ANALYSIS-002 | `9e80b90`, `diff=91cd80a19791` | 2026-12-31 13:47 | 2026-12-31 14:15 | handed off | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-040 |

## Findings

Open 0 · deferred 5 · verified 3 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [qa-001](qa-001.md) | 3.1 | warning | yes: after a click the staging keys press the button again | verified | dev-004 | [qa-002](qa-002.md) |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 3.1 | warning | yes: scrolling a large diff must stay smooth | verified | dev-004 | [analysis-002](analysis-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 3.1 / Buttons for the changes of a diff | warning | yes: a button is unavailable where the file has a change | verified | dev-004 | [analysis-002](analysis-002.md) |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.2 | suggestion | no | deferred | none | none |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 2.3 | suggestion | no | deferred | none | none |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 3.1 | suggestion | no | deferred | none | none |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 1.2, 1.3 | suggestion | no | deferred | none | none |
| ANALYSIS-031 | [analysis-002](analysis-002.md) | 3.1 | suggestion | no | deferred | none | none |

## History

### 2026-12-31 10:59 · Plan

- The PM's own choices in the plan: no preview while choosing a layout; Shift alone and AltGr light no hint; the list's panel opens when one of its mode keys is pressed while it is collapsed; the counter of a code diff gives only the number of changes before the first step.

### 2026-12-31 11:43 · Group 1 handed off

- dev-001: tasks 1.1-1.3 are built. On Windows: the Release build, 28 .NET tests of the preferences and the server, 1,393 interface unit tests, and in Edge five spec files with 58 passed and 2 skipped. macOS was not run.
- The PM read the diff: it follows design decisions 1 to 4, and the identity is the one of the handoff.
- A layout puts its key before the default keys of each system, so a Mac keeps its own keys beside the left-hand ones. This fits decision 1.
- The first browser run of the group took in the whole suite for about 30 minutes, because the pattern `key-layouts` also matches the name of the worktree's folder. It was stopped. Later assignments name the files with `\.spec`.

### 2026-12-31 12:04 · Group 2 handed off

- dev-002: tasks 2.1-2.3 are built. On Windows: the builds, 1,406 interface unit tests, and in Edge 18 spec files with 255 passed and 8 skipped picture tests. Not run: macOS, WebKit, the .NET tests (no C# changed).
- The PM read the diff and accepted four choices of the developer: small buttons show Enter over their corner; a button that refuses Enter keeps no room; an entry of the command panel also opens a collapsed details panel; `T` and `L` say that no changed files are shown where there are none. The design has the first two.
- The scenario "Hold Ctrl" named a button that does not exist. Its text now names a button of the open diff.
- Known limit: AltGr was tested with made-up events. Windows sends Ctrl just before AltGr, so a flash of one frame is possible.
- Groups 3 and 4 go to one run, because both are small and the pictures need the buttons of group 3.

### 2026-12-31 12:37 · Groups 3 and 4 handed off, final review started

- dev-003: tasks 3.1, 4.1 and 4.2 are built, with 16 pictures. On Windows: the builds, 1,409 interface unit tests, the format check, and in Edge 14 spec files. One test of `keyboard-diff` failed, because the row of the options now wraps at 1,280 pixels and the diff loses a row; its number of scroll strokes went from 4 to 5, and it passed after that. Not run: macOS, WebKit, the full browser suite, the .NET tests.
- The PM looked at the pictures and read the diff. The label of a dialog button stands left of the room that is kept for Enter. The buttons "Stage hunk" and "Discard hunk" have always done the same, and a label in the middle would jump with the focus, so it stays. The user judges it at gate B.
- Seen by the developer and older than this change, not tested: a button for the changes in rendered Markdown that becomes unavailable probably loses the focus.

### 2026-12-31 13:32 · Analyzer's report triaged

- ANALYSIS-001 and ANALYSIS-002 get one fix together. It waits for the end of the QA run, so that QA's target stays as it is.
- ANALYSIS-003 to ANALYSIS-006 are deferred: they change no behavior, and the profile's `review.suggestions` has its default.

### 2026-12-31 13:33 · QA's report triaged, fix round 1 started

- qa-001 on Windows: every scenario has evidence. Passed: the Release build, 1,293 .NET tests, 1,409 interface unit tests, the format check, and the full browser suite in Edge (772 tests, 133 of them skipped). Not run: macOS, and WebKit, which comes on the last target.
- QA judged the change of `keyboard-diff` from 4 to 5 strokes: it hides no fault.
- QA-001 is fixed now, with ANALYSIS-001 and ANALYSIS-002, because all three are in the new buttons. Decision: a click with the pointer gives the keyboard to the diff; a press with a key leaves it on the button while the button is available.
- For gate B: a key file with the left-hand keys keeps them while "Default" is chosen, as designed. The user must move that file away to try the switch.

### 2026-12-31 13:47 · Fix round 1 handed off, rechecks started

- dev-004: the three findings are fixed. On Windows: the Release build, 1,410 interface unit tests, the format check, and six spec files in Edge (110 passed, 1 skipped). The new unit test fails on the old code. The new browser test was not run on the old code.
- Measured by the developer in jsdom at 20,000 lines with 1,000 changes: one calculation took about 95 ms before and 0.13 ms after.
- The full browser suite in Edge is not run again. The fix touches only the code of the diff view, and the specs of that view run again in Edge and in WebKit; the rest of qa-001 stays valid for this target.

### 2026-12-31 14:15 · Analyzer's recheck accepted

- ANALYSIS-001 and ANALYSIS-002 are verified: 77 ms before and 0.06 ms after for one calculation in jsdom.
- ANALYSIS-031 is new and deferred as a suggestion: after "Whole file" or a change of the layout, a button can be unavailable until the next scroll event of the same move. The fix is one line. When QA-001 needs a second round, it goes with that.

### 2026-12-31 14:23 · QA's recheck accepted

- QA-001 is verified with real input in Edge and WebKit, in both layouts. On Windows, on the last target: the Release build, 1,293 .NET tests, 1,410 interface unit tests, the format check, the specs of the diff view in Edge (63 passed, 1 skipped) and the specs of the changed views in WebKit (111 passed, 5 skipped). Not performed: macOS, there is no Mac.
- The PM read the code of the fix and looked at pictures of the diff buttons, the lit hints, the shortcuts screen and a dialog.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-003 | The chosen layout is copied into a second signal | Roadmap, completion note of step 10h |
| ANALYSIS-004 | Style rules could replace the code that moves the hint of Enter | Roadmap, completion note of step 10h |
| ANALYSIS-005 | The buttons for the changes stand twice in one template; those of rendered Markdown keep the focus after a click | Roadmap, completion note of step 10h |
| ANALYSIS-006 | Two behaviors of the layouts are tested more than once | Roadmap, completion note of step 10h |
| ANALYSIS-031 | A change button can be unavailable for a moment after "Whole file" or a change of the layout | Roadmap, completion note of step 10h |

## Completion

- Current reports: `qa-002.md` and `analysis-002.md` on the last target; `qa-001.md` and `analysis-001.md` on the target before fix round 1, whose fix touched only the diff view
- Acceptance: accepted by the PM on 2026-12-31; gate B passed by the user on 2026-12-31
- Findings: 3 verified, 5 deferred, none open
- Gaps not verified: macOS and a real Mac (the hosted Mac job was cancelled without a result); AltGr on a real keyboard
- Commits on `change/key-layouts-and-hints`: `90171b9`, the change; `d58aa85`, the records; merged into `main` with `7286b2c`
- Hosted check: Validate run 52989243667 on `d58aa85`, Windows passed
- Trial package: a development build of `90171b9`; it was opened before the approval, as its data folder shows
- OpenSpec tasks: 10 of 10 done
