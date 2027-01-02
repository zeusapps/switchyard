# Analysis report: tidy-keys-and-selectors / analysis-003

## Review target

- Reviewer / role: crew:code-analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2027-01-02 12:27 UTC
- Change root / assignment: `openspec/changes/tidy-keys-and-selectors` / analysis-003, a recheck
- Task and requirement references: tasks 2.1, 2.3 and 2.4 in [tasks.md](../tasks.md), decisions 4, 5 and 6 in [design.md](../design.md)
- Scope and relevant neighboring paths: the uncommitted diff of `ui` against `85c1909`, eight files. Neighbors: `with-preferences.ts`, `keymap.ts`, `panels.ts`, `navigation.ts`, `graph-view.html`, `overlays.scss`, and the specs that read the confirm button
- Baseline commit: `34dac73`
- Implementation identity before: `head=85c1909 baseline=34dac73 files=59 diff=ad9deb428db1 untracked=0/e3b0c44298fc`
- Identity after: `head=85c1909 baseline=34dac73 files=59 diff=ad9deb428db1 untracked=0/e3b0c44298fc`. No difference.
- Prior reports / rechecked findings: ANALYSIS-002 and ANALYSIS-003 in [analysis-001](analysis-001.md); the two observations in [analysis-002](analysis-002.md)

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Size of the round | `git diff -- ui` and `git diff --stat` | Eight files. Every changed line belongs to one of the four items | Nothing else changed in `ui` |
| Types of the removed fallbacks | Reading of `with-preferences.ts` and `ui/tsconfig.json` | The state gives `sidebarCollapsed`, `detailsCollapsed` and `keyHints` a boolean, and `keyLayout` a string. The load of the saved values gives a default for each. `strict` is on | No removed fallback could be reached |
| The place "graph" | Text search for `data-part="graph"` and `app-graph-view` in `ui/src` and `ui/e2e` | Only `graph-view.html:70`, the template of `app-graph-view`, writes the part | The component finds every element that the part found |
| The class `primary` | Text search for the word in `ui/src`, `ui/e2e` and `docs`; reading of `overlays.scss` | No reader of the class on this button is left. The other uses are buttons of the main view, with their own style file | No dead rule and no dead reader |
| The check on the app | `node ui/scripts/check-boundaries.mjs` | Exit code 0 | Passed |
| The script's tests | `node --test ui/scripts/check-boundaries.test.mjs` | 4 passed, 0 failed | Passed |
| The two messages | The script on two temporary folders, one with a style file and one with a code file | Each ends with exit code 1, prints only its own message and names the file | Passed |

## Findings

**No findings.** No new ID is used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-002 | `head=85c1909 baseline=34dac73 files=59 diff=ad9deb428db1 untracked=0/e3b0c44298fc` | The fallback of the key layout and the three `!!` are gone. `layoutOf` in `keymap.ts:351` still gives the default for an unknown layout name. In `dialog-keys.ts`, `hints` is the store's signal, and its comment still fits. `KEY_LAYOUTS` in `actions.ts` and `computed` in `dialog-keys.ts` each have another use, so no import is dead | verified |
| ANALYSIS-003 | The same | `keys.ts:15` uses `app-graph-view` alone. The attribute stays in the template, and `panels.ts:31` and `navigation.ts:204` read it. The unit specs of the keys build the graph with the component's element | verified |

The two observations of analysis-002 have no finding ID:

| Observation | Independent evidence | Outcome |
| --- | --- | --- |
| The class `primary` on the confirm button had no style rule | The class is gone. `danger` was its exact opposite on this button, so "no class `danger`" checks the same state as before. In `overlays.scss`, `.confirm` gives the accent look and `.confirm.danger` the danger look. `defaultConfirm` and `primaryConfirm` still have a reader | done |
| The check named `data-part` for a style file | A style file has its own list and its own message: a class or the structure. Code keeps its message. The exit code counts both lists | done |

## Assessment and limitations

The three acceptance points hold. Each item is done as proposed, no dead code is left, and the round changes no behavior of the app. The product code gets smaller. The script gets one list and one message.

Limitations:

- The result on behavior comes from reading the code and the types. I ran no build, no unit test suite and no browser spec, as the assignment says. QA runs them.
- The tests of the script check the exit code and the file name, not the words of the messages. I checked the words by hand.
- The temporary folders of the trial are removed. No unexpected write was seen.
