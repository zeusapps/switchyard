# Analysis report: tidy-keys-and-selectors / analysis-002

## Review target

- Reviewer / role: crew:code-analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2027-01-02 11:38 UTC
- Change root / assignment: `openspec/changes/tidy-keys-and-selectors` / analysis-002, a recheck
- Task and requirement references: tasks 2.1, 2.2 and 2.4 in [tasks.md](../tasks.md), decisions 4 and 5 in [design.md](../design.md)
- Scope and relevant neighboring paths: the files of fix round 1: `overlays.scss`, `overlays.html`, `file-list.scss`, `file-list.html`, `check-boundaries.mjs` with its test, `docs/architecture.md`, and the new tests in `key-badges-screenshots.spec.ts`. Neighbors: `ui/src/styles/_controls.scss`, `_list-rows.scss`, `ui/src/styles.scss`, and the open list of OpenSpec
- Baseline commit: `34dac73`
- Implementation identity before: `head=86d37dd baseline=34dac73 files=58 diff=aeae5ce9c7e8 untracked=2/2b8dc39edf6a`
- Identity after: `head=86d37dd baseline=34dac73 files=58 diff=aeae5ce9c7e8 untracked=2/2b8dc39edf6a`. No difference.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md), ANALYSIS-001. ANALYSIS-002 and ANALYSIS-003 are deferred and not part of this run.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Test ids in product code | Text search for `data-testid` and `testid` in the `.ts`, `.js`, `.mjs`, `.scss` and `.css` files of `ui/src` that are not specs; search for `<style` and `<script` in the templates; search of the rest of the repository without `docs` and `openspec` | The `.ts` files only write test ids as attributes. No style file names one. No template has a style or script block. Outside `ui/src` and `ui/e2e`, only the check names one | No selector by a test id is left |
| The check on the app | `node ui/scripts/check-boundaries.mjs` | Exit code 0 | Passed |
| The check on the old styles | The same script on a temporary folder with the two style files of `34dac73` | Exit code 1. It names `layout/file-list/file-list.scss` and `layout/overlays/overlays.scss` | It fails as it must |
| The script's tests | `node --test ui/scripts/check-boundaries.test.mjs` | 4 passed, 0 failed | Passed |
| Weight and order of the rules | Compiled `overlays.scss` to text in memory with the project's `sass`; compared each old selector with the new one by reading | The tables below | Same look in every state that can occur |
| Collisions of class names | Search for the class names in all style files and in the code; search for other users of the two style files | See below | None |
| Complexity of the script | Reading | Two filters, two roots, one pattern, two lists | In proportion to the rule |

### The buttons of a question

Weights are given as classes and elements. Angular adds the same amount to the old and to the new selectors, so it changes no comparison.

| Selector | Weight |
| --- | --- |
| `.question button` | 1, 1 |
| `.question button:disabled` | 2, 1 |
| `.question button:hover:not(:disabled)`, and the same for `:active` | 3, 1 |
| Old: `.question [data-testid="confirmation-confirm"]` | 2, 0 |
| Old: the same with `.primary` | 3, 0 |
| New: `.question .confirm`, `.question .cancel` | 2, 0 |
| New: `.question .confirm.danger` | 3, 0 |

| State | Danger button, old and new | Primary button, old and new |
| --- | --- | --- |
| At rest | Danger fill, border and text | Accent fill, border and text |
| Hover | `--hover` fill; danger border and text. The hover rule wins over the old and the new rule | `--hover` fill; accent border and text |
| Pressed | `--surface-muted` fill; danger border and text. The pressed rule wins and comes after hover | `--surface-muted` fill; accent border and text |
| Keyboard focus | The outline only. No rule of the fix sets an outline | The same |
| Disabled | The order of the weights differs here: old muted text, new danger text. No button of a question has a `disabled` binding, so the state cannot occur | Old accent text, new muted text. It cannot occur |

- Cancel: the old and the new rule have the same weight and set only `flex: none`.
- The Cancel button of "Close tab?" had no test id before and has no class `cancel` now. It did not change.
- "Close tab" and the alternate button never matched the old rules. They keep the rules that they had.

### The rows of a link

A class and an attribute have the same weight. The three selectors in `file-list.scss` have the same structure, the same place in the file and the same declarations as before. So each rule wins and loses against the same rules as before. The target in a folder row has the test id `link-target` too, but it is not inside `.path` or `.row.file`. The old rules did not reach it, and the new ones do not.

### Class names

- `file-link-target` is used only in the file list. `entry-type` is a class only in the file list.
- `cancel`, `confirm` and `danger` stand in the style files of other components. Each component's styles reach only its own elements. The shared files in `ui/src/styles` and `ui/src/styles.scss` do not name them.
- No product code looks for an element by one of these classes.
- Only `file-list.ts` uses `file-list.scss`, and only `overlays.ts` uses `overlays.scss`. The OpenSpec list has the same two test ids, but its own style file, so the fix takes nothing from it.

## Findings

**No findings.** No new ID is used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=86d37dd baseline=34dac73 files=58 diff=aeae5ce9c7e8 untracked=2/2b8dc39edf6a` | The six rules select by classes, or went. No source file of the app that is not a spec selects by a test id. The check passes on the app and fails on the two old style files. The sentence in `docs/architecture.md`, section "How the code finds its parts", is true. The comment at the top of the script is true, also about the folder argument and the shared styles | verified |

## Assessment and limitations

Both acceptance points hold. The fix has two style rules less than before. The script got one filter and one loop for the style files, and the test got one case. That is in proportion to the rule.

Two observations, without a finding and without a proposed action in this round:

- The class `primary` on the confirm button has no style rule any more. Only two browser specs read it. The PM decided to keep it.
- The message of the check says to find parts by `data-part`, also for a style file. There, the comment of the script names a class or the structure. The message still names the right file.

Limitations:

- The comparison of the states comes from reading the rules. I did not open a browser and did not compare pictures. QA does both.
- I ran no build, no unit test suite and no browser spec, as the assignment says.
- I read the new tests in `key-badges-screenshots.spec.ts` and did not run them.
- The temporary folder of the trial is removed. No unexpected write was seen.
