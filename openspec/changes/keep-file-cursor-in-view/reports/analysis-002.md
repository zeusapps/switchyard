# Analysis report: keep-file-cursor-in-view / Analysis 2

**Result: ANALYSIS-001, ANALYSIS-002, ANALYSIS-003 and ANALYSIS-004 are fixed.** The code of the fix for QA-001 is right. Two new suggestions, ANALYSIS-021 and ANALYSIS-022: rare paths where a row that was in view is left out of view. Both are read from the source and were not reproduced. ANALYSIS-021 does not agree with the text of the requirement, so the PM must decide: a known limitation, or a fix.

## Review target

- Reviewer / role: Analysis 2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (as the ledger records it) / subagent, automatic permission mode / `claude-opus-5-6`
- Date: 2026-12-30 18:57 UTC
- Change root / assignment: `openspec/changes/keep-file-cursor-in-view` / Analysis 2, recheck of fix round 1
- Task and requirement references: task 1.4 ([tasks](../tasks.md)); "The cursor stays in view" and "The list follows a change of its size" ([spec](../specs/changed-files/spec.md)); D3 ([design](../design.md))
- Scope: `ui/src/app/layout/file-list/file-list.ts`, `ui/e2e/file-cursor-in-view.spec.ts`, each compared with its copy of before the fix
- Neighboring paths read: `file-list.html`, `file-list.scss`, `details-panel.html`, `details-panel.scss`, `commit-box.*`, `keyboard/panels.ts`, `keyboard/navigation.ts`, `ui/e2e/writing.ts`, `ui/e2e/app.ts` (parts), and the installed source of `@angular/cdk` 21.2.14 (`fesm2022/scrolling.mjs`)
- Baseline commit: `09e6625`
- Implementation identity, before:

```
HEAD: fede155ff05b116aa8d7e471dc95cd7ce9d33a38
Baseline: 09e6625c244d8baa922453d132c6cc95367b6234
  ? ui/e2e/file-cursor-in-view.spec.ts
  M ui/src/app/layout/file-list/file-list.ts
Tracked diff SHA-256: e8d8a74e3b4ffb28b97ce4bd227dded683fa2deb0169f23c83e4d33fc6a2428b
Untracked: 5923a33a42afdd7d9e0442515bd03bd55558baba6983a282ce75c1927eddb3b2  ui/e2e/file-cursor-in-view.spec.ts
Summary: head=fede155 baseline=09e6625 files=2 diff=e8d8a74e3b4f untracked=1/b713ae19ee49
```

- Before/after identity: the same command after the analysis gave the same manifest and hashes: `head=fede155 baseline=09e6625 files=2 diff=e8d8a74e3b4f untracked=1/b713ae19ee49`. No unexpected change.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md): ANALYSIS-001 to ANALYSIS-004; [qa-001.md](qa-001.md): the code for QA-001

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The four findings | Compared the two files with their copies of before the fix | "Re-verification" | All fixed |
| Judgment of "was in view" | Read the callback, the library, and each thing that changes the height of the list | "Answers to the questions" | Right, except ANALYSIS-021 and ANALYSIS-022 |
| The new call in `move` | Followed each caller with no row, and with no row that can take the cursor | "Answers to the questions" | Right |
| Random failures of the new tests | Read each wait against the order of a browser frame | "Answers to the questions" | None found |
| Tests | Not run. QA runs the suites on this target, and no judgment needed a run | none | Not performed |

## Answers to the questions

### Is "was in view before the change" judged correctly?

The callback uses the old height and the scroll position of now (lines 230-237). The two belong together while the change of size does not move the scroll position.

| Path | What the browser does | Result |
| --- | --- | --- |
| The list gets shorter | The largest scroll position grows, so nothing moves | Right |
| The list gets taller at its end | The scroll position goes down, so that the end stays at the bottom edge. A row near the bottom can then be judged "not in view" | No harm. The new view holds all of the old view, so the row is still in view. A row judged "in view" by the old height is also in the taller view, so nothing scrolls |
| A window resize | The same two cases. The variable of the list holds the old height, also when the library has measured already | Right |
| Only the width changes | The height is the same | Nothing scrolls. On a scaled screen it can correct less than 1 px |
| The list gets taller and shorter again before the callback runs | The scroll position goes down in the first step and does not come back in the second | **Wrong: ANALYSIS-021** |
| The list gets too low for one row, then taller | At the low height no row counts as in view | **The row stays out of view: ANALYSIS-022** |
| A key or a mode switch in the same frame as the change | The row is brought into the old view first, so the callback judges it as in view | Right |

No path was found where a list that was scrolled away jumps to the cursor.

### Is the reason for the own variable true?

Yes. The library's `ViewportRuler` listens to the window's `resize` and passes it on 20 ms later (`DEFAULT_RESIZE_TIME`, line 436; `auditTime`, line 505). The viewport then calls `checkViewportSize` (lines 650-652), which reads `clientHeight` (lines 555-558, 826-828).

- For one single resize the observer runs first, because it runs in the same frame.
- While the user drags the border of the window, the timer of an earlier resize can end between a new size and the observer. The library then holds the new height already, and a judgment by it would call a row that was cut off "not in view".

The word "may" in the comment (lines 226-228) is exact. My proposal in ANALYSIS-001 had this fault. The variable is the right choice.

### What does the new call in `move` do without a cursor row?

- No row can take the cursor (an empty list, or only group headers): `cursor()` is -1 and line 511 returns before `move` exists. Nothing scrolls.
- The cursor's file has left the list: `besideGone` gives a row that the cursor can stand on, or -1, which returns. An arrow returns earlier, at line 508. For Home, End and the page keys `selectable` then always finds a row, so the new part of line 517 does not run.
- Groups do not collapse. Collapsed folders can take the cursor, so they are normal rows.
- The cursor's file is in a closed folder: `cursor()` gives the row that is drawn as the cursor, and that row comes into view.
- The user clicked a group header: the cursor's key is then the header. An up arrow at the first header now scrolls to the top of the list. Before, it did nothing. This agrees with the requirement and does no harm.

The list scrolls where it did not before only when the cursor cannot move further and its row is out of view or cut off. That is what the requirement asks. The browser's own scroll by the key was stopped before the fix too (`preventDefault`, line 582).

### The first callback, with the kept height still zero

No row fits in a height of zero, so `inView` is false and nothing scrolls. The callback then keeps the height, measures and places the pinned header, as before. A new list still brings the chosen file into view by its own frame (line 173), which does not use the variable. Going to the list by a key also reveals the row itself (`toFile`, line 621).

### The two new tests

- "A list that the user scrolled away" (lines 130-146): the size has changed before `painted` starts, because the poll for the height comes first. The first of the two frames ends with the observer, and the second one starts after it. The library scrolls at once and without an animation, so the check at line 145 comes after any jump. It cannot pass too early. The wheel is waited for by its end position.
- "An arrow at the last row" (lines 148-166): the focus leaves the list before the text is set, so the list does not scroll by itself. The row stays drawn, because the library keeps its range when the list gets shorter. Line 161 proves that the row is out of view before the key. The result is polled.
- The message box is empty at the start of both tests, so the path of ANALYSIS-021 does not occur in them.
- Both waits are for frames of the app, not for a time. Four other specs use the same two frames or a frame loop.
- `Shift+Tab` at line 158: `ui/e2e/app.ts` has `focusKeys`, because WebKit on a Mac skips buttons with Tab. Here the target is the list, which has a `tabindex`, and no button lies between. I expect it to work on a Mac. This is a hypothesis; the hosted check shows it.

## Findings

### ANALYSIS-021: A new text in a filled message box can leave the cursor's row out of view

- Severity: suggestion (decision needed)
- Related task / requirement: 1.4; "The list follows a change of its size": a row of the cursor that was in view shall stay in view; D3
- Locations: `ui/src/app/layout/file-list/file-list.ts` 230-237; cause in `ui/src/app/layout/details-panel/commit-box.ts` 148-154
- Observation: `fitDescription` sets the height of the description to `auto` and reads `scrollHeight`, which makes the browser lay out the page. With a long text in the box, the list is tall for that moment. When the list was scrolled further than a tall list can be, the browser lowers the scroll position. Then the box gets its new height and the list is short again, but the scroll position stays lower. The observer sees only the end: the old height with a scroll position that is not the old one. The row is judged "not in view" and stays below the edge.
  - The path in use: the box holds a long message, the keyboard is on the list, and the cursor is near its end. The user drafts again and chooses "Draft and replace". The new text has another length.
  - It is not only the end of a long list. A list that fits in the tall height and not in the short one goes back to its top.
  - The code of before this fix round brought the row back here. The baseline did not. So this is no step back from the released app.
  - When the new text gives the same height, the observer does not run at all, and no version of this change can help.
  - The next key on the list brings the row back.
- Proposed improvement and benefit: record it as a known limitation in one line, by the profile's rule for a rare path. If the PM wants a fix, its place is `fitDescription`, which must not let the list lose its scroll position while it measures the text. That file is outside the permitted paths of this change. The same cause can also move the list while the user types in a filled box, against the first point of D3. That part is older than this change. Do not add more state to the file list for it: the list cannot see the case with the same height.
- Behavior-preservation risks: for a later fix in `fitDescription`: the box must still get smaller when the text gets shorter.
- Evidence type: source observation of the steps; the effect in the browser is a hypothesis and was not reproduced
- Verification / measurement plan: for QA, as a trial: 60 files, a description of 18 lines, End on the list, then set a description of 12 lines by the scripted input event of the spec. Read how far the cursor's row is below the edge.
- Relationship: rest of ANALYSIS-001

### ANALYSIS-022: After the list was too low for one row, the cursor's row does not come back

- Severity: suggestion
- Related task / requirement: 1.4; D3. No sentence of the requirement is broken: at the low height no row can be whole in view.
- Locations: `ui/src/app/layout/file-list/file-list.ts` 826-841; `ui/src/app/layout/details-panel/details-panel.scss` 380-383
- Observation: a row counts as in view only in a list higher than about 50 px: 26 px for the pinned header and 26 px for the row. The section of the list can shrink to 120 px with its heading, its totals and, in Tree and All files, one more line of 32 px. By my estimate about 20 px are left for the list in these two modes. When the list gets that low under the keyboard, `reveal` puts the row at the bottom edge, which is under the pinned header. When the list gets taller again, for example when the user makes the window larger, the row counts as "not in view" and stays under the header. The code of before this fix round brought it back. The user did not scroll.
- Proposed improvement and benefit: record it as a known limitation in one line. No code: the path is rare, and the next key brings the row back.
- Behavior-preservation risks: none
- Evidence type: source observation; the height of 20 px is an estimate from the styles. The 32 px were measured by QA ([qa-001.md](qa-001.md), trial A). The effect was not reproduced.
- Verification / measurement plan: Tree mode in a low window, a long message that arrives while the keyboard is on the list, then a larger window.
- Relationship: rest of ANALYSIS-001

## Re-verification

Target for all rows: `head=fede155 baseline=09e6625 files=2 diff=e8d8a74e3b4f untracked=1/b713ae19ee49`.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `file-list.ts` 229-237 and 825-831 | Inspection. Line 232 judges the row by the height of before, line 233 keeps the new height, and line 235 scrolls only with the keyboard on the list and the row in view before. The pinned header and 1 px of tolerance are at line 830. A list that was scrolled away does not jump. Test: spec lines 130-146 | verified by inspection; two rare paths remain as ANALYSIS-021 and ANALYSIS-022 |
| ANALYSIS-002 | `file-list.ts` 235 | Inspection. The wrapper is gone. `untracked` is still imported and used by the effects | verified by inspection |
| ANALYSIS-003 | `file-cursor-in-view.spec.ts` 4 and 26-29 | Inspection. `openManyFiles` calls the shared `openWorkingTree` and adds its one wait. All five calls have the new name | verified by inspection |
| ANALYSIS-004 | `file-cursor-in-view.spec.ts` 169-171 | Inspection. `waitForWorkingTreeRow` stands between the opening and the click on the commit | verified by inspection |
| QA-001 (code only) | `file-list.ts` 513-518 | Inspection. With no row further that way the current row is revealed. QA rechecks the behavior | code is right |

## Assessment and limitations

- The fix follows D3 as it is now written. `cover` is shared by `reveal` and `inView`, so the rule of the pinned header stands once.
- Decision needed: ANALYSIS-021, a known limitation or a follow-up in `commit-box.ts`. I recommend the known limitation, and the follow-up only if the user meets it.
- Measured by me: nothing. All statements are source observations, or are marked as hypotheses or estimates. No new statement on performance.
- Not looked at: the running app, the old code in a run, WebKit, a real Mac, the results of the developer's checks, and QA's recheck.
- ANALYSIS-005 and ANALYSIS-006 are deferred and were not looked at again.
- Writes: only this report.
