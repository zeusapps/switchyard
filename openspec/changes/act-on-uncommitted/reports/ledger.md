Ledger format: 1

# Ledger: act-on-uncommitted

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2027-01-01 15:18
- Stage: 5. Accept, gate B
- Target: `head=1b1fc6b baseline=566b787 files=24 diff=d44797784b36 untracked=0/e3b0c44298fc`
- Waiting for the user: the trial and the approval of push, merge and archive
- Next: task 3.3, push, hosted check, merge and archive, after the approval

## Current orchestrator

- Client / version: Claude Code
- Session identity: 3f419c04-2a97-4e18-be5a-9089026d4375
- Since (UTC): 2027-01-01 13:09
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2027-01-01 13:09 | Gate A: the user approved the plan after an outline of the two menus, the one `.gitignore` at the top of the checkout, and what is left out; the build starts at once, before step 10j is merged | The change starts from the branch of step 10j and merges after it |
| 2027-01-01 15:08 | In the trial the user said that the keys on the Cancel button of the question before ignoring look wrong | Enter confirms "Ignore", because nothing is lost; Cancel keeps Escape only |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev-001 | developer | Claude Code / sonnet (role default) | none | Group 1, task 1.1 | `566b787` | 2027-01-01 13:09 | 2027-01-01 13:14 | handed off | the code of group 1 | none |
| dev-002 | developer | Claude Code / sonnet (role default) | none | Group 2, tasks 2.1-2.3 | `566b787`, `diff=0cbe06946957` | 2027-01-01 13:14 | 2027-01-01 13:26 | handed off | the code of group 2 | none |
| dev-003 | developer | Claude Code / sonnet (role default) | none | Group 3, tasks 3.1, 3.2 and the architecture part of 3.3 | `566b787`, `diff=a89c57520ffb` | 2027-01-01 13:26 | 2027-01-01 13:42 | handed off | browser specs, `screenshots/`, the documents | none |
| dev-004 | developer | Claude Code / sonnet (role default) | none | The question before ignoring: button and text | `566b787`, `diff=bbc71cbc384b` | 2027-01-01 13:42 | 2027-01-01 13:54 | handed off | the question and its pictures | none |
| qa-001 | QA | Claude Code / sonnet (role default) | none | Final review of the finished change, with the full suites and WebKit | `566b787`, `diff=bdb4005dbbb5` | 2027-01-01 13:54 | 2027-01-01 14:33 | handed off | `reports/qa-001.md`, `reports/evidence/qa-001/` | QA-001 to QA-030 |
| analysis-001 | code analyzer | Claude Code / opus (role default) | none | Final review of the finished change | `566b787`, `diff=bdb4005dbbb5` | 2027-01-01 13:54 | 2027-01-01 14:22 | handed off | `reports/analysis-001.md`, `reports/evidence/analysis-001/` | ANALYSIS-001 to ANALYSIS-030 |
| dev-005 | developer | Claude Code / sonnet (role default) | none | Fix round 1: ANALYSIS-001, 002, 003 and QA-001 | `566b787`, `diff=bdb4005dbbb5` | 2027-01-01 14:33 | 2027-01-01 14:43 | handed off | the fixes and their tests | none |
| qa-002 | QA | Claude Code / sonnet (role default) | none | Recheck of QA-001, QA-002 and the new writer, regression, the full .NET suite on the last target | `566b787`, `diff=bae33b83a001` | 2027-01-01 14:43 | 2027-01-01 14:56 | handed off | `reports/qa-002.md`, `reports/evidence/qa-002/` | QA-031 to QA-060 |
| analysis-002 | code analyzer | Claude Code / opus (role default) | none | Recheck of ANALYSIS-001, 002 and 003 | `566b787`, `diff=bae33b83a001` | 2027-01-01 14:43 | 2027-01-01 14:56 | handed off | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-060 |
| dev-006 | developer | Claude Code / sonnet (role default) | none | The keys and the singular text of the question before ignoring | `902b2d1` | 2027-01-01 15:08 | 2027-01-01 15:13 | handed off | the question, its tests and pictures | none |
| qa-003 | QA | Claude Code / sonnet (role default) | none | Light recheck of the question before ignoring | `566b787`, `diff=d44797784b36` | 2027-01-01 15:13 | 2027-01-01 15:18 | handed off | `reports/qa-003.md`, `reports/evidence/qa-003/` | QA-061 to QA-070 |

## Findings

Open 0 · deferred 6 · verified 4 · dismissed 0 · duplicate 1

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 2.2, design decision 5 | warning | yes: a menu that comes late takes the focus, and the next Enter can stage everything | verified | dev-005 | [analysis-002](analysis-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.1 / The ignore file stays as it was otherwise | warning | yes: a line of another program can be lost | verified | dev-005 | [analysis-002](analysis-002.md) |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | When the ignore file cannot be written | suggestion | yes: the app has to say why, also when another tab is in view | verified | dev-005 | [analysis-002](analysis-002.md) |
| QA-001 | [qa-001](qa-001.md) | 2.2, the notice of a refusal | warning | yes: the app says that something failed after it worked | verified | dev-005 | [qa-002](qa-002.md) |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 2.2 | suggestion | no | deferred | none | none |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 2.2, design decision 5 | suggestion | no: the second read is the safer choice | deferred | none | none |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 2.1 | suggestion | no | deferred | none | none |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | 2.2 | suggestion | no | deferred | none | none |
| ANALYSIS-008 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no | deferred | none | none |
| ANALYSIS-031 | [analysis-002](analysis-002.md) | 2.2 | suggestion | no | deferred | none | none |
| QA-002 | [qa-001](qa-001.md) | 2.2, design decision 5 | warning | yes | duplicate of ANALYSIS-001 | none | none |

## History

### 2027-01-01 13:09 · Build started

- The planning branch was moved onto the tip of step 10j, because both change the row of the uncommitted changes in the graph. The plan was read against that code and needed no change. When step 10j gets another commit, this branch takes it in.

### 2027-01-01 13:14 · Group 1 handed off

- dev-001: task 1.1 is built. On Windows: the Release build, 28 .NET tests of the two touched classes and the format check passed. Not run: the full .NET suite, macOS.
- The PM read the diff. Accepted: a nested repository is ignored as a folder; the backend does not check that a path is untracked, so the interface offers the entries only there; the added lines all get a line end, the last one too.
- Known limits, rare paths: a name with a line end is refused; a `.gitignore` in UTF-16 is not supported; a line that is there and taken back further down is not added again; the replaced file loses a Windows hidden attribute or its own access rules.
- Found by the PM while reading: "ignore all" would have ignored a new `.gitignore` too. The spec delta now leaves that file out.

### 2027-01-01 13:26 · Group 2 handed off

- dev-002: tasks 2.1-2.3 are built. On Windows: 1,437 interface unit tests, the Release build and 15 spec files in Edge (250 passed, 19 skipped) passed. Not run: WebKit, macOS, the .NET tests; the new menus were not tried in a browser yet.
- The PM read the diff. The command panel and the menu of the row share one rule for "all". With another selection the lists are read when the menu opens and again when an entry is chosen; a menu that comes late is dropped.
- Accepted limits: after a folder or an ending is ignored, a cursor on another file that leaves too acts as if another program removed that file; one untracked name with a line end, which Windows does not allow, makes "ignore the untracked files" refuse as a whole.
- Open question for group 3: whether a refusal is visible while a commit is selected, when the list of the uncommitted changes is not shown.

### 2027-01-01 13:42 · Group 3 handed off

- dev-003: two browser specs, eight pictures and the documents. On Windows: the Release build, 1,437 interface unit tests, the new specs in Edge (14 passed, and 70 with five repeats), six spec files of the touched views (91 passed, 2 skipped) and the format check passed. Not run: WebKit, macOS, the full suites.
- The open question was a defect: with nothing selected or the details panel collapsed, a refused write from the menu showed nothing. Now the reason is the notice above the graph whenever the lists of the uncommitted changes are not in view. The PM accepts this; it also covers the keys that write.
- The PM looked at the pictures: in the question the bottom of the word "Ignore" is cut off in its button, the button has the red of an action that loses work although nothing is lost, and the text gives the number twice. dev-004 corrects this before the review.

### 2027-01-01 13:54 · The question corrected, final review started

- dev-004: the label of a button in a question was lower than its text, so letters such as "g" were cut in every question; that is corrected for all of them. "Ignore" has the normal primary look, and the number stands only in the title. On Windows: 1,437 interface unit tests, the Release build and the 23 spec files that use a question in Edge (345 passed, 26 skipped) passed.
- QA and the code analyzer review the same target at the same time; only QA runs the full suites.

### 2027-01-01 14:22 · Analyzer's report triaged

- ANALYSIS-001, 002 and 003 go into fix round 1, after the end of the QA run, so that QA's target stays as it is.
- ANALYSIS-002: the PM changes design decision 4. The lines are added in the open file, and the file is not replaced. The agreed behavior stays the same. This also ends the known limit about the hidden attribute and the access rules.
- ANALYSIS-003 is gated although it is a suggestion: the spec asks that the app says why.
- ANALYSIS-005: the second read after the choice stays, so that no action works on an old list. ANALYSIS-004, 006, 007 and 008 are deferred: they change nothing that the user sees.
- Step 10j was merged into `main` as `875506f`, with its commits as they were, so this branch needs no move.

### 2027-01-01 14:33 · QA's report triaged, fix round 1 started

- qa-001: every scenario passes. On Windows: the Release build, 1,340 .NET tests, 1,437 interface unit tests, the format check, the full suite in Edge (798 passed, 139 skipped) and 15 specs in WebKit (288 passed, 29 skipped) passed. The target was the same before and after.
- QA-001 goes into fix round 1: a notice that stays after the same action worked says something untrue.
- QA-002 and ANALYSIS-001 are one defect, found by both. QA also saw the lost line of ANALYSIS-002 once in 300.

### 2027-01-01 14:43 · Fix round 1 handed off, recheck started

- dev-005: all four fixes are built. On Windows: the Release build, 28 .NET tests of the touched classes, 1,443 interface unit tests, the format check and five spec files in Edge (74 passed, 2 skipped) passed. The new tests failed with the old code.
- With another program that added lines all the time for 20 s, no line of either side was lost: the app wrote 908 and was refused 10 times with its reason.
- The PM read the diff. Accepted: a press of Shift or Ctrl alone also drops a menu that waits; an empty `.gitignore` can stay when the first write of a new one fails; while the app writes, for an instant, Windows refuses the other program.
- The full browser suite does not run again here: qa-001 ran it, the fixes touch the menus and the write of files, and QA runs the specs of those. The hosted check runs all of it after the push.

### 2027-01-01 14:56 · Analyzer's recheck

- analysis-002: ANALYSIS-001, 002 and 003 are verified, and the fixes brought no new defect. In its probe 999 writes of the app and 6,803 of another program lost no line.
- ANALYSIS-031 is deferred: a counter that drops older menus has no work any more, because a press does it. It harms nothing.

### 2027-01-01 14:56 · QA's recheck, accepted by the PM

- qa-002: QA-001 is verified, and QA confirms the fixes of ANALYSIS-001, 002 and 003. No new finding. On Windows: the Release build, 1,340 .NET tests, 1,443 interface unit tests, the format check, ten spec files in Edge (209 passed, 16 skipped) and two in WebKit (32 passed, 2 skipped) passed. The target was the same before and after.
- Not checked: macOS, the real window, a write that fails half way, `.gitignore` as a symbolic link of a file, and the full browser suite after the fixes.
- QA saw that the list of the uncommitted changes does not show an untracked repository inside another one. This is older than the step, so it is no finding here; it goes into the completion note.
- The PM accepts the change and commits it on its branch.

### 2027-01-01 14:57 · Waiting at gate B

- The change is committed as `902b2d1`. The trial package is a development build of it, with a sample repository of its own and a data folder of its own. The PM did not start its window.

### 2027-01-01 15:08 · The user's first remark from the trial

- The PM had kept the focus on Cancel. Since step 10h, Enter stands on Cancel only in a question that loses work, and this one loses nothing. dev-006 corrects it, and the text for one file.

### 2027-01-01 15:13 · The correction handed off

- dev-006: "Ignore" has the focus and Enter, Cancel has Escape only, and the text is right for one file. A held Enter or Space from the menu does not confirm the question. On Windows: 1,444 interface unit tests, the Release build, the format check and four spec files in Edge (40 passed) passed.
- No .NET code changed since qa-002, so its .NET results carry forward.

### 2027-01-01 15:18 · The correction rechecked, waiting at gate B again

- qa-003: no finding. On Windows: three spec files in Edge and in WebKit (36 passed and 2 skipped in each) and 1,444 interface unit tests passed. The hygiene check passed.
- The PM commits the correction and makes a new trial package of it, in a folder of its own.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Not complete.
