# Analysis report: rename-tabs / analysis-002

Result: ANALYSIS-001, 006 and 007 are verified. The fix broke nothing that was found. One new suggestion: ANALYSIS-031.

## Review target

- Reviewer / role: Claude Code subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.357 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-24T00:59Z
- Change root / assignment: `openspec/changes/rename-tabs` / analysis-002
- Task and requirement references: tasks 2.1 and 3.1 in [tasks.md](../tasks.md); Fix 1 and fix round 1 in the [ledger](ledger.md)
- Scope and relevant neighboring paths: `git diff b39650a 655c7f9 -- src tests ui docs/architecture.md`, above all `ui/src/app/layout/tab-bar/name-field.ts`. Neighbors read: `branch-drag.ts`, `context-menus.ts`, `overlays.ts`, `with-repositories.ts`
- Baseline commit: `79093f6`
- Implementation identity (before): `head=655c7f9 baseline=79093f6 files=33 diff=d0098e151237 untracked=0/e3b0c44298fc`; tracked diff SHA-256 `d0098e151237c8791a9d42b56793a13de39e753415fbe16d067f73ae2fb157e8`
- Before/after identity: the same summary line and the same SHA-256 after the analysis
- Prior reports / rechecked findings: [analysis-001](analysis-001.md): ANALYSIS-001, ANALYSIS-006, ANALYSIS-007

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Clicks that end the typing | Probe on a copy of the Release build, headless Edge and WebKit for Windows | Tables below | Correct in both |
| Deferred save, `pressed`, double save | Reading, and the same probe | Second table | No lost name and no double save |
| Listener set | Reading | ANALYSIS-031 | It can be simpler |
| Test of Fix 1 | Reading; the one test, `--no-build`, through `scripts/quiet.ps1` | 1 aborted run, then 1 pass | See "Assessment and limitations" |
| Architecture document | Reading of lines 96 and 98 | Matches the code | Correct |

The Release build was newer than every changed source, and the interface in it holds the fix, so no build was made. The probe had no window, a disposable data folder and its own repositories. It was removed after the runs.

## Findings

### ANALYSIS-031: The part for a finger or a pen is not needed for a mouse

- Severity: suggestion
- Related task / requirement: 2.1
- Locations: `ui/src/app/layout/tab-bar/name-field.ts:58`, `:70`, `:72-77`
- Observation: For a mouse, `pointerup` always starts the save, and that save sets `pressed` to false. The `click` and `auxclick` listeners then find nothing to do. They, and the `mouse` variable, matter only for touch and pen. No requirement names touch, and the ledger already accepts a limit for a touch drag.
- Proposed improvement and benefit: Keep `pointerdown`, `pointerup`, `contextmenu` (a Mac menu that opens at the press), `pointercancel` and the window's `blur`. Remove `mouse`, `click` and `auxclick`. About 6 lines less, and one end for each press.
- Behavior-preservation risks: A tap on a tab to the right of the field can lose its click again when the click comes later than the release. The name is still saved. If the user has a touch screen, keep the code as it is.
- Evidence type: source observation. The smaller set was not tried.
- Verification / measurement plan: The four browser tests of the clicks and the test of the press and the drag, in both engines
- Relationship: follows from the fix of ANALYSIS-001

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=655c7f9 diff=d0098e151237` | The probe of analysis-001 again, now in both engines (first table) | verified |
| ANALYSIS-006 | the same | `RepositoryTabFirstReadTests.cs:263` asserts `ChangeParts.Operation` in the answer of the overlapping check. Without the overlap that answer has no such part, so the test then fails. The test passed. | verified |
| ANALYSIS-007 | the same | `docs/architecture.md:98` names Rename project between the colors and Open all worktrees, as the menu does | verified |

### Clicks while a name is typed

The button was held for 100 ms, and for the first row also for 0, 60 and 150 ms. Each case sent the typed name once.

| Action | Before the fix | Edge | WebKit for Windows |
| --- | --- | --- | --- |
| Click the next tab on the right | nothing (Edge) | the tab opened, 8 of 8 | the tab opened, 8 of 8 |
| Click Open repository | nothing | 1 request | 1 request |
| Click the own close button | nothing | the question shows, with the new name | the same |
| Right click the next tab | the menu of another tab (Edge) | the menu of that tab | the menu of that tab |
| Middle click the next tab | not tried | the question names that tab | the question names that tab |

### What the fix could have broken

The results were the same in both engines, except where the table says so.

| Case | Result |
| --- | --- |
| Press on a tab, release over the graph (a drag of the tab) | field closed, name sent once |
| Press in the page, release outside it | field closed, name sent once |
| Enter while the button is held on Commands, then the release | name sent once, the command panel opens |
| Escape while the button is held on Commands, then the release | no name sent, the command panel opens |
| Two presses at once on the same place | name sent once. In Edge the second press opens the tab that moved there |
| The window loses the focus during a press (simulated event) | the field stays open with the text; Tab then saves once |
| The release never comes, then Tab in the field | name sent once |
| The release never comes, then code moves the focus | the field stays open; the next press saves once |
| A handler on the pressed element stops the release and the click | name sent once |
| A tap on the next tab | the tab opens, name sent once |
| The typed tab closes while another tab is pressed | the field goes away, no name sent |

## Assessment and limitations

**The deferred save.** The zero timeout calls the store, not the field. When Enter, Escape or a closed tab came first, `renaming` is null, and the call does nothing. The same holds for a second timeout of one press. A new typing cannot start before the timeout runs, because it needs a menu or the command panel first.

**`pressed` left true.** It only holds back the save on a change of focus. Enter, Escape and Tab do not look at it, and each new press sets it again. So a lost release keeps the field open with its text at worst, and no name is lost. A handler of the app cannot hide the release, because the listeners are on the document in the capture phase, and no code in `ui/src/app` stops other listeners there.

**A field made anew during a press.** The new field does not know the press, so it stays open and takes the focus. This needs a group to form within the tenth of a second of a click. It was read, not tried, and it loses nothing.

**The focus after a click on another tab.** No element has it, in both engines. It is the same without typing, so the fix did not change it.

**The aborted test run.** The first run of the single test ended with "Test host process crashed" and no result. The Windows event log has no crash of a program for that time, and other checks ran on the same worktree then. The next run passed. The cause is not known; nothing points to the change. If the full .NET run of QA shows it again, look at it then.

**Not performed.** No suite, no format check, no real window, no real touch, no Mac. The proof that the test of Fix 1 fails without the fix is the developer's; it was not repeated. The replacement of pasted control characters (QA-002) is QA's recheck. There were no writes in the worktree other than this report.
