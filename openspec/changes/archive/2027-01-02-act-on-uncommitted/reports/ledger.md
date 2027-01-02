Ledger format: 1

# Ledger: act-on-uncommitted

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2027-01-02 03:11
- Stage: 6. Close; closed
- Target: `cdd4615`, merged into `main` with `27d4859`
- Waiting for the user: nothing
- Next: nothing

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
| 2027-01-01 15:22 | In the second trial the user said that a click on the dialog makes the Enter hint go, and asked why Cancel is so wide | The click keeps the focus on the button, in every dialog. The width is agreed behavior of step 10h, so the PM asks before it changes |
| 2027-01-01 15:47 | The user chose, after the PM gave both options, that the buttons of all dialogs are as wide as what they show, and accepts that they change their width with Tab | The requirement "Key hints in dialogs" of step 10h changes; the spec delta has it |
| 2027-01-01 19:03 | In the third trial the user said that the Enter hint still goes while the mouse button is down on the dialog, and asked why | The hint stays during the press too |
| 2027-01-01 20:21 | In the fourth trial the user rejected that the Enter hint jumps to "Cancel" while the mouse presses it, and asked for a proper solution | One rule in place of the single corrections: the mouse does not move Enter (design decision 7, the spec delta) |
| 2027-01-01 20:59 | Gate B: the user approved to merge and close the step once it is ready, with no further trial. The approval was given while the last review ran | Push, merge and archive follow when no needed finding is open and the PM has looked at the pictures of the press |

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
| dev-007 | developer | Claude Code / sonnet (role default) | none | A click on a dialog keeps the focus on its control | `d6170e0` | 2027-01-01 15:22 | 2027-01-01 15:46 | handed off | the dialog and its tests | none |
| dev-008 | developer | Claude Code / sonnet (role default) | none | Task 2.4, the width of dialog buttons | `d6170e0`, `diff=a551298e6ae2` | 2027-01-01 15:47 | 2027-01-01 15:54 | partial | the hint of dialog buttons, its tests and pictures | none |
| dev-009 | developer | Claude Code / sonnet (role default) | none | Task 2.4, the rest: the space between the hints, tests, pictures | `d6170e0`, `diff=7c56179ebd1b` | 2027-01-01 15:54 | 2027-01-01 16:04 | handed off | the hint of dialog buttons, its tests and pictures | none |
| qa-004 | QA | Claude Code / sonnet (role default) | none | Task 2.4 and the click on a dialog, with the full browser suite | `566b787`, `diff=29db931bec00` | 2027-01-01 16:04 | 2027-01-01 16:51 | handed off | `reports/qa-004.md`, `reports/evidence/qa-004/` | QA-071 to QA-090 |
| analysis-003 | code analyzer | Claude Code / opus (role default) | none | The same changes, source reading | `566b787`, `diff=29db931bec00` | 2027-01-01 16:04 | 2027-01-01 16:45 | handed off | `reports/analysis-003.md` | ANALYSIS-061 to ANALYSIS-080 |
| dev-010 | developer | Claude Code / sonnet (role default) | none | The fix of ANALYSIS-061 | `d6170e0`, `diff=29db931bec00` | 2027-01-01 16:51 | 2027-01-01 17:15 | handed off | the press on a dialog button, its tests | none |
| qa-005 | QA | Claude Code / sonnet (role default) | none | Recheck of ANALYSIS-061 | `566b787`, `diff=eaf4649dee05` | 2027-01-01 17:15 | 2027-01-01 17:31 | handed off | `reports/qa-004.md`, Re-verification | QA-073 to QA-090 |
| dev-011 | developer | Claude Code / sonnet (role default) | none | The fix of QA-073 | `d6170e0`, `diff=eaf4649dee05` | 2027-01-01 17:31 | 2027-01-01 17:38 | handed off | the return of the focus in a dialog, its tests | none |
| qa-006 | QA | Claude Code / sonnet (role default) | none | Recheck of QA-073 | `566b787`, `diff=424f1806081f` | 2027-01-01 17:38 | 2027-01-01 17:45 | handed off | `reports/qa-004.md`, Re-verification | QA-074 to QA-090 |
| dev-012 | developer | Claude Code / sonnet (role default) | none | The Enter hint stays while the mouse is down on a dialog | `e263052` | 2027-01-01 19:03 | 2027-01-01 19:22 | handed off | the focus in a dialog, its tests | none |
| qa-007 | QA | Claude Code / sonnet (role default) | none | Recheck: the Enter hint during a press | `566b787`, `diff=27a20f14b960` | 2027-01-01 19:22 | 2027-01-01 19:33 | handed off | `reports/qa-004.md`, Re-verification | QA-074 to QA-090 |
| analysis-004 | code analyzer | Claude Code / opus (role default) | none | The same correction, source reading | `566b787`, `diff=27a20f14b960` | 2027-01-01 19:22 | 2027-01-01 19:29 | handed off | `reports/analysis-003.md`, Re-verification | ANALYSIS-062 to ANALYSIS-080 |
| dev-013 | developer | Claude Code / sonnet (role default) | none | The fixes of ANALYSIS-062, ANALYSIS-063 and QA-074 | `e263052`, `diff=27a20f14b960` | 2027-01-01 19:33 | 2027-01-01 19:46 | handed off | the ring during a press, its tests | none |
| qa-008 | QA | Claude Code / sonnet (role default) | none | Recheck of ANALYSIS-062, ANALYSIS-063 and QA-074 | `566b787`, `diff=89e7303ea73d`, `untracked=1/df9468cb11e5` | 2027-01-01 19:46 | 2027-01-01 20:07 | handed off | `reports/qa-004.md`, Re-verification | QA-075 to QA-090 |
| dev-014 | developer | Claude Code / sonnet (role default) | none | Task 2.4: the mouse does not move Enter, and QA-072 | `8f9bda8` | 2027-01-01 20:21 | 2027-01-01 20:43 | handed off | the focus in a dialog, its tests | none |
| qa-009 | QA | Claude Code / sonnet (role default) | none | The rule for the mouse in every dialog, with the full browser suite | `566b787`, `diff=16f082906368` | 2027-01-01 20:43 | 2027-01-01 21:45 | handed off | `reports/qa-004.md`, Re-verification | QA-076 to QA-090 |
| analysis-005 | code analyzer | Claude Code / opus (role default) | none | The same rule, source reading | `566b787`, `diff=16f082906368` | 2027-01-01 20:43 | 2027-01-01 21:19 | handed off | `reports/analysis-003.md`, Re-verification | ANALYSIS-065 to ANALYSIS-080 |
| dev-015 | developer | Claude Code / sonnet (role default) | none | The findings of qa-009 and analysis-005 | `8f9bda8`, `diff=16f082906368` | 2027-01-01 21:45 | 2027-01-01 22:55 | handed off | the focus in dialogs, its tests | none |
| qa-010 | QA | Claude Code / sonnet (role default) | none | Recheck of the eight fixes | `566b787`, `diff=42ae43b3f307` | 2027-01-01 22:55 | 2027-01-01 23:39 | handed off | `reports/qa-004.md`, Re-verification | QA-081 to QA-090 |
| analysis-006 | code analyzer | Claude Code / opus (role default) | none | Recheck of ANALYSIS-065, ANALYSIS-066 and ANALYSIS-068 | `566b787`, `diff=42ae43b3f307` | 2027-01-01 22:55 | 2027-01-01 23:44 | handed off | `reports/analysis-003.md`, Re-verification | ANALYSIS-069 to ANALYSIS-080 |
| dev-016 | developer | Claude Code / sonnet (role default) | none | ANALYSIS-069, ANALYSIS-070 and QA-081 | `8f9bda8`, `diff=42ae43b3f307` | 2027-01-01 23:44 | 2027-01-02 00:06 | handed off | the focus in dialogs, the refusal of Enter, tests | none |
| qa-011 | QA | Claude Code / sonnet (role default) | none | Recheck of ANALYSIS-069, ANALYSIS-070 and QA-081 | `566b787`, `diff=df1d6bcc0183` | 2027-01-02 00:06 | 2027-01-02 01:28 | handed off | `reports/qa-004.md`, Re-verification | QA-083 to QA-090 |
| dev-017 | developer | Claude Code / sonnet (role default) | none | The fix of CI-001, a test only | `90c2736` | 2027-01-02 02:20 | 2027-01-02 02:20 | handed off | `ui/e2e/repository-tabs.spec.ts` | none |
| qa-012 | QA | Claude Code / sonnet (role default) | none | Light recheck of CI-001, a test only | `90c2736`, `diff=fa3e289c12b9` | 2027-01-02 02:20 | 2027-01-02 02:26 | handed off | `reports/qa-004.md`, Re-verification | QA-083 to QA-090 |

## Findings

Open 0 · deferred 9 · verified 22 · dismissed 3 · duplicate 3

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CI-001 | Validate run 53229629249, Windows | none: an older test of the tab colors | warning | yes: the hosted check has to pass | verified | developer | qa-012 |
| CI-002 | Validate run 53229629249, macOS | none: an older test of links in All files | warning | no: a Mac failure does not hold a close | deferred | PM | |
| ANALYSIS-061 | [analysis-003](analysis-003.md) | 2.4 / Key hints in dialogs | warning | yes: in WebKit a press on the left part of a button can click nothing, and macOS uses that engine | verified | developer | qa-005 |
| QA-071 | [qa-004](qa-004.md) | 2.4 / Key hints in dialogs | warning | yes, as ANALYSIS-061 | duplicate of ANALYSIS-061 | developer | pending |
| QA-072 | [qa-004](qa-004.md) | 2.4 / A click on a dialog keeps the focus | suggestion | yes, since the spec names it | verified | developer | qa-010 |
| QA-073 | [qa-004](qa-004.md), Re-verification | 2.4 / A click on a dialog keeps the focus | warning | yes: in WebKit the selected text of a question loses its selection on the release, and the requirement says that text stays selectable | verified | developer | qa-006 |
| ANALYSIS-062 | [analysis-003](analysis-003.md), Re-verification | 2.4 / A click on a dialog keeps the focus | warning | yes: a press in a second field shows two rings until the release | verified | developer | qa-008 |
| ANALYSIS-063 | [analysis-003](analysis-003.md), Re-verification | 2.4 / A click on a dialog keeps the focus | warning | yes: a field gets its focus back without its ring after text was selected | verified | developer | qa-008 |
| ANALYSIS-064 | [analysis-003](analysis-003.md), Re-verification | 2.4 / A click on a dialog keeps the focus | suggestion | no | dismissed: the code is gone | PM | analysis-005 |
| QA-074 | [qa-004](qa-004.md), Re-verification | 2.4 / A click on a dialog keeps the focus | warning | yes: the ring of some controls changes its distance during a press | verified | developer | qa-008 |
| QA-075 | [qa-004](qa-004.md), Re-verification | 2.4 / A click on a dialog keeps the focus | suggestion | no: seen only when forced | verified | developer | qa-009 |
| ANALYSIS-065 | [analysis-003](analysis-003.md), Run analysis-005 | 2.4 / The mouse does not move Enter | warning | yes: Enter during a press confirms a button that refuses Enter because work would be lost | verified | developer | analysis-006, qa-010 |
| ANALYSIS-066 | [analysis-003](analysis-003.md), Run analysis-005 | 2.4 / The mouse does not move Enter | suggestion | yes: after a selection Tab starts from the wrong place, so the mouse has moved it | verified | developer | analysis-006, qa-010 |
| ANALYSIS-067 | [analysis-003](analysis-003.md), Run analysis-005 | 2.4 / The mouse does not move Enter | suggestion | no | dismissed: withdrawn by the analyzer | PM | analysis-006 |
| ANALYSIS-068 | [analysis-003](analysis-003.md), Run analysis-005 | 2.4 / The mouse does not move Enter | suggestion | yes: a drag that leaves the dialog closes it, and typed text is lost; older than the change, but the new requirement covers a drag | verified | developer | analysis-006, qa-010 |
| QA-076 | [qa-004](qa-004.md), Re-verification | 2.4 / The mouse does not move Enter | warning | yes: in Edge a drag across a field moves Enter into it | verified | developer | qa-010 |
| QA-077 | [qa-004](qa-004.md), Re-verification | 2.4 / The mouse does not move Enter | warning | yes: Enter goes to "Install update" or "Cancel" when the focused button is disabled or removed | verified | developer | qa-010 |
| QA-078 | [qa-004](qa-004.md), Re-verification | 2.4 / The mouse does not move Enter | warning | yes: in Edge a press on the link to the release notes takes Enter | verified | developer | qa-010 |
| QA-079 | [qa-004](qa-004.md), Re-verification | 2.4 / The mouse does not move Enter | warning | no: a button that fills a field is meant to put the cursor there | dismissed: intended, the requirement names it now | PM | |
| QA-080 | [qa-004](qa-004.md), Re-verification | 2.4 / The mouse does not move Enter | warning | yes, as ANALYSIS-068 | duplicate of ANALYSIS-068 | developer | pending |
| QA-081 | [qa-004](qa-004.md), Re-verification | 2.4 / Enter does not pass to another action | warning | yes: after "Draft" by Enter the next Enter closes the stash prompt, and a typed name is lost; new with dev-015 | verified | developer | qa-011 |
| QA-082 | [qa-004](qa-004.md), Re-verification | 2.4 / Enter does not pass to another action | warning | no: older than the change and rarely met; a held Enter makes a stash, and nothing is lost | deferred | PM | |
| ANALYSIS-069 | [analysis-003](analysis-003.md), Run analysis-006 | 2.4 / Enter does not pass to another action | warning | yes: Shift+Enter confirms a removal that loses work; older than the change | verified | developer | qa-011 |
| ANALYSIS-070 | [analysis-003](analysis-003.md), Run analysis-006 | 2.4 / The mouse does not move Enter | warning | yes: a press on a disabled checkbox takes Enter away | verified | developer | qa-011 |
| ANALYSIS-071 | [analysis-003](analysis-003.md), Run analysis-006 | 2.4 / The mouse does not move Enter | suggestion | no | deferred | PM | |
| ANALYSIS-072 | [analysis-003](analysis-003.md), Run analysis-006 | 2.4 / the requirements | suggestion | no | verified: the PM corrected the text of the requirement | PM | PM |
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

### 2027-01-01 15:22 · Two remarks from the second trial

- A click on a part of a dialog that takes no focus moved the focus to the dialog itself, so Enter did nothing and its hint went. This is older than the step and shows in every dialog; the PM takes it here, because the user met it in this question.
- The free room in the buttons is the requirement "Key hints in dialogs" of step 10h.

### 2027-01-01 15:46 · The click on a dialog corrected

- dev-007: after a click on a part of a dialog that takes no focus, the control that had the focus gets it back, so Enter and its hint stay. Text in a dialog can still be selected. Both new tests failed with the old code. On Windows: 1,444 interface unit tests, the Release build, the format check and 38 spec files in Edge (611 passed, 35 skipped) passed.
- Known limit: in the windows that remove, clean up and create worktrees, a click on text inside a scrolling part still gives the focus to that part.
- QA's recheck waits for the user's answer about the width of the buttons, so that one run covers both.

### 2027-01-01 15:54 · The width of dialog buttons: a click could miss

- dev-008 stopped, as the assignment asked: without the free room, "Cancel" moved 3 px while the mouse pressed it, and a press at its left edge clicked nothing. With 6 px in place of 3 between the two hints no click missed in the dialogs that it tried.
- The PM accepts the 6 px (design decision 6). dev-009 finishes the task.

### 2027-01-01 16:04 · Task 2.4 handed off, review started

- dev-009: the two spaces are one value in the styles, so they cannot come apart. 256 presses near the edges in the push question and the update panel reached their button. On Windows: 1,444 interface unit tests, the Release build, the format check and nine spec files in Edge (130 passed) passed.
- Known limit: when the buttons of a question wrap onto two rows, and a branch name has one of a few exact lengths, a press at the edge can click nothing. It clicks no other button, and the next click works.
- Every dialog changed, so QA runs the full browser suite once more on this target, and the code analyzer reads the new code. No .NET code changed since qa-002.

### 2027-01-01 16:45 · Analyzer's report on the dialogs triaged

- analysis-003: one finding. WebKit does not focus a button that is pressed, so the hint leaves the other button and the pressed one moves 18 px. The fix goes to the developer after the end of the QA run.

### 2027-01-01 16:51 · QA's report on the dialogs triaged

- qa-004 on Windows: the full browser suite in Edge passed (803 passed, 139 skipped), with 1,444 interface unit tests, the Release build, the format check and hygiene. In WebKit five spec files gave 71 passed, 4 skipped and 1 failed: the press at the left edge of a button.
- QA-071 is the same defect as ANALYSIS-061. QA-072 is a suggestion about older behavior and is deferred.

### 2027-01-01 17:15 · ANALYSIS-061 fixed

- dev-010: a press on an enabled button of a dialog focuses that button in both engines. The test at the left edge failed in WebKit before and passes now. On Windows, eight spec files gave 120 passed and 8 skipped in each engine.
- One test of the change, "Discard all asks", failed now and then, because the test read the status with Git while the app discarded. The app refused the discard and changed nothing. The test now reads without a lock: 30 of 30 passed.

### 2027-01-01 17:31 · ANALYSIS-061 verified, QA-073 opened

- qa-005 on Windows: eight spec files gave 127 passed and 18 skipped in each engine, and the presses at the edges reached their buttons. In the stash prompt the long run in WebKit ended early, because the page of the probe crashed; a short one passed.
- QA reported one defect with no ID; the PM gave it QA-073. The return of the focus (dev-007) drops the selected text of a question in WebKit. Edge keeps it. First fix round.

### 2027-01-01 17:38 · QA-073 fixed

- dev-011: the button takes the focus back and the selection is put back, so both stay. The new test failed in WebKit before. On Windows, four spec files gave 66 passed and 4 skipped in each engine.

### 2027-01-01 17:45 · QA-073 verified, the corrections accepted

- qa-006 on Windows: three spec files gave 41 passed and 2 skipped in each engine, and the selected text of a question can be copied in both. No finding is open.
- The full browser suite ran in qa-004, before the fixes of ANALYSIS-061 and QA-073. Both touch only the press and the focus in a dialog, and the specs of the dialogs ran after them; the hosted check runs the full suite after the push.

### 2027-01-01 19:03 · A remark from the third trial

- The corrections are committed as `e263052`, and the user tried the package of it. The focus comes back only on the release of the mouse, so the Enter hint goes for the time of the press. The PM sends it to the developer.

### 2027-01-01 19:22 · The hint during a press handed off

- dev-012: the focus still moves during a press, because in Edge a drag selects no text when the button takes the focus back at once. The hints and the ring are drawn for the control that gets the focus back. On Windows, six spec files gave 105 passed and 6 skipped in each engine. The new test failed with the old code.
- Known limits: Enter does nothing while the mouse is down, and a text field of a prompt is without focus while text of the dialog is selected.

### 2027-01-01 19:29 · Analyzer's reading of the press triaged

- analysis-004 confirms ANALYSIS-061 by reading. ANALYSIS-062 and ANALYSIS-063 are changes of the ring that a user sees, the kind of fault that the user reported, so both get a fix after the end of the QA run. ANALYSIS-064 works today and is deferred.
- Known limit: when another window takes the focus during a press, the hint can stay until the next click although Enter does nothing.

### 2027-01-01 19:33 · QA's recheck of the press triaged

- qa-007 on Windows: the hint and the width of the buttons stay during a press. Five spec files gave 82 passed and 4 skipped in each engine. QA-074 is a third fault of the ring; one run fixes all three, the first fix round of each.

### 2027-01-01 19:46 · The three faults of the ring fixed

- dev-013: the control's own ring is noted at the press and drawn while the dialog has the focus. On Windows, five spec files gave 99 passed and 6 skipped in each engine. The new tests of QA-074 and ANALYSIS-063 failed with the old code in both engines; the one of ANALYSIS-062 was tried with the old rule in WebKit only.
- No test covers that a button that gets the focus through `autofocus` shows no new ring; QA looks at it.

### 2027-01-01 20:07 · The ring verified, waiting at gate B again

- qa-008 on Windows: five spec files gave 81 passed and 4 skipped in each engine, and the ring of every control that QA tried stays the same during a press. QA-075 is deferred: a held button that is disabled during a press and had a ring passes the ring to "Cancel".
- The PM commits the correction and makes a fourth trial package, in a folder of its own. The full browser suite did not run after it; the hosted check runs it after the push.

### 2027-01-01 20:21 · The rule for the mouse changed

- The PM had accepted that a pressed button takes the focus (ANALYSIS-061). The checks then looked at whether the click reaches the button, and not at the hint that jumps. The new rule removes the cause, and QA checks a table of every mouse action on every part of a dialog.

### 2027-01-01 20:43 · One rule for the mouse handed off

- dev-014: a press on a button moves no focus, so the pressed button never gets the hint. Focusing the pressed button, the shared press state and the equal spaces are gone. On Windows, ten spec files gave 151 passed and 10 skipped in each engine; the table of mouse actions failed on `8f9bda8`.
- A disabled button of a dialog shows no tooltip any more. Only "Draft" of the stash prompt had one, and its text stands below the button too.

### 2027-01-01 21:19 · The analyzer's reading of the rule triaged

- analysis-005: one simple rule, and no sound design with clearly fewer parts that keeps the text selectable. ANALYSIS-065 is a question of safety. ANALYSIS-066 and ANALYSIS-068 break the new requirement, so they get a fix too, after the end of the QA run.

### 2027-01-01 21:45 · QA's attempt to break the rule triaged

- qa-009 on Windows: the full browser suite in Edge (805 passed, 139 skipped), eleven spec files in WebKit (190 passed, 22 skipped) and 1,444 interface unit tests passed. The press on "Cancel" is right in both engines. The PM compared the pictures: only the mascot and the tint of the pressed button change.
- QA still broke the rule in the stash and tag prompts, the update panel and on disabled buttons. One run fixes these with the findings of analysis-005.
- QA-079 is intended: the chip of a branch group, "Draft" and the switch of a theme page put the cursor into the field that the user needs next. The PM wrote that into the requirement.

### 2027-01-01 22:55 · The gaps in the rule fixed

- dev-015: all seven items pass in both engines, and the probes of qa-009 find no change in eleven dialogs. On Windows, ten spec files gave 156 passed and 10 skipped in each engine.
- Changed behavior: when a draft of the stash message starts from the focused "Draft", the focus waits on "Cancel" and not in the name field.

### 2027-01-01 23:39 · QA's recheck of the rule triaged

- qa-010 on Windows: no change by the mouse in 26 dialogs and views, in both engines. The full browser suite in Edge (809 passed, 139 skipped), eleven spec files in WebKit (194 passed, 22 skipped), 1,444 interface unit tests, the Release build, the format check and hygiene passed.
- QA-081 comes from the choice to give a lost focus to "Cancel". It goes to the dialog with no hint instead. QA-082 is deferred.
- QA removed temporary folders that may have belonged to the running probe of analysis-006, so the PM checks that run's report for it.

### 2027-01-01 23:44 · The analyzer's recheck triaged

- analysis-006 confirms its three findings as fixed, and finds no fault in the plan for QA-081. The first run of its probe was broken by QA's cleanup, so only the second run counts.
- ANALYSIS-069 is older than the change, but it can lose work, and this change states the rule that it breaks. It gets a fix.

### 2027-01-02 00:06 · The three last fixes handed off

- dev-016: all three pass in both engines. On Windows, ten spec files gave 161 passed and 10 skipped in each engine.

### 2027-01-02 01:28 · The last recheck, accepted by the PM

- qa-011 on Windows: ANALYSIS-069, ANALYSIS-070 and QA-081 are verified, with no new finding. In 26 dialogs and views, 1,616 mouse actions changed nothing in each engine. Six spec files gave 111 passed and 8 skipped in each engine; 1,444 interface unit tests, the Release build, the format check and hygiene passed.
- The PM looked at the pictures of the question before ignoring: the Enter hint stays on "Ignore" before a press, with the mouse held on "Cancel" and on the text, and after the release.
- The full browser suite ran in qa-010, before the last three fixes. Those touch only dialogs, whose specs ran again; the hosted check runs the full suite after the push. No .NET code changed since qa-002, so its .NET results carry forward.
- Under the approval of gate B the PM commits, pushes and merges after the hosted check.

### 2027-01-02 02:20 · The hosted check failed on Windows

- Validate run 53229629249 on `90c2736`: 813 browser tests passed, 139 were skipped and one failed, "a repository opened alone has no color until one is chosen" in `repository-tabs.spec.ts`. The steps before it passed, among them the .NET tests; the steps after it did not run.
- CI-001: after a reload the test measures the tabs without waiting for the name of the app, which the page gets from the backend. The recorded page shows an empty name just before the measurement and the name after it. The tabs then stand 2 px further right. The app is right, and step 10k does not touch the tab bar. The PM has the test corrected here, as in step 10j, and does not repeat the check without a correction.
- CI-002: in the same run the macOS job gave 808 passed, 144 skipped and one failed, "a link to a folder opens like a folder in All files" in `worktree-creation.spec.ts`. A row stays open after a click, just after a folder behind the link was deleted. Step 10k does not change the file list, and the macOS job of step 10j passed; the cause is not known. It goes on the macOS checklist.

### 2027-01-02 02:26 · CI-001 verified

- dev-017: the helper that measures the tabs waits for the name of the app. qa-012 on Windows: with the name arriving between the two measurements the old test fails and the corrected one passes, and a color that moves the tabs still fails it. The spec file gave 44 passed and 12 skipped in Edge; in the developer's run also in WebKit.

### 2027-01-02 03:11 · Merged and archived

- Validate run 53235652379 on `cdd4615`: every step of the Windows job passed, the full browser suite, the smoke tests and the release package included. The macOS job still ran at the merge, which does not wait for it.
- Merged into `main` with `27d4859`. The three spec deltas are in the main specs, and the change is archived.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| CI-002 | A click on a linked folder did not close it once in the hosted Mac check | macOS checklist, section of step 10k |
| ANALYSIS-004 | The menu reads the lists again where the headers and the panel use the shown ones | Roadmap, completion note of step 10k |
| ANALYSIS-005 | With a commit selected, the lists are read a second time when an entry is chosen; kept as the safer choice | Roadmap, completion note of step 10k |
| ANALYSIS-006 | The method that ignores files is a copy of the one that writes files | Roadmap, completion note of step 10k |
| ANALYSIS-007 | Small copies of one rule in the lists of the uncommitted changes | Roadmap, completion note of step 10k |
| ANALYSIS-008 | The writer checks for requests that the app never sends | Roadmap, completion note of step 10k |
| ANALYSIS-031 | A counter that drops older menus has no work any more | Roadmap, completion note of step 10k |
| ANALYSIS-071 | One line of style can replace the check of the place of a disabled button | Roadmap, completion note of step 10k |
| QA-082 | A held Enter on "Draft" or on "Stash changes with a message" makes a stash at once; older than the step | Roadmap, completion note of step 10k |

## Completion

- Current reports: `qa-004.md` with its rechecks up to qa-012, `analysis-003.md` with its rechecks up to analysis-006; `qa-002.md` and `analysis-002.md` for the .NET code, which did not change after them
- Acceptance: accepted by the PM on 2027-01-02; gate B passed by the user on 2027-01-01, with no trial of the last build
- Findings: 22 verified, 9 deferred, 3 dismissed, 3 duplicates, none open
- Gaps not verified: a real Mac; the last build in the real window by a person
- OpenSpec tasks: 8 of 8 done
- Commits on `change/act-on-uncommitted`: `902b2d1`, the change; `d6170e0`, `e263052`, `8f9bda8` and `591c581`, the corrections of the dialogs; `90c2736`, the records; `cdd4615`, the test of the tab colors; merged into `main` with `27d4859`
- Hosted check: Validate run 53235652379 on `cdd4615`, Windows passed; the earlier run 53229629249 failed (CI-001, CI-002)
