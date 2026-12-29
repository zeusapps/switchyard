# Analysis report: collapse-side-panels / 001

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-29 10:28 UTC
- Change root / assignment: `openspec/changes/collapse-side-panels` / final analysis, run 4 of the ledger
- Task and requirement references: tasks 1.1-1.3, 2.1-2.5, 3.1-3.4 of [tasks.md](../tasks.md); [app-shell](../specs/app-shell/spec.md), [mascot](../specs/mascot/spec.md); [design.md](../design.md)
- Scope and relevant neighboring paths: the diff of `ui/src`, `ui/e2e`, `docs/architecture.md`, `Preferences.cs`, `LocalServer.cs`, `PreferencesTests.cs`. Read beside it: `commit-box.ts`, `focus-free.ts`, `name-field.ts`, `sidebar.ts`, `graph-view.html`, `command-panel.ts`, the main spec `keyboard-operation`, shared decision 12 of `docs/roadmaps/v1.md`
- Baseline commit: `6b5bc8d`
- Implementation identity: `Summary: head=6b5bc8d baseline=6b5bc8d files=32 diff=db3cf2b4a06b untracked=6/468b664e2a96`; tracked diff SHA-256 `db3cf2b4a06b0aea6c260677ed095622c60350782c51cd710b6e9fdc3c947877`
- Before/after identity: the summary line is the same before and after the review. No unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Keys are data | Inspection of `actions.ts`, `keymap.ts`, `keys.ts`, `tab-bar` | The three commands are in `COMMANDS`, their keys are three entries of `DEFAULT_KEYS`, and `keys.ts` is not changed. The buttons read their key text and badge from the key map. The keys of the handle act only on the handle. | Good. No second place decides a key. |
| Place of the state | Inspection of `with-preferences.ts`, `side-panels.ts`, `workspace.ts`, `resize-handle.ts` | The two flags are in the store and only store methods change them. The sizes are `computed`. "Will collapse" is in the handle, which is the only one that needs it. What the command for both remembers is in the `SidePanels` service, in memory only, as design decision 5 says. | Good. Agrees with shared decision 12. |
| Open by need | Inspection of the callers of `SidePanels.open` | One method opens and does nothing for an open panel. Three moves call it: `toPanel`, `goIn`, `goMessage`. No command repeats the check. | Good. The one repeated check is `goUncommitted`, see ANALYSIS-001. |
| Backend flags | Comparison with the neighboring fields | Same pattern as `KeyHints` and `CalmMode`: a field of the record, a field of the response, a nullable field of the change. | Good. No extra layer. |
| `ui/e2e/app.ts`, older keyboard test | Inspection | The two new defaults reset the flags between tests of one worker. The new end of the tab bar's row is the new button. | Good. Both changes are needed. |
| Simplification of the sizes | Script outside the repository: the current `sizes()` against a version without its branch for collapsed panels | 408,304 combinations of window width, saved widths and states; 0 different results | Measured, see ANALYSIS-002 |
| Duplication, complexity | Inspection of the whole diff | See the findings | Six findings |
| Performance | Inspection | `open()` draws the window once more, only when it opens a panel. The content of a collapsed panel stays laid out, by design decision 8. | No concern. Nothing measured. |

## Findings

### ANALYSIS-001: Two commands leave the panel collapsed, against the text of the specs, and the code for that is the most complex part of the change

- Severity: warning
- Related task / requirement: 2.4; "A collapsed panel opens when it is needed" (`app-shell`); "Go to the uncommitted changes" and "Go in and go back" (main spec `keyboard-operation`)
- Locations: `ui/src/app/layout/keyboard/navigation.ts` 63-76, 83-94, 107-124, 142-146; `ui/src/app/layout/keyboard/navigation.spec.ts` from 291; `docs/architecture.md` 348
- Observation:
  - The main spec says that "Go to the uncommitted changes" puts the focus into the changed files list, and that "Go back" goes from the diff to the file. The new requirement says that a command that puts the focus into a collapsed panel opens it first. Together they say that both commands open the panel. The code leaves it collapsed and goes to the diff or to the history.
  - Design decision 8 does not name the two commands in either list. `docs/architecture.md` counts them as "the app itself", but the user runs them.
  - The rule needs its own code: a place that finds the list of a collapsed panel, a second way to end the move, and `enterDiff` taken out for it.
  - The third user of that code, the move after a commit, almost never happens with the panel collapsed. Collapsing moves the focus from the commit box to the main view, and `finish` in `commit-box.ts` then returns before `afterCommit`, because the focus is not free.
- Proposed improvement and benefit: the PM or the user decides between two ways.
  - A, the text of the specs and less code: `goUncommitted` and `goBack` from a diff call `sides.open("details")`, as `goIn` does. `afterCommit` goes to the history when the panel is collapsed. The branch in `goUncommitted` and the second argument of `entry` there go away, and `enterDiff` has one caller again.
  - B, the present behavior: keep the code, and write the two exceptions into the delta spec. This also has a reason: the user who collapsed both panels to read keeps the room.
- Behavior-preservation risks: A opens the details panel for two more commands. One unit test for "leaves it collapsed" and one for "goes back to the history" change. B changes no code.
- Evidence type: source observation
- Verification / measurement plan: for A, `navigation.spec.ts` and `ui/e2e/side-panels.spec.ts`. For B, `openspec validate --strict`.
- Relationship: new

### ANALYSIS-002: The branch for collapsed panels in `sizes` is not needed

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `ui/src/app/layout/workspace/workspace.ts` 58-71
- Observation: the seven lines for a collapsed panel are a second rule beside the general one. The general rule gives the same widths when a collapsed panel counts with a width of 0 and a slack of 0.
- Proposed improvement and benefit: `overflow` counts only open panels, and the slack of a collapsed panel is 0. The branch goes away and one rule stays.
- Behavior-preservation risks: none found. When there is overflow, an open panel has slack, because `room` is never less than the smallest widths of the open panels.
- Evidence type: measured result: 0 differences in 408,304 combinations (windows of 500 to 2,000 pixels, all four states)
- Verification / measurement plan: `workspace.spec.ts`, which covers the four states in a wide and a small window
- Relationship: new

### ANALYSIS-003: "Collapse" and "Show" with the panel's name are written in two places

- Severity: suggestion
- Related task / requirement: 2.1
- Locations: `ui/src/app/layout/tab-bar/tab-bar.ts` 28-31 and 115-119; `ui/src/app/layout/overlays/actions.ts` 859-860
- Observation: the tooltip of the button and the entry of the command panel build the same four titles, each on its own. The button's list also has `word`, which is `name` in small letters.
- Proposed improvement and benefit: one method `title(side)` in `SidePanels`, used by both. `word` goes away, and the two texts cannot differ.
- Behavior-preservation risks: none; the texts stay the same.
- Evidence type: source observation
- Verification / measurement plan: `tab-bar.spec.ts` and `actions.spec.ts`, which check the titles
- Relationship: new

### ANALYSIS-004: The new entries come after the keyboard's entries, and the comment says that those are last

- Severity: suggestion
- Related task / requirement: 2.1
- Locations: `ui/src/app/layout/overlays/actions.ts` 815-819 and 844-863
- Observation: the comment on `commands` says that the keyboard's entries come last, because the panel shows only its first entries for an empty text. The three new entries now come after them, so the comment is wrong and the new entries are the last to be seen. `sidePanels` also repeats the helper `entry` of `keyboard`; only the group differs.
- Proposed improvement and benefit: put `sidePanels` before `keyboard` in the list, and give both one helper that takes the group. The comment is then true again.
- Behavior-preservation risks: the order of the command panel for an empty text changes. The list of IDs in `actions.spec.ts` line 34 changes with it.
- Evidence type: source observation
- Verification / measurement plan: `actions.spec.ts`
- Relationship: new

### ANALYSIS-005: The handle has safeguards for paths that the user does not hit

- Severity: suggestion
- Related task / requirement: 2.3
- Locations: `ui/src/app/shared/resize-handle/resize-handle.ts` 86-99 and 112-117
- Observation:
  - While collapsed, `key` takes Home, End and the key for smaller, and does nothing with them.
  - `release` measures the distance again, so that a drag outward on the edge does not open the panel. At the window's side there are only a few pixels to drag outward.
  - `release` calls `move` and then checks `dragging` a second time, for a pointer that is let go at a place that no move reported.
- Proposed improvement and benefit: while collapsed, handle only the key for larger and Enter, and let every release on the edge open the panel. This removes about three conditions. Remove the call of `move` only if a trial in the browser shows that the last move always comes before the release.
- Behavior-preservation risks: a drag outward from the edge opens the panel. The part of `resize-handle.spec.ts` for a drag outward goes away.
- Evidence type: source observation; that the last move always comes first is a hypothesis
- Verification / measurement plan: `resize-handle.spec.ts`, and the two tests of the drag and of the handle's keys in `ui/e2e/side-panels.spec.ts`
- Relationship: new

### ANALYSIS-006: One unit test checks again what two others check

- Severity: suggestion
- Related task / requirement: 2.4
- Locations: `ui/src/app/layout/keyboard/side-panels.spec.ts` 118-123
- Observation: the test "counts a collapsed panel as not shown, unless the caller will open it" checks the return values of `Panels.entry`. The test before it checks that the panel keys skip a collapsed panel. The four cases "open the panel of %s first" in `actions.spec.ts` check that a caller can open it. The profile asks for one test for each behavior.
- Proposed improvement and benefit: remove the test, six lines.
- Behavior-preservation risks: none; the two behaviors stay covered.
- Evidence type: source observation
- Verification / measurement plan: the unit tests of the interface
- Relationship: new

## Re-verification

Not applicable: this is the first analysis of the change.

## Assessment and limitations

The structure is sound. The keys, the state and the backend follow the patterns that are there, and one service collapses and opens the panels. ANALYSIS-001 needs a decision, because the code and the text of the specs do not agree. The five suggestions make the code smaller and are optional.

- Looked at and not raised: the optional calls in `SidePanels.collapsed` serve only the fake stores of the tests. The same form is already in `panels.ts` and `actions.ts`, and removing it here would add lines to several tests.
- Checks not run: no unit test and no browser test. No claim needed one, and QA runs the suites on this target.
- The simplifications were not tried in the code. Only ANALYSIS-002 was computed, with a copy of the two rules outside the repository.
- Unexpected writes: none.
- Decision needed: way A or way B of ANALYSIS-001.
