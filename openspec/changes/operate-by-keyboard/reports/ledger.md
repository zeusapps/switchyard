Ledger format: 1

# Ledger: operate-by-keyboard

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-28 18:42
- Stage: 2. Build 12, after the user's trial at gate B: the panel keys, TRIAL-001, TRIAL-002. Gate B is not approved; nothing is pushed
- Target: head=83308f1 baseline=9c79b06 files=87 diff=63d6d0856620 untracked=25/fdbdb994bcba (the finished change after Build 11; the head moves with record commits only)
- Waiting for the user: for TRIAL-002, where the focus was and how many changes the code files had; later again the word on the choices made in the user's place and the approval of the push and the merge
- Next: the handoff of Build 12; QA rechecks it; a new trial package; gate B again. After the approval: push `change/operate-by-keyboard`, wait for Validate on the pushed commit, merge, archive, the completion note with the follow-ups, the clean-up of the branch and the trial folder, the trial package, the commit of the change, the push of the branch for Validate, the report for gate B

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-28, afternoon
- Since (UTC): 2026-12-28 15:05
- Previous owner: PM session of 2026-12-27, evening and night, which ended with the pause of 09:50

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-19 | The user asked to operate the whole app by keyboard: a key map, shortcuts shown in menus and the command panel, and moving between the panels by keys | Roadmap step 10a |
| 2026-12-26 | In the changed files list, Up and Down show the file at once | Part of step 10a |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | The first plan; it waited at gate A |
| 2026-12-27 evening | The keyboard is a main way to use the app: checking commits, reviewing changes, staging and unstaging by series of strokes that are easy to remember. Buttons show small indicators of their keys. Think in scenarios. A screen for the keys, reached from the command panel | The first plan is too narrow; it is rewritten |
| 2026-12-27 evening | Keys that lie apart on the keyboard lead to wrong strokes; take the whole keyboard into account, not one pair | The default keys are chosen by where the hands are |
| 2026-12-27 evening | The user does not know yet which keys are right and will find out by using them. The foundation must be right; the mapping is secondary | Commands, one key map and the user's own key file with a command that reads it again. The default keys are a first draft |
| 2026-12-27 evening | Key hints on buttons are always visible | Design decision 4 |
| 2026-12-27 evening | No window for editing keys in this step; later | The key file is the way in this step |
| 2026-12-27 evening | The user allows the PM to plan and build `operate-by-keyboard` during the night. Where two options are reasonable the PM chooses and lists each choice in the morning. The PM may push the branch so that Validate runs. No merge, no archive, no release | Unattended work on `operate-by-keyboard`, up to gate B |
| 2026-12-27 evening | The main scenario, step by step: go to the uncommitted changes, look over the file list, choose a file, go through the files in order, read a file's content, the whole file or only the changes, side by side or not, stage the file when it is right, commit, push | The specs are built on this scenario |
| 2026-12-27 evening | The user read the plan page with the scenario, the foundation and the first draft of the keys, and told the PM to start | The page is approved |
| 2026-12-27 21:31 | In the user's place: Gate A, the detailed plan approved. It holds more than the page: design decisions 5 to 17 and 19. The other option: wait for the user | Build may start |
| 2026-12-27 21:31 | In the user's place: a key series waits with no time limit while its strip is shown. The other option: it ends by itself after a pause | Design decision 5 |
| 2026-12-27 21:31 | In the user's place: a key that the strip does not list ends the series and runs nothing. The other option: that key then runs its usual command | Design decision 5 |
| 2026-12-27 21:31 | In the user's place: after a refused git action the focus stays where it was, and the notice is reached by the panel keys. The other option: the focus jumps onto the notice | Design decision 15 |
| 2026-12-27 21:31 | In the user's place: the app never rewrites a key file that exists; "Open key file" makes one with the current keys when there is none. The other option: the app keeps the file complete and current | Design decision 3 |
| 2026-12-27 21:31 | In the user's place: QA reviews after group A and at the end, not after each group. The other option: a review after every group, which the night does not hold | Review settings of the brief |
| 2026-12-27 22:31 | In the user's place: the second stroke of a series also counts while the main modifier is still held. The other option, which the developer had built: it ends the series and runs nothing | Build 2 changes it |
| 2026-12-27 22:31 | In the user's place: a mouse click, or the window losing the focus, ends a series. The other option, which the developer had built: the strip stays until a key | Build 2 changes it |
| 2026-12-27 22:31 | In the user's place: Escape in a text field does not close the diff or go back; it stays the field's own. Today Escape closes the diff also from the commit message. The other option: keep that | Group B builds it with go back |
| 2026-12-27 22:31 | In the user's place, for the first draft of the keys on a Mac: Cmd+0 goes to the uncommitted changes, because the system takes Cmd with the key left of 1; Backspace discards, because a Mac's delete key sends it. The other options: Cmd+Escape; no key on a Mac | The key map |
| 2026-12-27 23:12 | In the user's place: "Open key file" makes a file in which every command stands with its current key as a commented line. The other option, which the first plan had: write every key as a real entry, so that a later change of a default would not reach the user | Design decision 3 and one scenario of the spec are revised; Build 3 |
| 2026-12-27 23:12 | In the user's place: badges are hidden where there is no room: a file list narrower than 345 px, a diff narrower than 520 px, the Open badge in a window narrower than 950 px. The other option: let the rows overflow or wrap | As the developer built it |
| 2026-12-27 23:12 | In the user's place: the key file has no separate keys for Windows and macOS. The other option: two fields for each command | As the developer built it |
| 2026-12-28 00:20 | In the user's place: going in from a commit lands on its first file and shows that file's diff at once, as the arrows do. The other option, which the developer had built: the focus lands on the file and the graph stays until an arrow or a second go in | Build 5 changes it |
| 2026-12-28 00:20 | In the user's place: every key that moves the cursor of the changed files list to a file shows it: also Home, End, Page Up and Page Down. The other option, as built: only Up and Down | Build 5 changes it |
| 2026-12-28 00:20 | In the user's place: the key of the commit message, pressed while a commit of the history is selected, selects the uncommitted changes and goes to the message. The other option, as built: it says why it cannot run | Build 5 changes it |
| 2026-12-28 00:20 | In the user's place: the first go back from the diff lands on the file and leaves the diff shown; the second goes to the commit and closes it. The other option: close the diff on the first | As the developer built it |
| 2026-12-28 00:20 | In the user's place: the arrows inside the tab bar and the toolbar go around at the ends; the tab bar's row holds also Open, Commands and the theme buttons; all shown notices are one panel. The other options: stop at the ends; tabs only; one panel for each notice | As the developer built it |
| 2026-12-28 01:17 | In the user's place: after a stage, an unstage or a discard the cursor moves when the file has left the list, and a stroke in between does nothing, so that no file is staged unseen. The other option: move at the stroke | As the developer built it |
| 2026-12-28 01:17 | In the user's place: the badges of a row's Stage and Discard buttons show only while the list has the keyboard focus. Shown always on the cursor's row they widened the buttons under the pointer, and a click meant for the row staged the file. The other option: always on the cursor's row | As the developer built it |
| 2026-12-28 01:17 | In the user's place: the commit key outside the message goes to the message also when nothing is staged, where the reason shows; "Commit" in the command panel does the same. The other options: say the reason and stay; commit at once from the panel | As the developer built it |
| 2026-12-28 01:17 | In the user's place: the list of the uncommitted changes keeps its cursor, marks and place when the staged or unstaged group appears or goes. Before, it went back to the top | As the developer built it |
| 2026-12-28 01:17 | In the user's place: after the last change of the working tree is discarded, the focus goes to the graph, as after a commit with nothing left. The design did not say | Build 6 builds it |
| 2026-12-28 01:58 | In the user's place: in the diff, lines are chosen with Shift and the arrows, and a plain arrow lets go of them; the old key that toggled one line has no default key. The other option: keep a toggle on another key | As the developer built it |
| 2026-12-28 01:58 | In the user's place: a first Space or Delete in the diff while the cursor or the chosen lines are out of view only brings them into view and writes nothing. The other option: act at once | As the developer built it |
| 2026-12-28 01:58 | In the user's place: after the whole file is staged by key from inside the diff, the next file shows; the hunk buttons clicked by the mouse do not move on. The other option: both move | As the developer built it |
| 2026-12-28 01:58 | In the user's place: "Whole file" stays for the next files while the app runs and is not kept over a restart. The other option: a saved preference | As the developer built it |
| 2026-12-28 02:34 | In the user's place: punctuation keys are matched by their place on the keyboard, as letters are. The other option: by the character, which made a key with Shift in the key file never work | Build 7; the known limit of QA-004 goes away |
| 2026-12-28 02:34 | In the user's place: the buttons of the next and previous file do what their keys do: the cursor lands on the first change and the focus goes into the diff, also after a mouse click. The other option: a click only opens the file | Build 7 |
| 2026-12-28 04:08 | In the user's place: in the key file a key is written by its unshifted sign with `Shift` spelled out, as `Mod+Shift+,`. A shifted sign such as `<` or `?` is refused and named in the notice. The other option: accept both spellings | As the developer built it in Build 7 |
| 2026-12-28 04:08 | In the user's place: in the short time after the cursor's file has left its group and before the lists are read again, Space and Delete do nothing and say nothing. The other option: a message for each stroke that was not taken | As the developer built it in Build 7 |
| 2026-12-28 04:08 | In the user's place: while the diff has the keyboard, the cursor's line has a filled number column, a bar on the left and a frame, and the header of the change that Space acts on is tinted with a bar. Chosen lines keep the thin frame. The other option: a full background on the cursor's line, which would hide the colors of added and removed lines | As the developer built it in Build 7; QA 3 judges it in light and dark |
| 2026-12-28 06:16 | In the user's place: when the cursor's file leaves the list because another program committed or reverted it, the cursor goes to the file that followed it, as after the user's own stage, and never to the first row. The other option: no cursor until the user moves, with Space doing nothing | Build 8 |
| 2026-12-28 07:12 | In the user's place, replaces the row above: when the cursor's file leaves because another program committed or reverted it, or because a mouse press in the diff took its last lines, the open diff stays and says that the file has no changes, the list draws no cursor on another row, no key writes, and the next Down or Up continues from the place where the file was. The cursor moves on by itself only after the user ran the command that writes the file: by key, the command panel, a menu or the list's own button. Why: an existing requirement of `repository-refresh` says that the diff says so and does not close, and Build 8's first version switched the diff to the next file. The other option: the cursor and the diff go to the next file, which needs the user's approval of a changed requirement | Build 8, corrected before the review |
| 2026-12-28 06:16 | In the user's place: the keys of "Stage all" and "Unstage all" do nothing while a file of their group is being written, as their buttons are disabled then. The other option: leave the repeat, which shows an error for a stage that worked | Build 8 |
| 2026-12-28 09:47 | The user is back and asked for a break. The PM stopped the one running review and starts nothing until the user says to go on | No run is active; the state is in Now |
| 2026-12-28 15:05 | The user told the PM to go on with the QA recheck | QA 5b starts; the unattended time ended when the user came back, so the PM asks again where two options are reasonable |
| 2026-12-28 15:20 | The user decided ANALYSIS-061: the fix is made now, in this change, with a narrow recheck. The other option: defer it to a follow-up | Build 10 after QA 5b ends, because the fix changes the target that QA 5b reviews |
| 2026-12-28 15:20 | The user accepted ANALYSIS-062 as a known limit: a cursor that nobody set can still go to another row when its file leaves, and the key writes the file that is drawn as the cursor. The other option: a fix in code | One sentence in the requirement "Nothing is staged unseen" and in design decision 12; no code |
| 2026-12-28 18:40 | The user's trial at gate B, in the real window on Windows: a tool on the user's computer takes Ctrl+1 to Ctrl+4 for the whole system. The user tried Alt+1 to Alt+4 by the key file and chose them as the keys of the four panels on Windows. The PM's part: a Mac keeps Cmd+1 to Cmd+4, as the PM proposed with the option | Design decision 20 and the README are changed; Build 12 changes the key map before any push |
| 2026-12-28 18:40 | The user reported from the trial: the key of the sidebar sometimes puts the focus on the mascot, and the arrows then do not reach the branches and the rest | TRIAL-001; Build 12 |
| 2026-12-28 18:40 | The user reported from the trial: in a code file the keys of the next and previous change switch the file, where in a Markdown file they step through the changes; the plain arrows switch the file too | TRIAL-002; Build 12 reproduces it first. The PM asked the user where the focus was and how many changes the files had |
| 2026-12-28 17:40 | The user told the PM to run the full .NET suite and to build the trial package with about 3 GB of memory free | Both ran |
| 2026-12-28 08:55 | In the user's place: the requirement "Stage and unstage by one key" and design decision 12 now say that the cursor moves on after the user's own command, and a new requirement "Nothing is staged unseen" holds the rule for a file that another program takes away and for a second stroke before the list shows the result. The other option: leave the plan's text as it was, which would contradict `repository-refresh` after the archive | The change's spec and design; `openspec validate --strict` passes |
| 2026-12-28 08:55 | In the user's place: the buttons of the cursor's row with their key badges never reach the middle of the row, so that a click on the row chooses the file; where they would not fit, the row shows no badges. The other option: wide buttons, with a click in the middle that stages the file | Build 9 |
| 2026-12-28 06:16 | In the user's place: in a narrow diff the hunk buttons show no key badges, so that "Discard hunk" stays whole; the keys still work and are on the shortcuts screen. The other option: a second row for the buttons | Build 8 |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / role default | none | Group A, first part: tasks A.1 to A.5 | `9c79b06`, identity files=0 | 2026-12-27 22:04 | 2026-12-27 22:29 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| Build 2 | developer | Claude Code / role default | none | Group A, second part: tasks A.6 to A.9; two corrections of the series | `9c79b06`, identity files=29 diff=78cba03a29bd untracked=5/fbff8e1e9ad3 | 2026-12-27 22:31 | 2026-12-27 23:09 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| Build 3 | developer | Claude Code / role default | none | One correction of task A.6: the key file that "Open key file" makes | `9c79b06`, identity files=60 diff=e9ec9cca3de1 untracked=13/4b31533f7d7a | 2026-12-27 23:12 | 2026-12-27 23:21 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| QA 1 | qa | Claude Code / role default | none | Group A, tasks A.1 to A.9: the full .NET suite, the interface unit tests, the full browser suite in Edge, the new spec in WebKit; screenshots | `9c79b06`, identity files=60 diff=788fb0ef5f54 untracked=13/300b5e3a081e | 2026-12-27 23:22 | 2026-12-27 23:43 | handed off | [qa-001.md](qa-001.md); model claude-sonnet-5-6 | QA-001..QA-020 (used 001-004) |
| Build 4 | developer | Claude Code / role default | none | Group B, first part: tasks B.1 to B.4; the fix of QA-001; Escape in a text field | `9c79b06`, identity files=60 diff=788fb0ef5f54 untracked=13/300b5e3a081e | 2026-12-27 23:45 | 2026-12-28 00:20 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| Build 5 | developer | Claude Code / role default | none | Group B, second part: tasks B.5 to B.8; three changes of Build 4's choices | `9c79b06`, identity files=69 diff=086084322b06 untracked=19/f9e0f8b7241d | 2026-12-28 00:20 | 2026-12-28 01:17 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| Build 6 | developer | Claude Code / role default | none | Group C: tasks C.1 to C.5; task D.1; the focus after the last discard; the hint of QA-002 | `9c79b06`, identity files=74 diff=5abdc17a28d2 untracked=21/74ef70a2da22 | 2026-12-28 01:17 | 2026-12-28 01:58 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| QA 2 | qa | Claude Code / role default | none | The finished change, final review: groups B and C in full, group A for regression; recheck of QA-001 and QA-002; the full suites; screenshots | `9c79b06`, identity files=82 diff=d3122f69e607 untracked=23/44267847e4bb | 2026-12-28 01:58 | 2026-12-28 02:32 | handed off | [qa-002.md](qa-002.md); model claude-sonnet-5-6 | QA-021..QA-040 (used 021-025) |
| Analysis 1 | code-analyzer | Claude Code / role default | none | The finished change, final review; targeted tests only | `9c79b06`, identity files=82 diff=d3122f69e607 untracked=23/44267847e4bb | 2026-12-28 01:58 | 2026-12-28 02:27 | handed off | [analysis-001.md](analysis-001.md); model claude-opus-5-6 | ANALYSIS-001..ANALYSIS-020 (used 001-015) |
| Build 7 | developer | Claude Code / role default | none | Fix round 1: ANALYSIS-001 to 006, QA-004, QA-021 to QA-025, and the line cursor's look | `9c79b06`, identity files=82 diff=d3122f69e607 untracked=23/44267847e4bb | 2026-12-28 02:34 | 2026-12-28 04:05 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| QA 3 | qa | Claude Code / role default | none | Recheck of fix round 1: QA-004, QA-021 to QA-025 and the look of the line cursor; the fault that Build 7 found outside its list; the two tests it named as unsteady; the full suites again; screenshots | `9c79b06`, identity files=82 diff=a2bf7bb31623 untracked=23/27a300061f4d | 2026-12-28 04:08 | 2026-12-28 06:10 | handed off | [qa-003.md](qa-003.md); model claude-sonnet-5-6; stopped once at its turn limit and was continued | QA-041..QA-060 (used 041, 043, 044) |
| Analysis 2 | code-analyzer | Claude Code / role default | none | Recheck of ANALYSIS-001 to ANALYSIS-006 and of what fix round 1 changed; targeted tests only | `9c79b06`, identity files=82 diff=a2bf7bb31623 untracked=23/27a300061f4d | 2026-12-28 04:08 | 2026-12-28 04:33 | handed off | [analysis-002.md](analysis-002.md); model claude-opus-5-6 | ANALYSIS-021..ANALYSIS-040 (used 021-023) |
| Build 8 | developer | Claude Code / role default | none | Fix round 2: ANALYSIS-001 (its last round), ANALYSIS-021, ANALYSIS-023, QA-041, QA-043, QA-044, and the slow test of `diff-keys.spec.ts` | `9c79b06`, identity files=82 diff=a2bf7bb31623 untracked=23/27a300061f4d | 2026-12-28 06:16 | 2026-12-28 07:37 | handed off | handoff in History; model claude-sonnet-5-6; two corrections by the PM before the review | none |
| QA 4 | qa | Claude Code / role default | none | Recheck of fix round 2: QA-041, QA-043, QA-044; the behavior of ANALYSIS-001, 021 and 023; the main scenario by hand; the full suites; screenshots | `9c79b06`, identity files=85 diff=514d3519a77f untracked=23/0e2f4ccc3823 | 2026-12-28 07:40 | 2026-12-28 08:46 | handed off | [qa-004.md](qa-004.md); model claude-sonnet-5-6 | QA-061..QA-080 (used 061, 062) |
| Analysis 3 | code-analyzer | Claude Code / role default | none | Recheck of ANALYSIS-001, ANALYSIS-021 and ANALYSIS-023 and of what fix round 2 changed; targeted tests only | `9c79b06`, identity files=85 diff=514d3519a77f untracked=23/0e2f4ccc3823 | 2026-12-28 07:40 | 2026-12-28 08:20 | handed off | [analysis-003.md](analysis-003.md); model claude-opus-5-6 | ANALYSIS-041..ANALYSIS-060 (used 041-043) |
| Build 9 | developer | Claude Code / role default | none | Fix round 3: ANALYSIS-021 (its last round), QA-061, QA-062, and three sentences of `docs/architecture.md` | `9c79b06`, identity files=85 diff=514d3519a77f untracked=23/0e2f4ccc3823 | 2026-12-28 08:55 | 2026-12-28 09:23 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| QA 5 | qa | Claude Code / role default | none | Recheck of fix round 3: QA-061, QA-062; the behavior of ANALYSIS-021 with two tabs; the full suites on the final target; screenshots | `9c79b06`, identity files=86 diff=63d6d0856620 untracked=24/3b92142b4274 | 2026-12-28 09:28 | 2026-12-28 09:47 | stopped by the PM for the user's break, with its suites still running; can be continued | [qa-005.md](qa-005.md), a draft with open places; model claude-sonnet-5-6 | QA-081..QA-100 (none used so far) |
| Analysis 4 | code-analyzer | Claude Code / role default | none | Recheck of ANALYSIS-021 and of what fix round 3 changed; targeted tests only | `9c79b06`, identity files=86 diff=63d6d0856620 untracked=24/3b92142b4274 | 2026-12-28 09:28 | 2026-12-28 09:38 | handed off | [analysis-004.md](analysis-004.md); model claude-opus-5-6 | ANALYSIS-061..ANALYSIS-080 (used 061, 062) |
| QA 5b | qa | Claude Code / role default | none | Finishes the draft of QA 5 with a new agent, because the first one ended with its session: the full suites on the final target, the verdict on QA-062, the table of checks, the result, the identity at the end | `9c79b06`, identity files=86 diff=63d6d0856620 untracked=24/3b92142b4274 | 2026-12-28 15:06 | 2026-12-28 15:56 | handed off | [qa-005.md](qa-005.md), complete; model claude-sonnet-5-6 | QA-081..QA-100, the range of QA 5 (used 081) |
| Build 10 | developer | Claude Code / role default | none | Fix round 4 of the change, round 1 of each finding: ANALYSIS-061, QA-081, and the pattern of the middle-click test | `9c79b06`, identity files=86 diff=63d6d0856620 untracked=24/3b92142b4274 | 2026-12-28 15:58 | 2026-12-28 16:13 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| QA 6 | qa | Claude Code / role default | none | Narrow recheck of Build 10: QA-081, the behavior of ANALYSIS-061 in the built app, the corrected test pattern; the file list's unit tests, the three keyboard specs in Edge and WebKit, the two changed tests repeated in WebKit | `9c79b06`, identity files=87 diff=63d6d0856620 untracked=25/8c9889562094 | 2026-12-28 16:15 | 2026-12-28 16:34 | handed off | [qa-006.md](qa-006.md); model claude-sonnet-5-6 | QA-101..QA-120 (used 101) |
| Analysis 5 | code-analyzer | Claude Code / role default | none | Recheck of ANALYSIS-061 and of what Build 10 changed; targeted unit tests only | `9c79b06`, identity files=87 diff=63d6d0856620 untracked=25/8c9889562094 | 2026-12-28 16:15 | 2026-12-28 16:32 | handed off | [analysis-005.md](analysis-005.md); model claude-opus-5-6 | ANALYSIS-081..ANALYSIS-100 (none used) |
| Build 11 | developer | Claude Code / role default | none | Fix of QA-101: a margin in the rule of `badge-room.ts`, with tests | `9c79b06`, identity files=87 diff=63d6d0856620 untracked=25/8c9889562094 | 2026-12-28 16:38 | 2026-12-28 16:50 | handed off | handoff in History; model claude-sonnet-5-6 | none |
| QA 7 | qa | Claude Code / role default | none | Recheck of QA-101: the click at the middle of the cursor's row at 950 to 985 px in Edge and WebKit; the file list's unit tests; `keyboard-operation` in both browsers | `9c79b06`, identity files=87 diff=63d6d0856620 untracked=25/fdbdb994bcba | 2026-12-28 16:52 | 2026-12-28 17:07 | handed off | [qa-007.md](qa-007.md); model claude-sonnet-5-6 | QA-121..QA-140 (none used) |

## Findings

Open 2 · deferred 12 · verified 26 · dismissed 1 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TRIAL-001 | the user's trial at gate B, real window, Windows | B.1; Move between the panels | warning | yes: the key of the sidebar sometimes lands on the mascot, and the arrows then reach no entry of the sidebar | assigned (fix round 1 of 2) | Build 12 | pending |
| TRIAL-002 | the user's trial at gate B, real window, Windows | C.2; Step through the changes | warning | yes, if it is reproduced: in a code file the keys of the next and previous change switch the file | assigned for reproduction and fix (fix round 1 of 2) | Build 12 | pending |
| QA-101 | [QA 6](qa-006.md) | A.7; Key hints; decision 4 | warning | was blocking: at a window of 959 to 962 px "Stage" of the cursor's row started less than 2 px right of the middle, and a click at the exact middle pressed it | verified | Build 11 | [QA 7](qa-007.md): no click within 2 px of the middle wrote anything, at 950 to 985 px in Edge and at two ranges in WebKit |
| ANALYSIS-061 | [Analysis 4](analysis-004.md) | A.7; Key hints; the remainder of QA-061 | suggestion | no; the user asked for the fix | verified | Build 10 | [Analysis 5](analysis-005.md): in the code, by a probe; [QA 6](qa-006.md): in the built app, the badges follow a new width with no key |
| QA-081 | [QA 5](qa-005.md) | B.8; the keyboard specs in WebKit | warning | was blocking: a test of this change failed once in WebKit on a lock of git's index that the test's own read likely held | verified | Build 10 | [QA 6](qa-006.md): the three keyboard specs 27 of 27 three times in WebKit, the failed test 20 of 20; every polled read has the flag |
| QA-061 | [QA 4](qa-004.md) | A.7; Key hints; changed-files, open by mouse | warning | was blocking: after keys, a click in the middle of the cursor's row staged the file | verified | Build 9 | [QA 5](qa-005.md): 24 clicks at three widths and two panel widths in both groups |
| QA-062 | [QA 4](qa-004.md) | B.8; the keyboard specs in WebKit | warning | was blocking: a test of this change failed once in ten runs in WebKit | verified | Build 9 | [QA 5](qa-005.md): 30 of 30 in WebKit, and the fix meets the cause by reading |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | C.4 | suggestion | no | deferred | PM | none |
| ANALYSIS-021 | [Analysis 2](analysis-002.md) | B.5; decision 12; Nothing is staged unseen | warning | was blocking: after a change of the tab and back, a file taken away by another program put the cursor on the first row, and Space wrote it | verified (fix round 2 of 2) | Build 9 | [Analysis 4](analysis-004.md): verified in the code, 30 probes; the draft of [QA 5](qa-005.md): holds in the built app with two tabs |
| ANALYSIS-062 | [Analysis 4](analysis-004.md) | Nothing is staged unseen; decision 12 | suggestion | no | dismissed: the user accepted it as a known limit on 2026-12-28; the requirement has a sentence and a scenario for it, and decision 12 names it | PM | none |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | C.1 to C.3 | suggestion | no | deferred | PM | none |
| ANALYSIS-009 | [Analysis 1](analysis-001.md) | A.2; decision 1 | suggestion | no | deferred | PM | none |
| ANALYSIS-010 | [Analysis 1](analysis-001.md) | A.5, A.6 | suggestion | no | deferred | PM | none |
| ANALYSIS-011 | [Analysis 1](analysis-001.md) | C.2, C.4 | suggestion | no | deferred | PM | none |
| ANALYSIS-012 | [Analysis 1](analysis-001.md) | B.1 | suggestion | no | deferred | PM | none |
| ANALYSIS-013 | [Analysis 1](analysis-001.md) | B.3, C.2 | suggestion | no | deferred | PM | none |
| ANALYSIS-014 | [Analysis 1](analysis-001.md) | A.4, A.7 | suggestion | no | deferred | PM | none |
| ANALYSIS-015 | [Analysis 1](analysis-001.md) | the first bundle | suggestion | no | deferred | PM | none |
| ANALYSIS-022 | [Analysis 2](analysis-002.md) | A.6; One key map | suggestion | no | deferred | PM | none |
| ANALYSIS-041 | [Analysis 3](analysis-003.md) | decision 12 | suggestion | no | deferred | PM | none |
| ANALYSIS-042 | [Analysis 3](analysis-003.md) | Stage and unstage by one key | suggestion | no | deferred | PM | none |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | B.5; decision 12; Nothing is staged unseen | warning | yes, until fixed | verified | Build 8 | [Analysis 3](analysis-003.md) in the code; [QA 4](qa-004.md) in the built app |
| ANALYSIS-023 | [Analysis 2](analysis-002.md) | Every key runs a command | suggestion | no | verified | Build 8 | [Analysis 3](analysis-003.md); [QA 4](qa-004.md) |
| ANALYSIS-043 | [Analysis 3](analysis-003.md) | Stage and unstage by one key; decision 12 | suggestion | no | verified | PM | the PM: a planning text; `openspec validate --strict` passes |
| QA-044 | [QA 3](qa-003.md) | A.7; Key hints | warning | yes, until fixed | verified | Build 8 | [QA 4](qa-004.md) |
| QA-041 | [QA 3](qa-003.md) | B.4, B.8; the keyboard specs in WebKit | warning | yes, until fixed | verified | Build 8 | [QA 4](qa-004.md) |
| QA-043 | [QA 3](qa-003.md) | C.3; the full browser suite | warning | yes, until fixed | verified | Build 8 | [QA 4](qa-004.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | A.5, A.6; One key map | warning | yes, until fixed | verified | Build 7 | [Analysis 2](analysis-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | A.3; Keys do not fight with typing | warning | yes, until fixed | verified | Build 7 | [Analysis 2](analysis-002.md) |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | A.6; The user's own keys | warning | yes, until fixed | verified | Build 7 | [Analysis 2](analysis-002.md); ANALYSIS-022 is what is left |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | B.6; Every key runs a command | warning | yes, until fixed | verified | Build 7 | [Analysis 2](analysis-002.md) |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | C.2; Every key runs a command | warning | yes, until fixed | verified | Build 7 | [Analysis 2](analysis-002.md) |
| QA-025 | [QA 2](qa-002.md) | B.3, B.4; Go in and go back; the full browser suite | warning | yes, until fixed | verified | Build 7 | [QA 3](qa-003.md) |
| QA-024 | [QA 2](qa-002.md) | A.7, B.5; staging by the mouse | warning | yes, until fixed | verified | Build 7 | [QA 3](qa-003.md); QA-044 and QA-061 are side effects of the fix |
| QA-023 | [QA 2](qa-002.md) | B.6, B.1; Commit and push by keys | warning | yes, until fixed | verified | Build 7 | [QA 3](qa-003.md) |
| QA-022 | [QA 2](qa-002.md) | C.4; Stage and unstage by one key | warning | yes, until fixed | verified | Build 7 | [QA 3](qa-003.md) |
| QA-021 | [QA 2](qa-002.md) | C.4; The diff by keyboard | suggestion | no | verified | Build 7 | [QA 3](qa-003.md) |
| QA-004 | [QA 1](qa-001.md) | A.6; The user's own keys | suggestion | no | verified | Build 7 | [QA 3](qa-003.md) |
| QA-001 | [QA 1](qa-001.md) | A.7; Key hints | warning | yes, until fixed | verified | Build 4 | [QA 2](qa-002.md) |
| QA-002 | [QA 1](qa-001.md) | A.3, A.4; One modifier rule | suggestion | no | verified | Build 6 | [QA 2](qa-002.md); Mac names by unit tests only |
| QA-003 | [QA 1](qa-001.md) | A.2; Every key runs a command | suggestion | no | verified | PM | the PM: a planning text; the report judges the code's reason sound |

## History

### 2026-12-27 01:25 · Plan written

- The PM had the interface's key handling surveyed, read-only: eight global shortcuts in four places, no table of keys, five commands with a shortcut text, menus and button hints without one, two rules for the modifier, no key that moves to a panel, a diff that cannot always take the focus. The findings are in the design's Context.
- The plan added the capability `keyboard-operation` with nine requirements and changed "Choosing a file" of `changed-files`.
- Four choices were the user's: shortcuts not editable in this step; the default keys; the keys that move between the panels; arrows that show the file, with no switch.
- Step 10b adds three shortcuts of its own. Whichever of the two steps is built second puts them into the key map.

### 2026-12-27 21:31 · Plan rewritten after the user's direction

- The user gave the direction in five messages of this evening; the rows of User decisions hold them. The PM wrote an overnight plan page, the user commented on it line by line, and told the PM to start.
- The PM rewrote the proposal, the design (22 decisions), both spec deltas and the tasks. What changed against the first plan: the foundation of commands, one key map and the user's key file; single keys and key series, which the first plan excluded; key hints as badges on buttons; the main scenario with its needs (land on the first file, step across files, keep the place at a view switch, move on after staging, the focus after a commit, a reachable result of a push); Space stages in the changed files list.
- `keyboard-operation` now has 19 requirements. `openspec validate --strict` passes.
- The macOS menu bar and the window host are out of this change, so no visible check applies.
- The backend is touched for two things only: reading the key file from the data folder, and the preference that hides the badges.
- The work is wider than the first plan and may not fit one night. The groups are ordered so that each is useful alone.

### 2026-12-27 22:04 · The base, and Build 1 assigned

- Step 9d is merged and archived. The branch is on `main` at `9c79b06`, which is the base commit of this change; it holds the profile that the PM read. `9c79b06` is local on `main` and not pushed: it holds only the closing records of step 9d.
- The build runs in the main checkout. The planning worktree in the session's temporary folder is removed.
- Group A is too wide for one run, so it is two developer runs, one after the other: Build 1 with tasks A.1 to A.5 (the probe of the keys, the commands, the key map, the one handler, the series), Build 2 with A.6 to A.9 (the key file, the hints, the shortcuts screen, the browser spec). QA reviews group A after Build 2.
- Task A.1 must not open a window: the developer answers it from the window host's settings and code and from the test browsers, and names what only a real window can show.

### 2026-12-27 22:31 · Build 1 handed off; Build 2 assigned

- Target: head=f9abfc9 baseline=9c79b06 files=82 diff=d3122f69e607 untracked=23/44267847e4bb (the finished change)
- Built: the commands of design decision 1 in `actions.ts`; the key map (`layout/overlays/keymap.ts`) with chords, single keys and series; one key handler and the strip of a series (`layout/keyboard/`); the main modifier and the physical key in `shared/platform.ts`. The key handlers of the tab bar, the graph (find, Escape of a comparison, the menu key), the diff (Escape, Space), the file list (the mark and the menu key), the context menus and the commit box are gone. The texts of keys in the tab bar, the empty view, the commit box, the diff and the command panel come from the map.
- Commands that run: the command panel, open, close tab, the tab moves, find, fetch, pull, push, new branch, stash, unstash, stage all, unstage all, commit in the message, draft, continue and abort of an operation, end a comparison, close the diff, the next and previous file, side by side or one column, rendered or source, mark a file, choose a line, open the menu. Registered and "not available yet", for Build 2 and groups B and C: go in, go back, the next and previous change, stage or unstage, the whole file from the diff, discard, whole file or changes, tree or flat list, the uncommitted changes, the panel moves, the shortcuts screen, reload key map, open key file, show or hide key hints.
- Task A.1, with no window opened. Headless Edge and WebKit gave every default key to the page; the developer notes that this does not show what the system or the window host takes. The window host sets no accelerator setting, and the web view's own accelerator keys are on by default; the page stops them by refusing the default action. No list or tree finds entries by typed letters. Taken on a Mac: Cmd with the key left of 1 (the system moves between windows) and Cmd+Space (Spotlight; Ctrl+Space works there today). A Mac's delete key sends Backspace. Only a real window can show: F6 (the web view's own move between panes), Ctrl+G, Ctrl+Shift+S, Ctrl+Shift+U and F1 (Edge's own actions), and every key on a Mac.
- The developer's checks on Windows, quiet mode: 1,096 interface unit tests of 78 files, the build, the format check, and ten browser specs in Edge with 2 workers: 257 passed, 1 failed, 36 skipped; the failure was the developer's (Tab closed a menu), corrected, and the four affected specs passed again (111 passed, 16 skipped). Not run: WebKit, the full browser suite, a Mac.
- Changes of behavior that the developer names beyond the intended ones: letters follow the physical key; marks, line clicks and compare clicks take only the main modifier; find with an open diff closes the diff and shows the search, as the command does; a chord whose command cannot run says why in a notice; the modifiers must match exactly, so Ctrl+Alt+Enter no longer commits; the command panel has new entries. The PM takes them: each follows from design decisions 1, 2, 6 or 18. QA judges them in its review.
- Three conflicts with the design, decided by the PM. (1) Space in the diff chooses a line today and the design gives it to stage: group C moves the choice of lines to Shift with the arrows, as the plan page says, and Space stages. (2) Escape in a text field still closes the diff: decided in the user's place, see User decisions; group B builds it. (3) The commit key is bound in the message only: group B widens it, as planned.
- Two choices of the developer on the series are changed in the user's place, see User decisions: a second stroke with the modifier still held, and a mouse click.
- The developer saw a build warning: the first bundle is 1.07 MB against a budget of 1.00 MB, and did not check whether the base has it. QA checks it.
- Build 2: tasks A.6 to A.9 and the two corrections. It may write in `src/ZeusApps.Git.Core/`, `src/ZeusApps.Git.Server/` and `tests/ZeusApps.Git.Tests/` for the key file and the preference.

### 2026-12-27 23:12 · Build 2 handed off; Build 3 assigned

- Target: head=f9abfc9 baseline=9c79b06 files=82 diff=d3122f69e607 untracked=23/44267847e4bb (the finished change)
- Built: the key file (`src/ZeusApps.Git.Core/KeyFile.cs`, `src/ZeusApps.Git.Server/KeyMapEndpoints.cs`, changes in `DataFolder.cs`, `Preferences.cs` and `LocalServer.cs`): one object of command id to a key, a list of keys, or an empty text for none; comments and trailing commas are read. Faulty entries and a file that cannot be read show in one notice. "Open key file" uses the app's existing way to open a file in the editor; the window host is untouched. The preference `keyHints`, on by default.
- Badges: the toolbar's Fetch, Pull, Push, Branch, Stash and Pop with their two strokes; Stage all, Unstage all, Commit, Draft; in the diff, side by side or one column, rendered or source, the previous and next file, close; End comparison; Open and Commands of the tab bar. A command that is not built yet shows no badge. Menus show the keys of built commands.
- The shortcuts screen with the main scenario on top; a step whose command is not built says "Not available yet". The new browser spec `ui/e2e/keyboard-operation.spec.ts`.
- Both corrections of the series are in: a second stroke with the modifier held counts, and a click or a lost focus ends the series.
- The developer's checks on Windows, quiet mode: the build; the format check; 1,121 interface unit tests; 58 .NET tests of four classes; the new spec, 7 passed in Edge and 7 in WebKit; 23 browser specs in Edge with 4 workers: 413 passed, 2 failed, 45 skipped, both failures the developer's own (the command panel shows 50 entries and the new ones pushed one out; an assertion on a Mac key text), corrected, and six specs run again: 113 passed, 7 skipped. One Edge run of the new spec timed out once before a wait was added. Not run: the full suites, a Mac, the real window, opening the key file in a real editor (the tests stub it).
- The first bundle is 1.09 MB against a budget of 1.00 MB. The base `9c79b06` already warns at 1.06 MB, by the developer's build of it in a temporary folder. The budget is unchanged. Not a finding of this change; named at gate B.
- The developer's choices that the PM takes without a row of their own: when two entries of the key file want one key, the later one is left out; the four keyboard commands stand last in the command panel; Mac keys show as signs and Escape as "Esc"; a step that is not built yet is shown honestly on the shortcuts screen.
- One choice is changed, see User decisions: what "Open key file" writes. Build 3 does it; the PM revised design decision 3 and the scenario "No key file" of the spec; `openspec validate --strict` passes.

### 2026-12-27 23:22 · Build 3 handed off; QA 1 assigned on group A

- Target: head=f9abfc9 baseline=9c79b06 files=82 diff=d3122f69e607 untracked=23/44267847e4bb (the finished change)
- Build 3: "Open key file" makes a file with a short explanation on top and every command with its current key as a commented line, under the groups of the shortcuts screen; a command with no key stands with an empty text. The file changes nothing until the user takes a comment sign away. Checks on Windows, quiet mode: the build, the format check, 7 tests of `KeyFileTests`, 1,121 interface unit tests, the new spec in Edge (7 passed).
- QA 1 reviews group A before group B builds on its key handler. QA alone runs the full suites, with at most 4 browser workers, since the user is away. No visible check applies: the window host is untouched. QA also takes the first screenshots of task D.2, in light and dark.

### 2026-12-27 23:45 · QA 1 triage; Build 4 assigned

- The report has every check marked and labels tests, trials and inspections apart. Its identity before and after is head=b37dce2 baseline=9c79b06 files=60 diff=788fb0ef5f54 untracked=13/300b5e3a081e; the PM ran the command after the report and it is the same.
- On Windows, quiet mode: the build, the format check, 1,259 .NET tests, 1,121 interface unit tests, the full browser suite in Edge with 4 workers (675 passed, 124 skipped), the new spec in WebKit (7 passed), and trials without a window of the key file, of typing and of the old keys. No old key is lost and no safety problem was found. Not performed: a Mac, the real window with the keys that the web view or the system may take, the key file in a real editor.
- The PM looked at the screenshots in light and dark: the badges are small and dim and do not change the height of a button; the strip of the series stands at the bottom with its six keys and Esc; the shortcuts screen shows the main scenario on top, with "Not available yet" for the steps of groups B and C.
- QA-001, warning, fix: with the default width of the details panel (360 px) the file list is 335 px wide and the badges of Stage all and Unstage all are hidden, because they hide at 345 px or less. The choice to hide badges in a narrow list did not mean the default width. The browser spec checks only an attribute and so passes. Build 4 makes room at the default width and asserts that the badge is visible there. QA rechecks in the final review.
- QA-002, suggestion, deferred by the severity gate: the hint of the diff names Ctrl on every system. Group C rewrites that hint anyway, because the lines are then chosen in another way, and takes the names from the key map.
- QA-003, suggestion: three commands with a key (mark a file, choose a line, open the menu) are not in the command panel, because the panel takes the focus that they act on. The report judges the reason sound and asks only for the spec to say so. The PM added one sentence to the requirement "Every key runs a command"; `openspec validate --strict` passes. No code changes.
- QA-004, suggestion, deferred: a punctuation key with Shift in the key file is accepted and never works, because the browser names the shifted character. Task D.1 names it as a known limit in `docs/architecture.md`.
- The first bundle: QA confirms 1.06 MB on the base and 1.09 MB now, against a budget of 1.00 MB. The warning is older than this change; the PM names it at gate B.
- Tasks A.1 to A.6, A.8 and A.9 are ticked. A.7 waits for the fix of QA-001.
- Group B is two developer runs. Build 4: the fix of QA-001, the panels (B.1), the rows of controls (B.2), go in, go back and the uncommitted changes (B.3), arrows that show the file (B.4), and Escape in a text field. Build 5: stage, unstage and discard by key (B.5), the commit command (B.6), the measurement (B.7), the browser spec (B.8).

### 2026-12-28 00:20 · Build 4 handed off; Build 5 assigned

- Target: head=f9abfc9 baseline=9c79b06 files=82 diff=d3122f69e607 untracked=23/44267847e4bb (the finished change)
- QA-001: at a list width of 375 px or less, a group row that has Discard all and a badge hides its line totals; the file rows keep theirs. Badges hide only at 315 px or less. A browser test asserts at the default width that both badges are visible, not cut off and inside their rows. QA rechecks in the final review.
- Built: the panel walk and the four direct keys with each panel's remembered entry (`layout/keyboard/panels.ts`); go in, go back and the uncommitted changes (`layout/keyboard/navigation.ts`); arrows inside the tab bar and the toolbar (`shared/row-keys.ts`); arrows that show the file after a short pause; Escape in a text field stays the field's own. Nine commands are no longer "not available yet".
- The side-by-side diff does not use Left and Right for its two sides, so Left goes back there too. A focus set by the app after a click showed no ring; the panel moves now ask for it.
- Expectations of existing tests that changed on purpose: in `code-diff-view.spec.ts` and `markdown-diff-view.spec.ts` the first Escape inside the diff goes to the file and the second closes the diff; three unit test files follow the built commands.
- The developer's checks on Windows, quiet mode: the build, the format check, 1,146 interface unit tests, 22 browser specs in Edge with 4 workers (425 passed, 2 failed, 38 skipped; the two failures were the Escape expectations), then 15 specs on the final build (251 passed, 8 skipped), and the keyboard spec in WebKit (12 passed). Some specs of the first run ran before two late small edits and not again; the final review's full suite covers them. Not run: a Mac, the real window, a screen reader.
- Thirteen choices of the developer. The PM changes three in the user's place and records two groups of the others, see User decisions. Taken without a row: the uncommitted changes land on unstaged, then staged, then conflicted files; the close button of a tab is no arrow stop; the sidebar's cursor is remembered for each tab; the changed files panel is always entered at the list; the bar of a running operation belongs to the main view.

### 2026-12-28 01:17 · Build 5 handed off; Build 6 assigned

- Target: head=f9abfc9 baseline=9c79b06 files=82 diff=d3122f69e607 untracked=23/44267847e4bb (the finished change)
- Built: Space stages or unstages the file under the cursor or the marked files, and the cursor moves to the next file of the group with its diff shown; Delete discards through the existing question; the commit key works in the whole window and the focus after a commit goes to the list or to the graph; a refused push is answered from its notice by keys. The three changes of Build 4's choices are in. New browser specs: `ui/e2e/keyboard-scenario.spec.ts` with the main scenario by keys alone to a local bare remote, and a measuring spec that runs only on request.
- A fault of Build 4 found by the measurement and corrected, with a unit test: during a held arrow, when a passed file had been read, the cursor jumped back to it, one stroke was lost and the diff of the stop was not asked for.
- Task B.7, the developer's measurement, headless Edge on Windows, quiet mode, 2,000 changed files, 300 strokes, three runs: a stroke every 31 ms (median); the cursor is drawn 4 to 5 ms after a stroke (median), 10 ms at the 95th percentile; passed files read during the hold, besides the first: 0, 1 and 2; the diff of the stop shows 315 to 380 ms after the last stroke. The first file is always read, because the keyboard's delay before it repeats is longer than the pause. After a stall longer than the pause a passed file is read and shown. Recorded in `docs/architecture.md`.
- Expectations of existing tests changed on purpose: four unit test files follow the built commands; `stage-and-commit-commit.spec.ts` expects the focus on the file list after a commit with a change left; `changed-files.spec.ts` (the focus ring) waits for the diff that the arrow now shows, after it failed 3 of 6 runs from that race.
- The developer's checks on Windows, quiet mode: 1,164 interface unit tests, the build, the format check, 17 browser specs in Edge with 4 workers (353 passed, 47 skipped, 1 failed: the focus ring race, which then passed 6 of 6), the keyboard specs in WebKit (17 passed). The list of specs was not run again after the last edit of a spec. Not run: the full suites, a Mac, the real window. The first bundle is now 1.11 MB.
- Open points named by the developer: after the last change is discarded the focus is on no element (decided, see User decisions); the row badges have a browser test and no unit test; a mouse click on the cursor's row right after keyboard use can still hit a button whose badge widened it.
- Delete has no key inside the diff for now; Build 6 gives it one for a change or chosen lines.
- Build 6 is group C in one run, with the description of task D.1, since both write about the same code.

### 2026-12-28 01:58 · Build 6 handed off; the final review assigned

- Target: head=f9abfc9 baseline=9c79b06 files=82 diff=d3122f69e607 untracked=23/44267847e4bb. The PM ran the identity command and it gives the developer's summary line.
- Built: the diff takes the focus in every view; the next and previous change go across files with the list's cursor following; the switches for whole file, side by side, rendered or source and tree or flat list keep the place and stay for the next files; in the diff Space stages the chosen lines or the change under the cursor, Shift+Space the whole file, Delete discards through the existing question; lines are chosen with Shift and the arrows. No command is "not available yet" any more. After the last change is discarded the focus goes to the graph.
- QA-002: the hint of the diff is rewritten for the new way of choosing lines, with the key names from the key map. QA-004: the limit is in `docs/architecture.md`. Both wait for QA's recheck.
- Task D.1: a section "The keyboard (step 10a)" in `docs/architecture.md`, and sentences that the change made wrong are corrected.
- Expectations of existing tests changed on purpose: `stage-and-commit-lines.spec.ts` chooses lines with Shift and the arrows; `code-diff-view.spec.ts` expects "Whole file" to stay for the next file; `markdown-diff-view.spec.ts` scrolls to the top before it expects the first line; five unit test files follow the built commands.
- The developer's checks on the final build, Windows, quiet mode: the build, the format check, 1,179 interface unit tests of 84 files, eleven groups of browser specs in Edge with 4 workers (241 passed, 19 skipped), the keyboard specs in WebKit (21 passed). Not run: the full suites, the .NET tests (no backend change in this run), a Mac, the real window.
- Thirteen choices of the developer; four have a row in User decisions. Taken without a row: a change is a hunk; after staging the cursor goes to the next change, else the last; a next or previous change pressed while a file is being read lands on its first or last change; both ends say that there are no more changes; Space in a diff with no lines to choose no longer scrolls a page and says why it cannot stage; the next file follows the list's order.
- The final review: QA 2 and Analysis 1 on this target at the same time. QA alone runs the full suites, with at most 4 browser workers; the analyzer runs targeted unit tests only and no browser test. No visible check applies: the window host is untouched.

### 2026-12-28 02:34 · The final review: triage; fix round 1 assigned

- Both reports have every check marked and give the same identity before and after: head=a20cf59 baseline=9c79b06 files=82 diff=d3122f69e607 untracked=23/44267847e4bb. The PM ran the command after both and it is the same.
- QA 2, on Windows, quiet mode. Passed: the build, the format check, 1,259 .NET tests, 1,179 interface unit tests, the three keyboard specs in WebKit (21). **Failed: the full browser suite in Edge with 4 workers: 687 passed, 125 skipped, 2 failed.** `changed-files.spec.ts:275` fails about every second run and is a fault of this change (QA-025). `mascot.spec.ts:511` failed once and passed alone twice; the change does not touch the mascot and QA found no cause. QA walked the main scenario by keys alone, in two ways and with a refused push, and it works. The hygiene check passed; QA made two screenshots again because git's own error text showed a local path.
- QA's rechecks: QA-001 verified (the badges are inside their rows at 360, 376 and 420 px and hide at 300 and 320 px). QA-002 verified. QA-004 still failing: the document advises a spelling that does not work.
- Analysis 1: the foundation holds. A key is data, there is one handler, and every text reads the key map. No critical finding; six warnings and nine suggestions. It ran 483 targeted unit tests and 26 .NET tests and no browser test.
- Fix round 1, every warning, because each breaks agreed acceptance or safety:
  - ANALYSIS-001: after the last file of a group is staged, the two lists are read apart; in between the cursor falls to the first file of the other group, and a second Space writes it. Against the rule that nothing is staged unseen. A second, smaller gap repeats a write.
  - ANALYSIS-002: a series from the key file for a command of a panel runs from every panel. ANALYSIS-003: behind a dialog the handler takes chords of panels, so Alt+Down on a list in a dialog does nothing. ANALYSIS-004: the key file accepts movement keys that the list uses first, punctuation with Shift, and names of built-in members. ANALYSIS-005: the command panel has no "Commit" when nothing is staged, though the key works. ANALYSIS-006: the buttons of the next and previous file do not place the cursor as their command does (decided, see User decisions).
  - QA-022: Escape that lets go of chosen lines also drops the line cursor. QA-023: after Enter on a button of the notice of a refused push the focus is on nothing. QA-024: after keyboard use, a mouse press on Stage of the cursor's row takes the badges away, the button moves by about 79 px, and the click misses. QA-025: after a switch from the list to the tree the cursor sits on the row that was only the default, and Left then leaves the list.
- Two suggestions go into the same round, because a sentence of `docs/architecture.md` is otherwise not true: QA-004 (with punctuation by its place on the keyboard the limit goes away; see User decisions) and QA-021 (a plain arrow at the first or last change does not let go of chosen lines).
- ANALYSIS-007 to ANALYSIS-015: deferred by the severity gate. 007: a refused stage of the whole file leaves a note that puts the cursor on the first change of the next file. 008: finding the row in view costs more than it must in very long files; the numbers are from a test engine, and 100,000 lines are a hypothesis. 009: whether a command can run stands in three places of `actions.ts`. 010: a user's series whose leader has two modifiers ends when both are still held. 011 to 014: duplicated small rules. 015: what the change adds to the first bundle.
- The PM's look at the screenshots: the badges, the strip, the shortcuts screen with a real key for every step, and the notice of a refused push are as planned. **The line cursor in the diff is hard to see**: only its line number is bold and underlined. The spec asks for a focus that is clearly visible, and Space acts on the change under that cursor. Build 7 makes the cursor's line and its change clear in light and dark; QA judges it in the recheck.
- QA's observations without a finding, taken by the PM: Ctrl+Down after the last unstaged file goes on into the staged group; Ctrl+2 comes back to the last control of the main view, also a resize handle.

### 2026-12-28 04:08 · Fix round 1 handed off; the rechecks start

- Target: head=d688fff baseline=9c79b06 files=82 diff=a2bf7bb31623 untracked=23/27a300061f4d. The PM ran the identity command and it gives the developer's end line. No file outside the assigned paths changed.
- The developer reports a fix and a test for each of the twelve findings: 17 new unit tests that failed on the old sources, and browser tests for QA-023, QA-024 and QA-025. All twelve wait for an independent recheck.
  - ANALYSIS-001: no key writes while the cursor's file has left and the cursor has not moved, or after git wrote and before the lists are read again. Shift+Space from the diff follows the same rule.
  - QA-024: the cursor's row keeps the room of its badges while the pointer or the focus is on it; every hunk keeps it. QA-025: a switch of the list's mode keeps only a cursor that the user placed, or the chosen file; `changed-files.spec.ts:275` passed 10 of 10 unchanged. QA-023: the focus goes to the first button of the notice that shows, else to the main view. QA-022 and QA-021: as assigned.
  - ANALYSIS-002: a series is looked up in the place where its first key was struck. ANALYSIS-003: behind a dialog only the window's keys are taken. ANALYSIS-004 and QA-004: punctuation is matched by its place, a movement key for a panel is a fault, shifted signs are refused (see User decisions). ANALYSIS-005 and ANALYSIS-006: as assigned.
  - The line cursor: see User decisions. `docs/architecture.md`: the three untrue sentences are corrected.
- **Found and fixed outside the list, a fault of this change:** after a jump in the diff, staging lines could send the view back near the top of a long file. The existing test "keeps the user's place in a long file" of `stage-and-commit-lines.spec.ts` failed 5 of 12 runs on the change before this round and passed 12 of 12 on `9c79b06`. QA 2's full run did not meet it. After the fix it passed 16 of 16. QA 3 rechecks it.
- Also fixed: `commit-box.spec.ts` left key handlers on the document, which made three tests of `keys.spec.ts` fail at random.
- Existing tests changed, by the developer's account with no expectation weakened: the badge locator of `keyboard-diff.spec.ts` counts visible badges; the held-arrow test of `keyboard-scenario.spec.ts` waits for the focus before Home; two focus expectations added to the refused push; the fake lists of three unit specs gained two members. QA 3 reads these changes.
- Named by the developer as unsteady: the limit of the held-arrow test (fewer than 10 files read) depends on load, and it saw 11, 14 and 16; one of six unit runs met a 5 s timeout in `diff-keys.spec.ts`. QA 3 repeats both and says whether they are faults of the tests or of the product.
- The developer's checks on the final build, Windows, quiet mode: the build, the format check, 1,195 interface unit tests of 84 files, eleven browser specs in Edge with 4 workers (204 passed, 3 skipped), the three keyboard specs in WebKit (22 passed). Not run: the full browser suite, the .NET tests (no backend change), a Mac, the real window.
- The rechecks: QA 3 and Analysis 2 on this target at the same time. QA alone runs the full suites, with at most 4 browser workers; the analyzer runs targeted unit tests only.

### 2026-12-28 06:16 · The rechecks of fix round 1: triage; fix round 2 assigned

- Both reports give the same identity before and after: head=35760ed baseline=9c79b06 files=82 diff=a2bf7bb31623 untracked=23/27a300061f4d. The PM ran the command after each and it is the same. QA 3 stopped once at its turn limit with no report; the PM continued it, and it wrote the report from its evidence.
- QA 3, on Windows, quiet mode. Passed: the build, the format check, 1,259 .NET tests, 1,195 interface unit tests (nine runs), **the full browser suite in Edge with 4 workers: 690 passed, 125 skipped, 0 failed**, the hygiene check. Both tests that failed in QA 2 passed. **Failed: the three keyboard specs in WebKit, 21 passed and 1 failed** (QA-041).
- Verified by QA 3 in the built app: QA-004, QA-021, QA-022, QA-023, QA-024, QA-025. Verified by Analysis 2 in the code: ANALYSIS-002 to ANALYSIS-006. The line cursor is clear at a glance in both themes and both layouts, and the added and removed lines keep their colors.
- **ANALYSIS-001 still fails** (Analysis 2, five probes). The guard ends when a list read that began before the write comes back. The cursor then falls to the first row and stays there, and the next Space writes that file; with an empty group it unstages the first staged file. It happens when a read is under way at the stroke: another program changes files, or the user taps Space quickly. QA's about 275 staging runs saw no wrong write, but did not set up these two cases. Fix round 2, the last one for this finding.
- New, fix round 2:
  - ANALYSIS-021, warning: another program takes the cursor's file out of the list; the cursor falls to the first row, which can be off the screen, and Space writes it. The fault is older than the change, but before the change no key wrote what the cursor points at.
  - QA-044, warning: the room kept for the badges of the hunk buttons cuts "Discard hunk" to 60 of 122 px in a diff 342 px wide (windows of 800 to 1000 px). A side effect of the fix of QA-024.
  - QA-041, warning: the held-arrow test of this change counts the files read in 60 strokes; in WebKit it failed 5 of 8. The app's rule holds: every read followed at least 104 ms without a stroke.
  - QA-043, warning: the existing long-file test scrolls within two frames of the switch to "Whole file", and the new place restore undoes that scroll: 2 failures in 48 runs, 0 in 32 on the base. A user cannot scroll that fast; the test waits.
  - ANALYSIS-023, suggestion, taken into the round because a sentence of `docs/architecture.md` is otherwise not true and the fix is one condition: see User decisions.
  - Without a finding: one test of `diff-keys.spec.ts` takes 4.2 s of its 5 s limit; the developer splits it or gives it a fitting limit.
- ANALYSIS-022, suggestion, deferred: the key file accepts a letter such as `Ф` that never runs.
- Not done by QA 3, for the next QA run: the walk of the main scenario by hand; the read of the fake-list edits in three unit specs; the mouse variant of the long-file trial.
- QA's observations without a finding, kept for the user at gate B:
  - The pointer rests on "Stage" of a row, the keys bring the cursor to that row, the badges widen the buttons, and "Discard" is then under the resting pointer. A click there asks before it discards.
  - After the last unstaged file the cursor goes to the first staged file, and more strokes of Space unstage file after file, each under the cursor.
  - `Space`, `Left` and `Right` can be given to a panel command when the user frees them first; the document says so.
  - A headless Edge page crashed in QA's reload loops: with the mouse only at about the 27th reload on the change and the 28th on the base, so not from this change; with keys at about the 10th to 13th in some runs, with no run on the base to compare. The full suite had no crash. The next QA run compares within a time limit.

### 2026-12-28 07:40 · Fix round 2 handed off after two corrections; the rechecks start

- Target: head=d8740d2 baseline=9c79b06 files=85 diff=514d3519a77f untracked=23/0e2f4ccc3823. The PM ran the identity command and it gives the developer's last line. No file outside the assigned paths changed; nothing in `src` or `tests` changed in this round.
- The developer reports a fix and a test for each finding. All wait for an independent recheck.
  - ANALYSIS-001: list reads are numbered in the order they begin. A written file is free again only after a read that began after git answered, and each answer of git is matched to its own write. A switch between tree and flat list keeps the pending write. The list writes nothing while its cursor has no row. The five cases of the analyzer's table, a refused write and a read that never comes are unit tests; the developer broke each fix in turn and the tests failed.
  - ANALYSIS-021: see the corrected rule below. ANALYSIS-023: the keys and panel entries of "Stage all" and "Unstage all" do nothing while their group is being written.
  - QA-044: a hunk header with 370 px or less keeps no room for badges and shows none; a browser test at five window widths. QA-041: the held-arrow test holds the page's clock and expects no read during 60 strokes, then one. QA-043: the test waits for the restored place. The slow test of `diff-keys.spec.ts` is split in seven.
- **First correction by the PM.** Build 8's first version moved the cursor and the diff to the next file when another program took the cursor's file away, and changed an expectation of `markdown-diff-view.spec.ts`. The requirement "Refreshing working tree changes" of `repository-refresh` says that the diff says so and does not close, and this change has no delta for it. The PM's assignment was not clear on the diff. The expectation is restored.
- **Second correction by the PM.** The developer then read the rule so strictly that the list's own buttons and its menu no longer moved the cursor. They follow their command again, as the change's spec says.
- The rule as built: the cursor moves on by itself after the user ran the command that writes the file, by key, command panel, menu or the list's button. When the file leaves for another reason (another program, or a mouse press on a hunk or line button inside the diff), the diff stays and says that the file has no changes, the list draws no cursor on another row, no key writes, and the next Down or Up continues from the place where the file was. See User decisions.
- Found and fixed on the way, all in tests or a small place:
  - with one changed file, the list was built again between its two reads and drew its cursor on the first row; it now stays until the read ends;
  - the Markdown test of `keyboard-diff.spec.ts` pressed Home while Page Down still scrolled (1 failure in 20), and its discard test could send Delete before the diff had its cursor (3 of 10 in WebKit); both wait now.
- Expectations of existing tests changed: only the held-arrow test (from "fewer than 10 reads" to "no read, then exactly one"). Waits added in four tests; fakes of unit specs gained members.
- The developer's choices that the user would notice, taken without a row: at the end of a group, Down or Up after a taken-away file goes to the nearest file of the same group; a file that comes back into the same group gets the cursor again; Shift+Space in the diff does nothing while the row of the shown file is hidden in a closed folder; "Stage all" stays listed in the command panel during a write and does nothing.
- The developer's limits: a read that begins after a write is asked but before git runs it still counts, which at worst allows a second write of the same file under the cursor; in a very narrow diff a hunk header with large line numbers can still cut "Discard hunk", as on `9c79b06`.
- The developer's checks on the final build, Windows, quiet mode, 2 browser workers: the build, the format check, 1,224 interface unit tests of 84 files, the keyboard specs in Edge (25 passed) and WebKit (25 passed), `changed-files` and `stage-and-commit-files` in Edge (40 passed, 6 skipped). Earlier in the round, before the last correction: the long-file test 32 of 32, the held-arrow test 12 of 12 in Edge and in WebKit. Not run: the full browser suite, the .NET tests, a Mac, the real window.
- The machine: Claude Code stopped one of the developer's browser runs because memory was critically low; about 5.6 GB of 31 GB is free with no test running. The PM found ten entries of test browsers from QA 3's time that the system still lists but that are no longer running. From here the browser runs use 2 workers.
- The rechecks: QA 4 and Analysis 3 on this target at the same time. QA alone runs the full suites; the analyzer runs targeted unit tests only.

### 2026-12-28 08:55 · The rechecks of fix round 2: triage; fix round 3 assigned

- Both reports give the same identity before and after: head=cc53da3 baseline=9c79b06 files=85 diff=514d3519a77f untracked=23/0e2f4ccc3823. The PM ran the command after each and it is the same.
- QA 4, on Windows, quiet mode, 2 browser workers. Passed: the build, the format check, 1,224 interface unit tests, **the full browser suite in Edge: 693 passed, 125 skipped, 0 failed**, the held-arrow test 12 of 12 in Edge and in WebKit, the long-file test 32 of 32, the hygiene check for what was read. **Failed: the .NET suite, 1,258 passed and 1 failed** (`DraftRunnerTests`, the time-limit test; the change touches no file of the draft runner, and the test passed alone). **Failed: the three keyboard specs in WebKit, 24 passed and 1 failed** (QA-062).
- **ANALYSIS-001 is verified**, by Analysis 3 in the code with its own probes for the five cases and every other way to a write, and by QA 4 in the built app: 53 runs, 70 writes, each paired with its stroke and each under the shown cursor. The guard cannot leave the keys dead. One limit stays, named in `docs/architecture.md` after this round: a second write of the same file is possible until the list is read again.
- Verified: ANALYSIS-023, QA-041 (not weakened: the old test allowed up to 9 reads), QA-043, QA-044 (no badges at 800 to 1000 px, both buttons whole; badges at 1100 and 1440 px; no button moves during a press).
- **QA 4 walked the main scenario by keys alone**, with stage, unstage, discard with its question, commit and push to a local bare remote: it works. Two points are slightly awkward and are no fault: no single key jumps between the unstaged and the staged group, and after an unstage the cursor stays in the staged group.
- **ANALYSIS-021 still fails in one case** (Analysis 3, by probe on the list; not run in the built app). After a change of the repository tab and back, the cursor is drawn on the chosen file only by a fallback and is not set. When that file then leaves, the cursor falls to the first row and Space writes it, while the diff shows the old file. Its first case, with no change of the tab, holds in the code and in the built app. Fix round 3 is this finding's second and last; the analyzer names one call and tried it in a scratch copy.
- New, fix round 3:
  - QA-061, warning: while the list has the keyboard, the cursor's row shows wide buttons with badges, and at the default panel width "Stage" covers the middle of the row. A click there stages the file. A side effect of the room kept for the badges (QA-024). See User decisions.
  - QA-062, warning: `keyboard-operation.spec.ts:370` failed once in ten runs in WebKit: after the press the "Stage" button had no box. Cause not found; a real press may be lost in WebKit.
- Deferred by the severity gate: ANALYSIS-041 (after "Collapse all" the first row can be drawn as the cursor while its keys do nothing; an arrow ends it) and ANALYSIS-042 (two rare orders in which the cursor stays where it should move, or moves where it should stay; no other file is written, and the analyzer advises to leave it).
- ANALYSIS-043, a planning text, done by the PM: see User decisions.
- Three sentences of `docs/architecture.md` (lines 338 and 340) are not fully true; Build 9 corrects them.
- Observations without a finding, kept for the user at gate B:
  - After the last unstaged file the cursor goes to the first staged file; Space, Down, Space then unstages it, with the cursor shown on it.
  - After a mouse press on "Stage hunk" that takes the file's last change, the focus is on the page; the keys of the list work after the focus is back in it.
  - One of QA's disturbed runs wrote the same file twice under the cursor, the limit named above.
- Not done by QA 4: the comparison of the page crash in reload loops (no budget; no crash in the suite or the trials); the mouse press on "Discard hunk" for the last change; a full read for quotes and private context (the PM reads the new reports at acceptance).

### 2026-12-28 09:28 · Fix round 3 handed off; the rechecks start

- Target: head=f6a925a baseline=9c79b06 files=86 diff=63d6d0856620 untracked=24/3b92142b4274. The PM ran the identity command and it gives the developer's end line. One new file, `ui/src/app/layout/file-list/badge-room.ts`; no file outside the assigned paths changed.
- ANALYSIS-021: the analyzer's call, so that a list that becomes a different one, or is built again, sets its cursor on the chosen file. Two unit tests and a browser test with two real tabs; all three fail without the call.
- QA-061: each row that has badges is measured. When its buttons with the badges would reach the middle of the row, the row shows no badges and they take no room; the answer does not depend on the pointer or the focus, so a press moves nothing. The old rule by a width of 315 px is gone. A browser test clicks the middle of the cursor's row at window widths of 1100, 1440 and 1920 px and with the narrowest panel: the file is chosen and nothing is written.
- QA-062: by the developer's account the test was at fault. It reproduced the failure in 1 of 30 runs in WebKit: after the first round the test waited only for the staged list, and the press then used a row of the old unstaged list, which the new read removed. The test now waits for both lists. A user who presses in that moment loses the press and nothing is written. The press test then passed 30 of 30 in WebKit and in Edge.
- `docs/architecture.md`: the sentences of lines 338 and 340 are corrected, and the rule for the row's badges is added.
- The developer's choices that the user would notice: the buttons of a file row are slimmer everywhere, also under the mouse (padding from 6 to 3 px, gap from 4 to 2 px), so that the badges fit at the default panel width; a long key of the user or a narrower panel hides the row's badges; with a visible scrollbar the fit at the default width has about 2 px to spare, by calculation.
- Existing tests changed: only the wait of QA-062, which adds an expectation.
- The developer's checks on the final build, Windows, quiet mode, 2 browser workers: the build, the format check, 1,226 interface unit tests of 84 files, five specs in Edge (67 passed), the three keyboard specs in WebKit (27 passed), the press test 30 of 30 in both. Not run: the full browser suite, the .NET tests, a Mac, the real window with a real scrollbar.
- The machine: 3.8 GB of 31 GB are free with no test running; the user's browser grew. The ten entries of test browsers from QA 3's time are still listed, and the system says that none of them runs, so they cannot be stopped; they go with the next restart.
- The rechecks: QA 5 and Analysis 4 on this target at the same time. QA alone runs the full suites, with 2 browser workers.

### 2026-12-28 09:50 · Paused for the user's break

- The user asked for a break at 09:47. The PM stopped QA 5, which was waiting for its suites, and found no test process of it left. Target unchanged: head=f6eda0d baseline=9c79b06 files=86 diff=63d6d0856620 untracked=24/3b92142b4274, by the PM's run of the identity command after the stop.
- Analysis 4 handed off before the break, with the same identity before and after. **ANALYSIS-021 is verified** in the code: six kinds of a change of the tab and back, a list built again, and the user's own write with git's answer before, during and after the change; no file outside the drawn cursor is written, and the five cases of ANALYSIS-001 still hold. New, both suggestions and not yet triaged:
  - ANALYSIS-061: `badge-room.ts` looks for its row before the badge is in the page, so the row is never observed, and the badges are not measured again when only the width changes. After the window is narrowed below about 1,000 px, a click in the middle of the cursor's row can stage the file until the next arrow. Read, not tried in a browser. The fix is a move of two lines.
  - ANALYSIS-062: a cursor that nobody set (the focus came by Tab with nothing chosen, or the list lost its chosen file while another tab showed) still goes to the next or the first row when its file leaves. Space writes the file that is drawn as the cursor. The analyzer advises to accept it and to name it in decision 12.
- QA 5's report is a **draft**: the places for the result, the table of checks, the verdict on QA-062 and the identity at the end are open. What it holds, all on Windows in the built app with headless Edge:
  - QA-061 verified: 24 clicks at one third and in the middle of the cursor's row chose the file and wrote nothing, at 1100, 1440 and 1920 px, with the default and the narrowest panel, in both groups. No button moves during a press. The row's badges show at the default panel width and from a panel of 340 px.
  - The slimmer buttons are not too tight, in light and dark.
  - ANALYSIS-021 holds in the built app with two tabs, for a revert and a commit from outside and for the user's own Space followed by a change of the tab.
  - The short walk of the main scenario by keys shows no difference from QA 4's.
  - Its observations, no finding: the new middle-click test collects writes with a pattern that matches no write address, so that expectation cannot fail, though the test still catches the fault through git's index; after the user's Space and a change of the tab within about a second, no cursor is drawn and the old diff stays; a crowded row shows no badge, which "Key hints" does not name; "Stage" of the cursor's row starts 10 px right of the middle.
- Not known yet: the results of the full suites on the final target, and the verdict on QA-062.

### 2026-12-28 15:25 · A new session goes on; triage of Analysis 4

- A new PM session took over at 15:05, after the user's word. The first QA 5 agent ended with its session, so QA 5b, a new agent, finishes the draft `qa-005.md`: the four suites one after the other with 2 browser workers, the verdict on QA-062, the open places. Target at its start: head=c752e93 baseline=9c79b06 files=86 diff=63d6d0856620 untracked=24/3b92142b4274; only record commits moved the head.
- ANALYSIS-021: verified, by Analysis 4 in the code and by the draft of QA 5 in the built app.
- ANALYSIS-061: the user asked for the fix now. It waits for the end of QA 5b, because one checkout holds the target. Build 10: look for the row in `ngOnInit` in `badge-room.ts`, and change the width to 960 px after the arrows in the browser test of the row's middle. With it goes observation 1 of the draft of QA 5: the pattern that collects writes in that test matches no write address. Recheck: narrow, the file list's unit tests and the keyboard specs; the full suites of QA 5b carry over for the rest, because the fix touches one directive and one test.
- ANALYSIS-062: the user accepted the limit. The requirement "Nothing is staged unseen" now names a cursor that nobody put, with a scenario; decision 12 has the same. `openspec validate --strict` passes. Evidence for the new scenario: the analyzer's probe in Analysis 4.

### 2026-12-28 15:58 · QA 5 is complete; its triage; Build 10 starts

- QA 5b handed off at 15:56 with the same identity before and after: files=86 diff=63d6d0856620 untracked=24/3b92142b4274. The report has no open place. All on Windows, quiet mode, 2 browser workers:
  - The .NET suite: 1,259 passed, 0 failed. The timeout test of the draft runner, which failed once in QA 4, passed.
  - The interface unit tests: 1,226 passed, and 13 script tests.
  - The full browser suite in Edge: 695 passed, 125 skipped, 0 failed.
  - The three keyboard specs in WebKit: 26 passed, 1 failed (QA-081); that test then passed alone and 20 of 20.
  - Not run: the format check, a Mac, the real window.
- QA-061 and QA-062: verified.
- QA-081, warning, gated because task B.8 asks for the specs in WebKit and a hosted run can fail: the `status` helper of `keyboard-scenario.spec.ts` polls `git status` while the app writes, and that read can hold the lock of git's index. The cause is by reading, not proven. The fix is clear: `--no-optional-locks` in the reads that a spec polls, as `branches.spec.ts` has it. Assigned to Build 10 with ANALYSIS-061.
- The full suites of QA 5b carry over to the target after Build 10 for everything but the file list's badges and the changed specs: Build 10 may touch only `badge-room.ts`, its unit test and the keyboard specs. The recheck checks that by the list of changed files.

### 2026-12-28 16:15 · Build 10 handed off; the narrow recheck starts

- Target: head=c2b78f2 baseline=9c79b06 files=87 diff=63d6d0856620 untracked=25/8c9889562094, by the PM's own run. Files written since the start of Build 10, by the PM's check of the write times: `badge-room.ts`, the new `badge-room.spec.ts`, `keyboard-operation.spec.ts`, `keyboard-scenario.spec.ts`. All four are new files of this change, so the diff of tracked files is the same; none is outside the assigned paths. The full suites of QA 5 therefore carry over for everything but these files.
- ANALYSIS-061: the row is found in `ngOnInit`. A new unit test and a new case of the browser test fail without the fix (the browser case in Edge; not tried without the fix in WebKit).
- The developer's change of the assignment: the browser case narrows the window to 900 px, not 960. At 960 px "Stage" of the fixed build starts 1 px right of the middle in Edge, so the badges rightly stay.
- The write pattern of the middle-click test now matches the write addresses.
- QA-081: `--no-optional-locks` in the polled git reads of `keyboard-operation.spec.ts` and `keyboard-scenario.spec.ts`; `keyboard-diff.spec.ts` needed none.
- The developer's checks, Windows, quiet mode: the format check, 72 unit tests of the file list's folder, `keyboard-operation` in Edge and WebKit (14 each), the two tests 20 of 20 in WebKit, both builds. Not run: the full suites, a Mac, the real window.
- The rechecks: QA 6 runs the browser tests; Analysis 5 runs targeted unit tests only.

### 2026-12-28 16:32 · Analysis 5 handed off

- Identity before and after the same: files=87 diff=63d6d0856620 untracked=25/8c9889562094. No new finding.
- ANALYSIS-061 holds in the code, by a probe on the real list template with 2,000 files: the row is observed, a change of the width alone measures again, all observers are released, an arrow costs at most two measurements as before. That the second observation cannot loop is by reading; no time was measured. The PM marks the finding verified after QA 6's result in a browser.
- The new unit test tests the real directive and fails with the old code. Every polled git read that can write the index has `--no-optional-locks`. The write pattern matches the three addresses.
- The four files reach only the badges of the file list's rows, so the full suites of QA 5 carry over.
- Not verified by it: a real browser layout, WebKit, a Mac.

### 2026-12-28 16:36 · QA 6 handed off; its triage; Build 11 starts

- Identity before and after the same: files=87 diff=63d6d0856620 untracked=25/8c9889562094; the PM's own run agrees.
- QA-081 verified. ANALYSIS-061 verified, with Analysis 5. The write pattern is confirmed. QA agrees that the full suites of QA 5 carry over. The format check passed. Hygiene passed, also over the lines of commit `c2b78f2`.
- Numbers, Windows, quiet mode, 2 workers: the three keyboard specs in WebKit 27 of 27 three times and in Edge 27 of 27; "the same key unstages" 20 of 20 in WebKit; 72 unit tests of the file list's folder. Not run: the full suites, a Mac, the real window.
- QA-101, new, warning, not caused by Build 10: the rule of `badge-room.ts` lets the buttons with badges stay when they end just short of the middle. At a window of 959 to 962 px "Stage" starts 0.8 to 1.3 px right of the middle, and a click at the exact middle, or half a pixel right of it, presses it. At 958 px the badges go, and from 963 px the click is on the row. Tried in headless Edge only.
- Triage: gated, because the user's decision of 08:55 and the architecture text say that a click in the middle chooses the file. The fix is clear and in scope: a margin of a few pixels in the comparison, as QA proposes. Assigned to Build 11 with no question to the user. This is the first round of QA-101.

### 2026-12-28 16:52 · Build 11 handed off; QA 7 starts

- Target: head=83308f1 baseline=9c79b06 files=87 diff=63d6d0856620 untracked=25/fdbdb994bcba, by the PM's own run. Written since the start of Build 11, by the write times: `badge-room.ts`, `badge-room.spec.ts`, `keyboard-operation.spec.ts`; none outside the assigned paths. The full suites of QA 5 carry over as before.
- QA-101: the badges now hide when the buttons with them would start 5 px or less right of the middle: 2 px as asked, 1.5 px for the hit test on whole pixels, 1.5 px for rounded measures. A unit test for the edge and a browser case at 960 px fail without the fix.
- What the user would notice: the row's badges now go from a window of 978 px down, where it was 958 px.
- By the developer's account `docs/architecture.md` stays true.

### 2026-12-28 17:30 · QA 7 handed off; acceptance; the change commit

- QA 7: identity before and after the same, files=87 diff=63d6d0856620 untracked=25/fdbdb994bcba; the PM's own run agrees. QA-101 verified: in Edge at every width from 950 to 985 px, and in WebKit at 955 to 965 and 975 to 980 px, no click at -2, -0.5, 0, +0.5 or +2 px from the middle of the cursor's row wrote anything or pressed a button; also at the narrowest panel and in the staged group. The badges show from 979 px and at 1100, 1440 and 1920 px. 74 unit tests of the file list's folder; `keyboard-operation` 14 of 14 in Edge and in WebKit. No new finding. Hygiene passed.
- No finding is open. 26 verified, 12 suggestions deferred, 1 dismissed as a known limit that the user accepted.
- Reports that cover the last target: QA 5 (the full suites, before Builds 10 and 11), QA 6 and QA 7 (each build's files), Analysis 4 and Analysis 5. Builds 10 and 11 wrote only `badge-room.ts`, its unit test and two keyboard specs, so the full suites carry over. The code analyzer did not read Build 11: it changed one comparison by a margin, and QA, which reported the finding, rechecked it.
- Scenarios: the table of QA 2 covers the scenarios of both specs. "Go in and go back / A folder" failed there (QA-025) and was verified in QA 3. The two scenarios of "Nothing is staged unseen" have QA 4 and QA 5 and Analysis 4. The scenario "A cursor that nobody put" has the probe of Analysis 4 only; no browser test.
- The PM looked at the result through QA's pictures (the cursor's row at 979 px, the shortcuts screen): they show the badges and the scenario with its keys as planned. The PM did not start the app.
- Task D.4, the PM's: the README has a section "Keyboard" with the default keys, checked against `DEFAULT_KEYS` of `keymap.ts`; the roadmap row says built and reviewed, waiting at gate B. The completion note comes at the close, so D.4 stays open: 25 of 26 tasks.
- The profile asks for the full .NET suite once more on the last target before the trial package. The PM's run: the build passed; the client stopped the test run because the system was low on memory. About 3 GB of 31 GB were free afterwards with no process of the PM left. Not run again yet. QA 5's run of the suite (1,259 passed) was on the target before Builds 10 and 11, which changed no .NET file.
- Not verified: a Mac; the real window, with a real scrollbar and the keys that the window host or the system can take; a screen reader; a second keyboard layout.

### 2026-12-28 18:05 · The last .NET run, the trial package, gate B

- The change commit is `c540733`; the commit of its ledger line is `3792956`. The tree is clean.
- The full .NET suite on the last target, by the PM, Windows, quiet mode: 1,259 passed, 0 failed, 0 skipped.
- The memory: about 13 GB of the 31 GB are in the system's own pools (paged 8.1 GB, non-paged 4.8 GB), of which the processes account for 0.2 GB. The cause is not known; only a restart frees it. No process of the tests was left.
- The trial package, by `scripts/package.ps1 -AllowDirty` in quiet mode: version 0.1.3 (3792956), a development build, in a folder `switchyard-trial-10a` of the user's temporary folder. It goes away with the clean-up after the merge.
- Acceptance holds: every finding has its decision, the reviews cover the last target, and the gaps are named in the Completion section. Gate B is put to the user with the list of the choices made in the user's place.

### 2026-12-28 18:42 · The user's trial at gate B; Build 12 starts

- The user tried the package in the real window on Windows. Gate B is not approved yet, and the user has not said which of the listed choices stay.
- The panel keys: a tool on the user's computer registers Ctrl+1 to Ctrl+4 for the whole system, so the app never gets them. No headless check can see that. The user chose Alt+1 to Alt+4 on Windows; a Mac keeps Cmd+1 to Cmd+4. Design decision 20 and the README say so; the key map, the tests and `docs/architecture.md` follow in Build 12.
- TRIAL-001: the key of the sidebar sometimes puts the focus on the mascot; the arrows then do not move to the branches. Not reproduced by an agent yet.
- TRIAL-002: in a code file the keys of the next and previous change (Ctrl+Up, Ctrl+Down) switch the file; in a Markdown file they step through the changes. The user adds that the plain arrows switch the file too, which suggests that the focus was in the file list and not in the diff. The PM's reading, not proven: from the list, the key steps to the next change and goes on to the next file after a file's last change, so files with one change each look like a switch of the file. QA 2 walked the key across hunks and files in headless Edge and it passed. Build 12 reproduces first, with a code file of several changes, from the list and from inside the diff.
- The trial package of 18:05 is out of date after Build 12; a new one follows.
- The developer's checks, Windows, quiet mode: 74 unit tests of the file list's folder, `keyboard-operation` in Edge and WebKit (14 each), the Release build. Not run: the full suites, a Mac, the real window.
## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| none | `DraftRunnerTests.A_run_over_the_time_limit_is_ended_and_reported_as_a_timeout` failed once in the full .NET suite of QA 4 under load and passed alone; not from this change | the user decides at gate B |

## Completion

- Current reports: [qa-005.md](qa-005.md), [qa-006.md](qa-006.md), [qa-007.md](qa-007.md), [analysis-004.md](analysis-004.md), [analysis-005.md](analysis-005.md)
- Acceptance: the scenarios have evidence as the History entry of 2026-12-28 17:30 says; the full .NET suite passed on the last target; the trial package is built
- Findings: 0 open, 26 verified, 12 deferred, 1 dismissed
- Gaps not verified: a Mac; the real window; a screen reader; a second keyboard layout; the full browser suite after Builds 10 and 11, which carries over from QA 5
- Commit: `c540733` on `change/operate-by-keyboard`, 96 files (87 of the implementation, the README, the roadmap and the change's records); not pushed, and its CI run: not run
- OpenSpec tasks: 25 of 26; D.4 closes with the completion note
