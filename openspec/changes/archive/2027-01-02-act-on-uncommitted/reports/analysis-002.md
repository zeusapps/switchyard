# Analysis report: act-on-uncommitted / analysis-002

## Review target

- Reviewer / role: analysis-002 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (the installed command line; the session's own version is not shown) / subagent / claude-opus-5-6
- Date: 2027-01-01 (UTC)
- Change root / assignment: `openspec/changes/act-on-uncommitted` / analysis-002, recheck after fix round 1
- Task and requirement references: 1.1, 2.2, design decisions 4 and 5, [ignoring-files](../specs/ignoring-files/spec.md)
- Scope and relevant neighboring paths: `IgnoreWriter.cs` and its tests, `ui/src/app/shared/watch-presses.ts` and its two uses, `refused` and `clearRefusal` in `actions.ts`, the `ofFiles` notice in `with-sync.ts`, the changed lines of `docs/architecture.md`; beside them `keys.ts` and `main-view.html`
- Baseline commit: `566b787`
- Implementation identity: `head=40aa295 baseline=566b787 files=24 diff=bae33b83a001 untracked=6/0564978e28fa`
- Before/after identity: the same summary line before and after. No unexpected change
- Prior reports / rechecked findings: [analysis-001](analysis-001.md): ANALYSIS-001, ANALYSIS-002, ANALYSIS-003

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| The new write | Source reading; a probe with another program that appends all the time, one that holds the file, a hidden file, an open reader and no file | [probe](evidence/analysis-002/ignore-writer.cs.txt), [output](evidence/analysis-002/ignore-writer-output.txt) | Passed. Windows only. A full disk was not tried |
| The waiting menu | Source reading; a unit probe beside the project's own new test | [probe](evidence/analysis-002/late-menu.spec.ts.txt), [output](evidence/analysis-002/late-menu-output.txt) | Passed: 9 tests |
| The notice of a refusal | Source reading, with the new unit tests | `actions.ts:506-524` | No defect found. I did not run those tests; QA has them |
| `docs/architecture.md` | Comparison with the code | the changed lines | They agree |

## Findings

### ANALYSIS-031: The counter `asked` has no work any more

- Severity: suggestion. Can wait
- Related task / requirement: 2.2
- Locations: `ui/src/app/layout/overlays/context-menus.ts`, the field `asked`, its increment in `open`, and `mine` in `openUncommitted`
- Observation: The counter drops a waiting menu when a newer one is asked for. Another menu needs a press, and `watchPresses` now sees that press. When one press asks twice, as Ctrl+click on a Mac does, the check of `overlay()` drops the second menu.
- Proposed improvement and benefit: Remove the counter: 5 lines with its comment, and one mechanism in place of two.
- Behavior-preservation risks: When one press asks twice, the first answer opens the menu and not the last. Both are the same menu.
- Evidence type: measured result: the probe gives the same results with and without the counter
- Verification / measurement plan: `context-menus.spec.ts`
- Relationship: follows from the fix of ANALYSIS-001

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `diff=bae33b83a001` | The probe: a press of the mouse or of a key drops the waiting menu. The press that opens it does not count, also when the app handles the key at the document itself. Every listener is removed after the answer. A read that never ends leaves two listeners, and the next press removes them. The same guard also keeps a late question away | verified |
| ANALYSIS-002 | `diff=bae33b83a001` | The probe: 999 writes of the app and 6,803 of the other program, no line lost, none broken or double, no second file; the app was refused once. A file held for 40 ms is written at the second try, and one held for 1.5 s is refused and left. The hidden attribute stays. By source reading, a write that fails gives the old length back, and nothing waits in a buffer | verified |
| ANALYSIS-003 | `diff=bae33b83a001` | By source reading: `refused` asks the tab of the write, and the notice belongs to that tab. Only a later write of files that works in the same tab takes it away, and only a notice with `ofFiles` | verified |

## Assessment and limitations

The three fixes solve their findings. I found no new defect. The fixes are about as small as they can be; ANALYSIS-031 is the only part that can go.

- One rare limit in the writer: when the write fails and the file also refuses its old length, the message still says that nothing was changed. This needs no code.
- I looked at one other form for the notice: to compute it from the write message, without `ofFiles` and `clearRefusal`. I do not advise it. An old message would then come up above the graph when the user selects a commit.
- The probes ran on Windows, in a copy without `.git` outside the repository. Nothing ran on macOS. I ran none of the suites.
