# Analysis report: key-layouts-and-hints / 002

Result: ANALYSIS-001 and ANALYSIS-002 are verified. The fix brought one small regression between two frames, ANALYSIS-031, a suggestion. It need not hold the change.

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-31 14:15 UTC
- Change root / assignment: `openspec/changes/key-layouts-and-hints` / analysis-002, a recheck
- Task and requirement references: task 3.1 in [tasks.md](../tasks.md); "Buttons for the changes of a diff"
- Scope and relevant neighboring paths: the fix in `ui/src/app/layout/diff-view/diff-view.ts` and its test in `diff-keys.spec.ts`; read beside them: `diff-view.html`, `diff-rows.ts`, `line-choice.ts`
- Baseline commit: `9e80b90`
- Implementation identity: `Summary: head=96b1c52 baseline=9e80b90 files=59 diff=91cd80a19791 untracked=7/a299c1055e1c`. Tracked diff SHA-256 `91cd80a1979116e035b8cf0d2ede2d3cde2128ac332834937e48869cdf025a94`. It is the expected identity.
- Before/after identity: the same summary before and after. No unexpected change.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md) / ANALYSIS-001, ANALYSIS-002. ANALYSIS-003 to ANALYSIS-006 are deferred and were not rechecked.

## Analysis performed

The trial is a spec in a copy of `ui/` outside the repository, with the target's own `diff-view.ts`, in jsdom, through `scripts/quiet.ps1`. In the trial a scroll changes the place at once and sends its event at the next frame, as a browser does. The copy is deleted.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| `lineRows` against the old `rowOf` | The old search, written again in the trial, against `rowOf` for every line of 400 random diffs, and for lines outside the diff | 45,168 lines compared, 0 differ. The rows held 878 folds (also partly opened ones), 638 hunk rows and 13,122 side-by-side rows; whole file and unchanged files were in the mix | The same row in every case. The source agrees: a line stands in one row only, and a line that no row shows gives -1 |
| What `changeSteps` depends on | Source, and a trial that changes only the height | It reads signals, and one bare value: `clientHeight` in `inView`. The signal `viewportHeight` reports each change of it. With heights 600, 3,000, 200 and 3,000 the buttons agreed with the key each time | Good |
| Effect of the viewport: loop | Source | It reads only `viewport()` and writes only `scrollOffset`, which it does not read | It cannot loop |
| Effect of the viewport: old values | The trial draws a new file once and reads the buttons | After one draw the offset is 0 and "Previous change" is unavailable | No frame with the values of the file before |
| Work at each scroll event | Time of one `changeSteps`; count of the row method `parts` | Numbers in "Re-verification" | Small. What is left grows with the number of changes, not with changes times rows |
| `scrolledTo` counts for one step | Random walk: 480 moves by wheel, scroll keys, step keys, buttons, arrows, layout and whole file | After each move settled, the buttons agreed with what the key would do: 0 of 480 wrong. 28 steps used a place of a scroll by command. Each step that ran cleared it | Good. Three other mismatches came from the trial, which clicked a button that was unavailable |
| Between the scroll and its event | The trial draws in that gap, on the target and on two variants | ANALYSIS-031 | One regression |
| Existing tests | `npx ng test --watch=false --include` with `diff-keys.spec.ts` and `diff-rows.spec.ts` | 51 passed | Passed, in the copy with the same source |

## Findings

### ANALYSIS-031: After "Whole file" or a change of the layout, a button can become unavailable for a moment

- Severity: suggestion
- Related task / requirement: 3.1; "Buttons for the changes of a diff"
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 824-825 (`keepPlace`)
- Observation: `keepPlace` scrolls the view and sets `scrolledTo`, but not `scrollOffset`. `scrolledTo` is now a signal, so `changeSteps` runs again at once, with the new `scrolledTo` and the old offset. It then takes the cursor as not kept. The scroll event corrects this at the next frame. `goTo` and `scroll` already set both signals.

  It needs a cursor that a scroll key took off the screen, and then "Whole file" or a change of the layout. In 37 such cases a button changed and changed back in 11, for example "Previous change" from available to unavailable to available. With the reads of the code before the fix it was 0 of 37.
- Effect on the user: a hypothesis, not tried in a browser. The scroll event comes before the next frame is drawn, so nothing wrong should be seen. A button that has the focus could lose it while it is unavailable.
- Proposed improvement and benefit: in `keepPlace`, set `scrollOffset` from the view's `scrollTop` after `scrollToOffset`, before `scrolledTo` is set. One line. With it the trial gave 0 of 37.
- Behavior-preservation risks: none found. The scroll event sets the same value afterwards.
- Evidence type: measured result in jsdom for the change of state; hypothesis for the effect
- Verification / measurement plan: the existing tests of the diff view. No new test.
- Relationship: brought by the fix of ANALYSIS-002

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=91cd80a19791` | Times below. Five scrolls of one pixel called `parts` 0 times for 90 rendered rows; before the fix it was 425 times | verified |
| ANALYSIS-002 | `diff=91cd80a19791` | The four steps of the finding: file A at 3,000; file B after one draw at 0, "Previous change" unavailable; B at 3,000, "Previous change" available. Also right at the end of B, and for a file C that comes in the same view. The random walk covers "Next change" | verified |

One `changeSteps` with no cursor, scrolled to the middle, "Whole file" on. "Old search" is the target with the old `rowOf` put back.

| Lines | Changes | Old search, median | Target, median | Target with a cursor off the screen |
| --- | --- | --- | --- | --- |
| 2,000 | 100 | 1.0 ms | 0.01 ms | 0.01 ms |
| 20,000 | 1,000 | 77 ms | 0.06 ms | 0.07 ms |
| 100,000 | 2,500 | 378 ms | 0.12 ms | 0.16 ms |

This confirms the order of size that the developer measured (95 ms and 0.13 ms at 20,000 lines). `lineRows` is made once for each new set of rows: 0.3 ms at 20,000 lines and 1 ms at 100,000.

## Assessment and limitations

The analyzer recommends to close ANALYSIS-001 and ANALYSIS-002. ANALYSIS-031 can wait for the next edit of this file or be dismissed: a fix now changes the target that QA rechecks at this moment.

- The timings are from jsdom in a limited run on Windows. They show the order of size, not what the user sees.
- Not performed: any run in a browser or in the real window, any check on macOS, the full suites. The assignment excludes the suites.
- Unexpected writes: none. Only this report was written.
- Decision needed: the triage of ANALYSIS-031 by the PM.
