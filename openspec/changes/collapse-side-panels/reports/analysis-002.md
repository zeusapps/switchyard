# Analysis report: collapse-side-panels / 002 (recheck after fix round 1)

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-29 18:22 UTC
- Change root / assignment: `openspec/changes/collapse-side-panels` / recheck of ANALYSIS-001 and of the comment of ANALYSIS-004
- Task and requirement references: task 2.4 of [tasks.md](../tasks.md); "A collapsed panel opens when it is needed" in [app-shell](../specs/app-shell/spec.md); "Go to the uncommitted changes", "Go in and go back" and the focus after a commit in the main spec `keyboard-operation`; decision 8 of [design.md](../design.md)
- Scope and relevant neighboring paths: `navigation.ts`, `navigation.spec.ts`, `side-panels.ts`, `panels.ts`, `actions.ts`, `tab-bar.scss`, `ui/e2e/side-panels.spec.ts`, `docs/architecture.md`; beside them `commit-box.ts`, `diff-view.ts`, `focus-free.ts`, `_controls.scss`
- Baseline commit: `6b5bc8d`; head `e0b2327`, which adds records only
- Implementation identity: `Summary: head=e0b2327 baseline=6b5bc8d files=32 diff=8702c738791b untracked=6/c5004109cab4`; tracked diff SHA-256 `8702c738791bda550bee568be388be24cdb681b8323378815e1eac967d1fa372`
- Before/after identity: the summary line is the same before and after the review. No unexpected change.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md); ANALYSIS-001, and the comment of ANALYSIS-004

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The rule in the code | Inspection of every call of `open`, `collapsed`, `goBack`, `goUncommitted`, `afterCommit` and `toGraph` | See "Re-verification" | Holds |
| Unit tests on the target | `../scripts/quiet.ps1 npm test -- --include=...navigation.spec.ts --include=...actions.spec.ts` | 78 passed | Passed, on Windows |
| Unit tests on the old behavior | A copy of `ui/` outside the repository, with the old behavior of `navigation.ts` put back by hand; `npx ng test` with `navigation.spec.ts`, through the quiet run | 3 failed, 18 passed | The new tests find the old behavior. The copy is removed. |
| `tab-bar.scss` | Comparison with `ui/src/styles/_controls.scss` | Only tokens of the app; one rule is a copy | ANALYSIS-021 |
| Browser tests | Not run | QA runs them | The new browser test was read only |

## Findings

### ANALYSIS-021: The look of a pressed button is copied from the switch group

- Severity: suggestion
- Related task / requirement: 2.1; the fix of QA-004
- Locations: `ui/src/app/layout/tab-bar/tab-bar.scss` 143-148; `ui/src/styles/_controls.scss` 140-146
- Observation: the two selectors and the three declarations of the pressed state are the same as in the mixin `switch-group`. The colors are the app's tokens, so nothing is wrong now. A later change of the pressed look has to be made in two places.
- Proposed improvement and benefit: a small mixin for the pressed state in `_controls.scss`, included by both. The rule is then in one place. It can wait for the next change of these styles.
- Behavior-preservation risks: none; the resulting styles are the same.
- Evidence type: source observation
- Verification / measurement plan: the build, and a look at `screenshots/panel-button-states.png` against a new picture
- Relationship: new

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=8702c738791b` | Inspection, and the unit tests on the target and on the old behavior; details below | verified |
| ANALYSIS-004, the comment only | `diff=8702c738791b` | `actions.ts`, comment on `commands`: the order that it gives (the repository, the ways around the window, the keyboard's entries, the side panels) is the order of the code | the comment is true; the order and the helpers stay deferred |

### ANALYSIS-001

- **The user's wish opens the panel.** `goBack` from a diff (`navigation.ts` 80-86) and `goUncommitted` (101-102) now call `sides.open("details")`, as `goIn` and `goMessage` do. All ways to run the two commands go through these two methods: the keys and the command panel.
- **The app's own move opens nothing.** The one exception is one condition in `afterCommit` (141). Its comment gives the reason.
- **One place or spread.** `SidePanels.open` is the one place that opens a panel, and it does nothing for an open one. Each move that goes into the panel says so in one line. No move repeats the check of the state. This is not a duplication to remove. The special branch, `enterDiff` and the second way to end the move are gone.
- **No other gap found.** The other places that set the focus into the details panel are the panel key, which opens it, and the commit box after a refused commit. The commit box does that only while the focus is free, and collapsing moves the focus out of it.
- **The unit tests are sound.** The two new tests check the state of the panel and the place of the focus. The one for "Go back" also checks that the diff stays open. Both fail on the old behavior. The test for the move after a commit fails on it too.
- **After a commit, the specs.** The change fits. The main spec sends the focus to the changed files when changes are left. The new requirement says that a focus that the app itself would put into a collapsed panel goes to the main view, and the history is the main view. Decision 8 names this same case. The move closes an open diff on its way to the history. This does not take a diff from a user who reads it, because the move runs only while the focus is free.
- **The text.** `docs/architecture.md` lists the two commands with those that open the panel, and describes the move after a commit as the code does it.

## Assessment and limitations

ANALYSIS-001 is verified, and the comment of ANALYSIS-004 is true. The fix introduced one optional suggestion, ANALYSIS-021, and no regression that I found.

- The old behavior in the copy was put back from the first review's reading of the file. It is not a copy of the old file, because that version was never committed.
- All checks ran on Windows only. macOS and the real window were not tried.
- The full suites and the browser tests were not run; QA runs them.
- The deferred findings were not looked at again.
- Unexpected writes: none.
- Decisions needed: none.
