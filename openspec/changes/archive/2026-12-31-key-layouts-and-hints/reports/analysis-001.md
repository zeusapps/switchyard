# Analysis report: key-layouts-and-hints / 001

Result: two warnings and four suggestions. Both warnings are in `changeSteps` of the diff view. The other parts follow the design.

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-31 13:31 UTC
- Change root / assignment: `openspec/changes/key-layouts-and-hints` / analysis-001
- Task and requirement references: tasks 1.1-4.2 in [tasks.md](../tasks.md); [design.md](../design.md), decisions 1-8; the three specs in `../specs/`
- Scope and relevant neighboring paths: `src`, `tests`, `ui/src`, `ui/e2e`, `docs/architecture.md`, `README.md`; read beside them: `diff-rows.ts`, `line-choice.ts`, `with-diff.ts`, `side-panels.ts`, `docs/development.md`
- Baseline commit: `9e80b90396a08359959497d084d86b2c52d19b65`
- Implementation identity: `Summary: head=96b1c52 baseline=9e80b90 files=59 diff=343ea89bd9c7 untracked=7/dbd1adb28dd7`. Tracked diff SHA-256 `343ea89bd9c7f8874f15e09f0092bb4cb929811413f6a019728aa00e591b6269`. HEAD `96b1c521e281791aef4048649639a091b5dc43d8`. It is the expected identity.
- Before/after identity: the same summary, the same diff hash and the same untracked hashes after the analysis. No unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Key map: can hints, keys and notices disagree | Read `keymap.ts`, `actions.ts`, `keys.ts`, `command-panel.ts`, `shortcuts.ts` | Keys, hints, menus and the shortcuts screen all read `KeyMap.entries`. Only the mark of the layout in use reads the preference. The effect that joins them is a root effect, which runs before the window is drawn | No drawn frame can show a disagreement. Between the choice and the next draw the map still has the old keys; the panel draws at once on Enter. The path has more parts than it needs: ANALYSIS-003 |
| `HeldModifiers`: what is drawn again while the user types | Read `held.ts`, `keycaps.ts`, `keys.ts` | A signal with the same text tells nobody. Plain typing, Shift alone and AltGr all give the empty text | Nothing is drawn again while the user types. Ctrl, Alt or Cmd draws the views that hold a hint, twice for each hold. Source observation, not measured. No finding |
| `DialogKeys`: cost | Read `dialog-keys.ts` and every dialog that uses it | Each button does one `closest` and at most one `matches` at each draw and focus event, and no layout read. It exists only while a dialog is open | Hypothesis: no cost that a user can notice. Simplification: ANALYSIS-004 |
| `changeSteps`: cost at a scroll | Trial spec in a copy outside the repository, with the change's own `diff-view.ts` in jsdom, through `scripts/quiet.ps1` | Numbers in ANALYSIS-001 | Measured in jsdom on Windows, not in the real window |
| `changeSteps`: does it stay true | The same trial | ANALYSIS-002 | Reproduced in jsdom, not in a browser |
| The shared path of the key and the button | Read `step`, `beginStep`, `stepInFile`, `moveChange` | One path for the move inside a file; the key alone goes on to the next file | Good. No finding |
| Duplication | Compared the two groups of buttons in `diff-view.html`; compared the tests of the layers | ANALYSIS-005, ANALYSIS-006 | |
| Architecture | Compared with "Layout" of the profile, `docs/architecture.md` and `docs/development.md` | The preference follows the pattern of the color themes; keys stay entries of the map; no code outside the window host depends on one system | No drift |

The trial's copy had no `.git` and is deleted. No full suite and no browser suite ran.

## Findings

### ANALYSIS-001: Every scroll event searches all rows for many changes and draws the diff view again

- Severity: warning
- Related task / requirement: 3.1; "Buttons for the changes of a diff"
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 161-174 (`changeSteps`), 541 (`scrollOffset.set`), 812-818 (`rowOf`), 901-912 (`hunkBeside`)
- Observation: there are two costs, and both are new. Before this change `hunkBeside` ran only at a key press.
  1. At each scroll event `changeSteps` calls `hunkBeside` twice. With no cursor, or with the cursor off the screen, `hunkBeside` calls `rowOf` for one change after the other, and `rowOf` searches the rows from the start. The work grows with changes times rows. That is the normal state while the user reads with the wheel.
  2. `changeSteps` returns a new object each time, so the signal always counts as changed. The template of the whole diff view then runs, with all rows that are rendered, also when the buttons and the counter stay the same.

  | Lines | Changes | One `changeSteps` with no cursor, median |
  | --- | --- | --- |
  | 2,000 | 100 | 1.2 ms |
  | 5,000 | 250 | 7.4 ms |
  | 10,000 | 500 | 29.5 ms |
  | 20,000 | 1,000 | 31.3 ms |
  | 100,000 | 2,500 | 475 ms |

  Scrolled to the middle of the file, "Whole file" on, nine samples each. The row for 100,000 lines is from a first run, whose test then ran over its time limit. For the second cost: five scrolls of one pixel, with the same result each time, called the row method `parts` 425 times for 90 rendered rows. With `scrollOffset.set` switched off the count was 0.
- Proposed improvement and benefit:
  1. Compute the first row of each change once, in one pass over `rows()`, as a `computed` that the scroll does not touch. `hunkBeside` then compares numbers.
  2. Give `changeSteps` an `equal` that compares its three values, or split it in three `computed` values. The template then runs only when a button or the counter changes.

  `docs/architecture.md` names scrolling a file of 100,000 lines as a measured case, so large files are in the scope of the product.
- Behavior-preservation risks: a change whose first line is hidden in a fold must keep the row of that fold, as `rowOf` gives it. Side by side, two lines share one row.
- Evidence type: measured result, in jsdom with half of the processors and low priority. What the user sees in the real window is a hypothesis.
- Verification / measurement plan: the existing tests in `diff-keys.spec.ts` and `change-buttons.spec.ts` guard the behavior. Time one `changeSteps` again for 20,000 lines with 1,000 changes. No new test with a time limit.
- Relationship: fix together with ANALYSIS-002; it is the same code.

### ANALYSIS-002: After a switch of the file, "Previous change" can stay unavailable although there is a change above

- Severity: warning
- Related task / requirement: 3.1; "A button SHALL ... be unavailable where the file has no change in its direction"
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 116, 165, 171-172, 229, 541
- Observation: `changeSteps` reads two values that no signal reports: the `scrollTop` of the view and the plain field `scrolledTo`. It relies on `scrollOffset` to run again. `scrollOffset` keeps the value of the file before, because a new file gets a new viewport and that sends no scroll event.

  Reproduced in the trial:
  1. In file A, scroll to 3,000 pixels.
  2. Open file B. Its view is at 0, and `scrollOffset` still says 3,000.
  3. Scroll B to 3,000 in one jump. The signal gets the value that it already has, so nothing runs.
  4. "Previous change" is still unavailable, while `hunkBeside(-1)` finds a change and the key would go to it.

  The scroll keys jump by half a view, so one press in A and one press in B give the same number. The next scroll to another place repairs it. In the same way "Next change" can stay available with nothing left below.
- Proposed improvement and benefit: make `scrolledTo` a signal, and set `scrollOffset` when a viewport appears, in the effect that subscribes to its scroll. `changeSteps` can then use `scrollOffset()` itself, and the two bare reads at 165-166 go away.
- Behavior-preservation risks: `beginStep` takes `scrolledTo` for one step only and then clears it; that must stay.
- Evidence type: measured result (reproduced in jsdom), and source observation for the "Next change" case
- Verification / measurement plan: the steps above, once as a unit test, because the requirement names when a button is unavailable.
- Relationship: fix together with ANALYSIS-001.

### ANALYSIS-003: The chosen layout is copied by an effect into a second signal, and the map has parts that only a test uses

- Severity: suggestion
- Related task / requirement: 1.2; design decisions 1 and 2
- Locations: `ui/src/app/layout/overlays/keymap.ts` 353-363, 390, 397; `ui/src/app/layout/overlays/actions.ts` 230-233, 240-243; `ui/src/app/layout/keyboard/keys.spec.ts` 524
- Observation:
  1. The preference `keyLayout` is the truth. An effect in the constructor of `Actions` copies it to `KeyMap.layout`. `currentLayout()` reads the preference, the keys read the copy. The map is right only after `Actions` exists and the effect ran.
  2. `KeyMap.entries` is a `linkedSignal`, but only one test writes it. The app writes only `user` and `notice`.
  3. `layoutKeys` keeps a set of places, for a command of a layout that has two default keys in one place. No command of the layout has that.
- Proposed improvement and benefit: let `KeyMap` take the layout from the store in a `computed`, and make `entries` a `computed`. In `layoutKeys`, put the key before the entry of its command with no set. This removes one signal, one effect, one constructor and about six lines, and no order of events is left to think about.
- Behavior-preservation risks: specs that use `KeyMap` without a store need one, and the test at `keys.spec.ts` 524 must set `user` instead. If a later layout names a command with two default keys in one place, `keyMapProblems` reports the double key in the existing test.
- Evidence type: source observation
- Verification / measurement plan: the unit tests of the key map, the actions, the keys and the shortcuts screen.
- Relationship: none

### ANALYSIS-004: The hint of Enter follows the focus by code, where a style rule could do it

- Severity: suggestion
- Related task / requirement: 2.3; design decision 6
- Locations: `ui/src/app/layout/keyboard/dialog-keys.ts` 26-32, 56-76; `ui/src/styles.scss` 66-67
- Observation: each hint has two listeners on the document, a callback after every draw, a signal and two methods, about 25 lines. They answer one question: does this button have the focus, or is it the submit button of a form whose field has the focus. The browser already knows both.
- Proposed improvement and benefit: keep the hint of Enter invisible and show it by two rules beside the one that `styles.scss` already has for this component: one for an enabled button with `:focus`, one for the enabled submit button in a `form:has(...)` whose field has `:focus`. The listeners, the callback, the signal and the methods go away, and no state can be late.
- Behavior-preservation risks: a browser may stop matching `:focus` while its window is inactive, so the hint could disappear there. The unit tests read the class `off` and would need another way; the browser test of the dialogs already covers the moves of the focus.
- Evidence type: source observation. The rules were not tried.
- Verification / measurement plan: try the two rules first, in Edge and in WebKit, with the dialog test of `keys-and-hints.spec.ts`. Leave the code as it is when they do not hold.
- Relationship: none

### ANALYSIS-005: The buttons for the changes stand twice in one template, with two behaviors

- Severity: suggestion
- Related task / requirement: 3.1; design decision 8 ("look as in rendered Markdown, with the same words")
- Locations: `ui/src/app/layout/diff-view/diff-view.html` 63-69 and 126-131; `ui/src/app/layout/diff-view/diff-view.scss`, `.change-steps` and `.markdown-change-navigation`
- Observation: both groups have the same two buttons, words, labels, key hints and counter. They already differ in behavior: the code diff gives the focus to the diff when a button becomes unavailable, and the rendered Markdown does not. The ledger notes that older gap.
- Proposed improvement and benefit: one `ng-template` in this file, or one small component, with the counter, the two states and the move as inputs. The words stay the same by construction, and the rule for the focus holds in both views. About five lines of template go away.
- Behavior-preservation risks: the test IDs differ, and the Markdown group also shows the kind of the change and stays at the top while scrolling. Both must stay.
- Evidence type: source observation
- Verification / measurement plan: `diff-keys.spec.ts`, `change-buttons.spec.ts`, `markdown-diff-view.spec.ts`.
- Relationship: touches the note of the ledger's history of 12:37 about the Markdown buttons.

### ANALYSIS-006: Two behaviors of the layouts are tested more than once

- Severity: suggestion
- Related task / requirement: 1.2, 1.3, 2.1; profile, "Tests": one test per behavior, and not again through another layer
- Locations: `ui/src/app/layout/overlays/keymap.spec.ts` 27-31, 272-277, 294-296; `ui/src/app/layout/overlays/actions.spec.ts` 676-678; `ui/e2e/key-layouts.spec.ts`, "a layout that this build does not know..."
- Observation:
  1. "No clash in the left-hand layout, on both systems" is checked at line 30 and again for every layout at line 274.
  2. "An unknown layout gives the default keys" is checked in the unit test of the map, in the unit test of the actions and in the browser.
- Proposed improvement and benefit: remove line 30 and the end of that test's name. Remove the test at 294-296 or the last three lines of the test in `actions.spec.ts`. Keep the browser test: it is the only one that proves that the saved choice stays.
- Behavior-preservation risks: none for the app. Each behavior keeps one unit test or more.
- Evidence type: source observation
- Verification / measurement plan: the unit tests of the key map and the actions.
- Relationship: none

## Re-verification

None. No finding was assigned for a recheck.

## Assessment and limitations

The change follows the design. One table and one path give every key and every hint, and the button and the key of a step share their code. The analyzer recommends to fix ANALYSIS-001 and ANALYSIS-002 before the change closes, in one small edit. The four suggestions can wait or be dismissed.

- The timings are from jsdom in a shared, limited run on Windows. They show how the cost grows, not what the user sees.
- Not performed: a measurement in the real window or in Edge, any check on macOS or in WebKit, the full suites (QA runs them).
- Unexpected writes: none. Only this report was written.
- Decision needed: none from the user.
