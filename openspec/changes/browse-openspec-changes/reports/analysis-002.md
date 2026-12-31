# Analysis report: browse-openspec-changes / Analysis 2

## Review target

- Reviewer / role: independent subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.358 / subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-31T00:48:41Z (time of the second identity record)
- Change root / assignment: `openspec/changes/browse-openspec-changes` / Analysis 2, recheck after fix round 1
- Task and requirement references: [tasks](../tasks.md) 5.1 to 5.10; [design](../design.md) D10, D13, D14, D17, D18
- Scope: the files that the fix round changed, and their callers
- Baseline commit: `9bc82ef`
- Implementation identity: `head=c0cabdb baseline=9bc82ef files=67 diff=0fba8ec8f81c untracked=25/538f2d8b4627`, as the assignment expects
- Before/after identity: the full outputs before and after are equal. No unexpected edit.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md); ANALYSIS-002, 003, 004, 005, 007, 009, 012 (taken parts)

## Analysis performed

All results are readings of the source. No test, build, app start or timing was run. Every statement about speed is a hypothesis.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Identity | `review-identity.ps1` before and after | The summary line above | Equal |
| Path check | Read `ContainedFolder.cs`, both readers, and `LinkFiles.cs` at the baseline | ANALYSIS-004 below | `LinkFiles` compared line by line. The first `OpenSpecFiles` was never committed, so it could be compared only with the text of Analysis 1 |
| Reads of the interface | Followed each trigger to its requests | ANALYSIS-002, 003; question 1 | Done |
| Cursor keys | Compared `file-list.ts` with the baseline, case by case | ANALYSIS-005 | Done |
| Command panel | Read the build of the entries and its tests | ANALYSIS-007, ANALYSIS-021 | Done |
| Waits | Read the two browser tests and the code that they wait for | Question 5 | One cause stays open |

## Re-verification

Corrected target for every row: the identity above.

| Finding ID | Evidence | Outcome |
| --- | --- | --- |
| ANALYSIS-002 | `with-openspec.ts` 69-88: `shown` takes the folders from the rows of the list, and `readShown` reads each one after the folder that holds it. A change that the overview no longer names, or a folder that its parent no longer lists, is not asked for. Line 64: a 404 writes no error of the app. What no row shows is dropped after a read. An opened row reads the open folders below it. Unit tests cover these cases. | Fixed |
| ANALYSIS-003 | Interface, `with-openspec.ts` 141: outside the mode only the overview is read. It decides whether the mode is offered. Backend, `OpenRepository.cs` 391-403: the look for the folder comes before git, so a checkout without the folder starts no git process for this read. The one exception is that of D18. | Fixed |
| ANALYSIS-004 | `ContainedFolder.cs` holds the name check, the walk, the listing, the read and the two refusals of a target. Both readers use it. For `LinkFiles` each check of the baseline is there in the same order of effect: the same refused names, an exact name, no link on the way, a link as the last name gives its target as text, no folder as a file. The listing is lazy, but both readers finish it inside their `try`, so the errors map as before. Messages and order of entries stay with each reader. The way to the OpenSpec root itself (`OpenSpecFiles.Find`) keeps its own walk with the case rule of the system. That is right, because it is another rule. | Fixed. No weaker check found |
| ANALYSIS-005 | `cursor-keys.ts` holds the keys, the page step, the pause and the focus rule. Both lists use it. Compared with the baseline, the file list gives the same result for the arrows, Home, End, the page keys, Shift with an arrow, and a cursor whose file is gone. Both lists take the keys at a focus with the ring, or at a key. | Fixed |
| ANALYSIS-007 | `actions.ts` 865-879: the entries of the OpenSpec folder are the last part of the list. "Show OpenSpec" is there only with the folder and a shown file list. "All files" is older than the change and keeps its place. | Fixed. A leftover in a test: ANALYSIS-021 |
| ANALYSIS-009 | `OpenSpecWatch.cs` has no network check. `docs/architecture.md` 540 names the limit. | Fixed |
| ANALYSIS-012, taken parts | `OpenSpecEndpoints.cs`: the read gets the tab, with no second lookup. The special panel entry is gone, and the three files of the command panel equal the baseline. `openSpec` and `openSpecFolder` have no unused signal. | Fixed |

## Findings

No critical finding and no warning. One suggestion.

### ANALYSIS-021: The changed test of the command panel in `branches.spec.ts` has no reason any more

- Severity: suggestion, not blocking
- Related task / requirement: 5.3, D14
- Locations: `ui/e2e/branches.spec.ts` 351-366; `ui/src/app/layout/overlays/actions.ts` 865
- Observation: The change rewrote this test because the new entries pushed older actions out of the first 50. The fix round moved the entries to the end, so the reason is gone. The rewritten test looks for each action by name. It no longer shows that these actions stand in the panel on an empty search, which D14 now promises. The new unit test checks only that the new entries come last.
- Proposed improvement and benefit: Put the test back to its text at the baseline. The change gets one file smaller, and the browser again proves the promise of D14.
- Behavior-preservation risks: None for the product. By the reading the old test passes, because the first 50 entries are those of the baseline.
- Evidence type: source observation
- Verification / measurement plan: Run the command panel tests of `branches.spec.ts` in Edge.
- Relationship: rest of ANALYSIS-007

## Answers to the PM's questions

1. **`followDisk`.** Sound.
   - A late answer for an earlier file is dropped: the open file must still be the same object (`with-diff.ts` 137-175).
   - One follow of a tab runs at a time. A notice meanwhile gives one more read. Where another read of the same file runs when the answer comes, the answer is dropped and the disk is read again. If another read began and ended in between, an older answer can show for a moment; the notice of the edit then gives the correcting read.
   - Only a file with `openSpec` is read. The callers and the function both check it.
   - A 404 shows why the file cannot be read, with no error of the app, and the file shows again at the next trigger after it is back. The same 404 again changes nothing.
   - Nothing reads on a timer.
   - A small gap, not worth code: a notice in the short time between a change of the folder's place and the new overview reads the open file at the new place. The user can open the file again.
2. **`withOpenSpec` beside the preferences.** No cycle at run time: the store feature imports the row builder, and the row builder imports only types back. The feature has no effect of its own. The effects in `app.store.ts` act for the active tab only, and none runs at a notice. The badge effect follows the status, as before the fix round.
3. **`rowIcon`.** Simple and in one place. Three icon names are written in the code: `document`, `architecture` and `todo`. D17 asks for icons that the app's rules do not give for these names, so the rules cannot answer. The set has the three files and no light form of them. Every other icon comes from the rules.
4. **Order of the entries.** Stable. The order is the order of the five parts in one line, and there is no second list for it.
5. **The two waits.**
   - `keyboard-operation.spec.ts`: sound. The message comes after the new keys are set (`loadKeys`), and the test first waits until the message of the first read is gone. This hides no slowness of the key map. The test takes up to 3.5 s longer.
   - `openspec-mode.spec.ts`: sound. The Commit button is enabled only when the staged list is read, which is the state that a user waits for. The wait does accept any delay up to 15 s, so this test does not show a slower app.
   - Can the fix round have made the staged list arrive later? The reading finds no such path. In this test no file is open from the mode and no folder row is open. So the fix round adds no request and no git process there, and the staged list does not wait for the OpenSpec reads. The likely cause is a test that was early (hypothesis). The reading does not explain why it failed at every run in this build and not before. Only a timing can settle that: the time from the click on the uncommitted changes to the enabled button, in this build and at the baseline.

## Assessment and limitations

All rechecked findings are fixed. By the reviewer's proposal nothing blocks the merge.

- Decision needed: ANALYSIS-021, now or as a follow-up.
- Open: the cause of the early commit key in question 5, for QA.
- Not performed: tests, builds, timing, macOS, a real window.
- Unexpected writes: none. The only write in the repository is this report.
