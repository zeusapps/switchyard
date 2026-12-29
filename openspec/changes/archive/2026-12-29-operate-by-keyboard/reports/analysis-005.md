# Analysis report: operate-by-keyboard / 5

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-28 16:32 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 5, narrow recheck of Build 10
- Task and requirement references: [tasks](../tasks.md) B.5 and B.8; [design](../design.md) decision 4
- Scope and relevant neighboring paths: `ui/src/app/layout/file-list/badge-room.ts` and its new unit test, `ui/e2e/keyboard-operation.spec.ts`, `ui/e2e/keyboard-scenario.spec.ts`; read beside them: the file list, the key badge, `ui/e2e/keyboard-diff.spec.ts`, `ui/src/app/core/repository-service.ts`, `src/ZeusApps.Git.Server/Repositories/WriteEndpoints.cs`
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=c2b78f2 baseline=9c79b06 files=87 diff=63d6d0856620 untracked=25/8c9889562094`
- Identity, after: the same summary line, and no line of the full output differs. It is the one that the assignment expects
- Prior reports / rechecked findings: [analysis-004.md](analysis-004.md), ANALYSIS-061

## Verdict

| Finding | Verdict |
| --- | --- |
| ANALYSIS-061 | **verified** |

**No new findings.** ANALYSIS-081 to 100 are not used.

## Analysis performed

"Probe" means a temporary unit test in a scratch copy of `ui` outside the repository. The copy had no `.git` and is deleted. The unit tests have no layout, so the probe gives each row and badge a width itself, and it delivers changes of size as the browser's rules say: one call for each observer, only for a size that changed.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-061 | Probe on the real template of `FileList` with 2,000 files, as a flat list and as a tree, with the reviewed directive and with the old one | "ANALYSIS-061" below | Verified. The widths are the probe's, not a browser's |
| The new unit test | The test as it is, and against four faulty variants of the directive | "The unit test" below | It fails for the right reason |
| Unit tests | `quiet.ps1 npx ng test --watch=false --include <probe> --include src/app/layout/file-list/badge-room.spec.ts --include src/app/layout/file-list/file-list.spec.ts` | 47 passed: the 46 of `file-list.spec.ts` and the new one | On Windows, in the scratch copy. Probes that print end as failed on purpose |
| Git reads of the specs | Read; 8 git reads in a disposable repository, git 2.51.0 on Windows | "The two specs" below | Correct |
| Reach of the four files | Search for every use; write times of the target's files | "Reach" below | The carry-over holds |
| Browser tests, full suites, builds, time per stroke, Mac | none | none | Not performed: excluded by the assignment |

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-061 | the identity above | The table below | **verified** |

### ANALYSIS-061

| Question | Answer | Evidence type |
| --- | --- | --- |
| Is the row observed | Yes. Over 10 arrows, each live badge observed itself and its own row. With the old directive, none observed its row | test |
| Is it measured again when only the width changes | Yes. The row went from 360 to 300 px and back, with no key: the badges went away and came back. With the old directive, nothing was measured and the row kept its old answer | test, with given widths |
| Is it so in a real browser | The new case of `keyboard-operation.spec.ts` checks it at 900 px, where the details panel is 310 px by the numbers of `workspace.ts`. I read the case and did not run it; it is QA's | source observation |
| Is every observer released | Yes. 10 arrows made 20 observers, and 2 stayed live. None was live after the cursor's row scrolled out of view, and 2 again after it came back. None was live after the list went away | test |
| Can the second observation loop | No. The class changes neither observed size. The row's width comes from the list and its height is fixed. The badge does not wrap and does not shrink, in the flow or out of it. In the probe, each change of a size ended after one round | source observation for the sizes; test for the rounds, which takes those sizes as given |
| What does it cost while an arrow is held | The same number of measurements as before: at most 2 for each arrow, one for each badge. The row's first size comes in the same call as the badge's. The live observers stay at 2, now with 4 observations in place of 2. The number of files does not matter: 39 rows were drawn of 2,000 files | test for the counts; the time is not measured |
| What is new in cost | 2 measurements in each frame while the window or the panel is resized and the row shows its badges. None in a frame where nothing changed | test for the counts |

One limit, which was there before: the sum for a row without badge room rounds each part, so near the exact limit its answer can differ by a pixel or two from that of a row with room. A button can then end that close to the middle. This is by reading. It cannot loop, and it needs no code.

## The unit test

`badge-room.spec.ts` imports the real directive and holds no copy of its logic. The row in the test has the badge in its own `@if` inside a button, which is the condition that caused the fault.

| Variant of the directive | Result of the test |
| --- | --- |
| The row is looked for in the constructor (the old code) | fails: the row is missing from what is observed |
| The row is not observed | fails, in the same place |
| The badge is not observed | fails: the badge is missing |
| The observers are not released | fails: 2 elements still observed, 0 expected |

What it does not check: that the call measures the row, because its observer never calls back. The browser case covers that. The two tests overlap in one point, that the row is observed; only the unit test covers the release. I see no reason to remove either.

## The two specs

**`--no-optional-locks`.** Every git read that a spec polls while the app writes, and that can write the index, has the option.

| Read | Where | Option | Writes the index without it (probe) |
| --- | --- | --- | --- |
| `status --porcelain` | the `status` helper of `keyboard-scenario.spec.ts` 53, so all its uses | yes | **yes**; with the option, no |
| `diff --cached --name-only` | `keyboard-operation.spec.ts` 390 and 400 | yes | no; the option is only a precaution |
| `stash list` | `keyboard-operation.spec.ts` 74 | no | no, so none is needed |
| `ls-remote`, `log`, `rev-parse` | `keyboard-scenario.spec.ts` 54, 92, 151, 202, 209 | no | they do not read the index; by reading |
| `show :<file>` | the `cached` helper of `keyboard-diff.spec.ts` 36 | no | no, so none is needed |
| `status --porcelain` | `keyboard-diff.spec.ts` 252 | no | yes, but it is read once, after the discard has ended, and is not polled |

With a lock file already in place, both reads with the option ended without an error. This supports the cause that QA-081 names. It does not prove that this was the cause of the failure in WebKit.

A note for later specs: a plain `git diff` without `--cached` wrote the index in the probe even with the option. No keyboard spec uses it.

**The write pattern.** `/\/(stage|unstage|discard)$/` with the method `POST` matches the three addresses of `WriteEndpoints.cs` 32, 35 and 38. The client sends whole files and lines to the same addresses, with no query after them (`repository-service.ts` 307 to 314), so the end sign is right. The commit address does not match, which is right for this test. The expectation can now fail.

## Reach

- `BadgeRoom` is used in one place: the badge in the buttons of a file row, in `file-list.html` 121. Only `file-list.ts` imports it, and only the details panel draws that list.
- The directive has two effects: it observes, and it puts the class `crowded` on the row. The only rule for that class is about the badges of a file row (`file-list.scss` 296). The buttons of a group have no `appBadgeRoom`.
- The unit test and the two specs are not part of the app, and no other file imports them.
- By the write times, only these four files of the target were written after the start of QA 5b. The hash of the tracked files is the same as in Analysis 4.

So the full suites of QA 5 can be carried over, on the ground that the ledger names. What the change can affect is the width of the buttons and the badges of the cursor's row after a change of the width. That is the subject of the two keyboard specs.

## Assessment and limitations

- ANALYSIS-061 can be closed by the PM.
- Not verified here: a real browser layout, the time of a stroke, WebKit, and a Mac.
- Unexpected writes: none. The only file written in the repository is this report.
- An observation outside the target: the checkout holds empty folders in `ui/ui/test-results`, made on 2026-12-14 by an earlier run. Git does not show them. They can be deleted.
