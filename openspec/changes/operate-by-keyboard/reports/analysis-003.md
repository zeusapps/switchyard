# Analysis report: operate-by-keyboard / 3

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-28 08:19 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 3, recheck of fix round 2
- Task and requirement references: [tasks](../tasks.md) B.3 to B.5, C.4; [design](../design.md) decisions 9, 12, 13; [keyboard-operation spec](../specs/keyboard-operation/spec.md); "Refreshing working tree changes" of `openspec/specs/repository-refresh/spec.md`
- Scope and relevant neighboring paths: `src`, `tests`, `ui`, `docs/architecture.md`; read closely: the file list, the details panel, the commands, the diff's writes, the store features for changes and writes, the tab switch and the refresh in `app.store.ts`
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=cc53da3 baseline=9c79b06 files=85 diff=514d3519a77f untracked=23/0e2f4ccc3823`
- Identity, after: `Summary: head=cc53da3 baseline=9c79b06 files=85 diff=514d3519a77f untracked=23/0e2f4ccc3823`. The same; no unexpected difference
- Prior reports / rechecked findings: [analysis-002.md](analysis-002.md), ANALYSIS-001, 021, 023

Paths below without a root are under `ui/src/app/`. Line numbers are those of the reviewed working tree.

## Verdicts

| Finding | Verdict |
| --- | --- |
| ANALYSIS-001 | **verified** |
| ANALYSIS-021 | **still failing** in one case: after a change of the repository tab and back. The case of the first report is fixed |
| ANALYSIS-023 | **verified** |

The last way to stage an unseen file is the one that is left of ANALYSIS-021. A trial of a one-line fix closes it.

## Analysis performed

"Probe" means a temporary unit test that ran the real `FileList` in a scratch copy of `ui` outside the repository. The copy had no `.git` and is deleted. The probes give the list its inputs in the order that the store gives them.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-001 | Read of every way to a write; 14 probes | "ANALYSIS-001" below | Verified |
| ANALYSIS-021 | Read; 6 probes; read of the tab switch in the store | "ANALYSIS-021" below | Still failing in one case |
| ANALYSIS-023 | Read; the developer's unit test | "Re-verification" | Verified |
| Trial of a fix for ANALYSIS-021 | The same probes and all of `file-list.spec.ts` against a changed copy of `file-list.ts` | The case is closed; every test of the developer passes | Trial only; not in the repository |
| What else the round changed | Read | "Changes beyond the three findings" | Three suggestions |
| `docs/architecture.md` | Compared sentence by sentence | "The document" | Three sentences are not fully true |
| Unit tests | `quiet.ps1 npx ng test --watch=false --include ...` for the file list folder, `details-panel`, `with-changes`, `actions` and `diff-keys` | All 181 existing tests of these files passed. The probe files end as failed on purpose: that is how they print | Passed, on Windows |
| Browser tests, .NET tests, full suites, builds | none | none | Not performed: excluded by the assignment |

## Findings

### ANALYSIS-021 (recheck): After a change of the tab and back, an outside change still puts the cursor on the first file

- Severity: warning (safety: nothing is staged unseen)
- Related task / requirement: B.5; design decision 12; the rule as built; the profile's "Other programs, including agents and terminals, using the same repository at the same time"
- Locations: `layout/file-list/file-list.ts` 202-207 (the reset for a different list), 100-109 (`cursor`), 611-614 (`unseen`), 627-639 (`cursorTarget`), 597-608 (`toFile`)
- Observation: all of the new protection asks for a cursor that is set (`cursorKey`). A different list sets it to null (204). The list of another repository tab is a different list. When the user comes back to the first tab, its chosen file and its open diff are still there, and the cursor is drawn on that file only by the fallback of `cursor()`. When the file then leaves, there is no place to keep: the fallback goes to the first row.

  Probe. Tab A lists `aa`, `m`, `n`; the cursor and the diff are on `m`; the user goes to tab B and back; then `m` leaves:

  | Step | Cursor set | Row drawn as the cursor | Space writes |
  | --- | --- | --- | --- |
  | In tab A | `m` | `m` | `m` |
  | Back in tab A | none | `m` | `m` |
  | After `m` has left | none | `aa` | `aa` |

  The diff still shows `m`. `waits(m)` is false in this state, and a "go back" from the diff puts the cursor on `aa` for good. A list that is built again while a file is chosen gives the same result.
- When it happens, by reading: the store keeps the changes, the chosen file and the diff of a tab in the background. A change there drops only its status, and the lists are read again when the user comes back (`app.store.ts` 204-216, 300-303, 561-569). So it is enough that an agent commits or reverts `m` while the user looks at another tab. The same happens to the user's own write: Space on `m`, a quick change of the tab, and back. It ends with the first arrow or click in the list, or with a "go back" from the diff before the file leaves. Not tried in the built app.
- This is not new in this round, and report 2 did not see it. It is the last way that I found to a write of a file that the user did not choose.
- Proposed improvement and benefit: where the list is a different one, put the cursor on the chosen file when the list holds it. `hold(true)` does exactly that, so it is one call after line 204. Trial in the scratch copy: after `m` leaves, no row is drawn as the cursor, nothing is written, `waits(m)` is true, and "go back" does not move the cursor. All tests of `file-list.spec.ts` pass with it.
- Behavior-preservation risks: low. The cursor is drawn on the chosen file already; it only becomes a cursor that is set. A list with no chosen file starts on its first row as before. A list that is built only after the file has left still starts on the first row, as a new list does; the store keeps the old list until the new read, so a change of the tab does not come to that.
- Evidence type: test (the list); source observation (the tab switch in the store)
- Verification / measurement plan: one unit test in `file-list.spec.ts`: change `listId` and the chosen file and back, remove the file, and ask for the target
- Relationship: remainder of ANALYSIS-021

### ANALYSIS-041: The first row can be drawn as the cursor while its keys do nothing

- Severity: suggestion
- Related task / requirement: design decision 12; the rule "no cursor drawn on another row"
- Locations: `layout/file-list/file-list.ts` 105-108 (`cursor`), 611-614 (`unseen`), 592-595 (`cursorFile`)
- Observation: two rules answer "the cursor has no row". `unseen` holds for every cursor that is set and not shown. `cursor()` gives no row only when the place was kept in `gone`, and else falls back to the first row. Probes:
  - the cursor is on a file in a folder and the button "Collapse all" closes it: the first file of the list is drawn as the cursor, Space does nothing and says nothing, and "go in" opens that first file;
  - the cursor is on a folder that goes away: the same.

  It is on the safe side: nothing is written. An arrow ends it.
- Proposed improvement and benefit: let `cursor()` give no row whenever the cursor is set and not shown. Then one rule serves both, and `gone` holds only the place for the next arrow.
- Behavior-preservation risks: `keydown` needs a start for an arrow without a kept place, such as the first row.
- Evidence type: test
- Verification / measurement plan: extend the existing test of the closed folder by the row that is drawn
- Relationship: new in this round

### ANALYSIS-042: In two rare cases the list takes one cause for the other

- Severity: suggestion
- Related task / requirement: the rule as built; requirement "Stage and unstage by one key"
- Locations: `layout/file-list/file-list.ts` 754-757 and 759-763 (`followLeft`)
- Observation, by probe:
  - Space on `m`, Down, git's answer, Up, and only then the read: the wait ended when the cursor was elsewhere. `m` then leaves as if another program took it: no cursor, and the diff stays. Until the read, Space also writes `m` a second time.
  - `m` stays in its group after the user's write, as a submodule with changes inside does, and the read that shows this began before git's answer arrived. The wait then stays. When another program takes `m` before the next read ends the wait, the cursor and the diff go on to the next file.
  - By reading, the usual order avoids the second case: the refresh reads the status first, so its list read begins after git's answer.
- Neither writes a file other than the one that has the cursor.
- Proposed improvement and benefit: none needed. To close them would need a memory of each write instead of one. A known limitation is enough.
- Behavior-preservation risks: none when left
- Evidence type: test (the list); source observation (the usual order)
- Verification / measurement plan: none
- Relationship: remainder of the rule of ANALYSIS-001 and 021

### ANALYSIS-043: The spec of the change does not hold the rule as built

- Severity: suggestion
- Related task / requirement: requirement "Stage and unstage by one key"; design decision 12
- Locations: `openspec/changes/operate-by-keyboard/specs/keyboard-operation/spec.md`, the text of that requirement; `design.md`, decision 12
- Observation: both say without a condition that the cursor moves on and shows the next file when a file leaves its group. The rule as built, and "Refreshing working tree changes" of `repository-refresh`, say that the diff stays when another program took the file. After the archive, two main specs would contradict each other.
- Proposed improvement and benefit: add the condition "after the user ran the command that writes it", and one sentence for the other causes. This is planning text, so it is for the PM.
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: `openspec validate --strict`
- Relationship: none

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | the identity above | The five cases and the other ways below | **verified** |
| ANALYSIS-021 | same | Its own case is fixed; the change of the tab is not | **still failing** (one case) |
| ANALYSIS-023 | same | `layout/overlays/actions.ts` 855-862: the keys and the entries of the command panel do nothing while an entry of the group is pending, by the same rule as the button's `isWorking`. As with the button, there is a short time between git's answer and the read in which a second stroke is taken; that is the decision of 2026-12-28 06:16 | verified |

### ANALYSIS-001: the reasoning

While the cursor is set, a wrong file cannot be written, and this follows from the shape of the code and not from timing. `cursorTarget` gives files only for the row whose key is the cursor (`unseen`, 611-614 and 630). The cursor changes only by a move of the user, with the chosen file, by `followLeft` after a write, or by the reset of a different list. Only the reset leaves a cursor that is not set; that is ANALYSIS-021.

The five cases of report 2, again with own probes (files `aa`, `m`, `n`; Space on `m`):

| Case | Written before the file has left | Then the cursor is on |
| --- | --- | --- |
| An older read ends during the write | nothing | `n` |
| An older read ends after git's answer | nothing | `n` |
| `m` is the last unstaged file and the unstaged list is read first | nothing, also not the staged file | `m` in the staged group |
| Space, Down, Space: the answer of the first write arrives after the second stroke | nothing but `n`, which has the cursor | the file after `n` |
| T while git writes, also with nested folders | nothing once git answered | `n` |

The first two were also run for an unstage, and with an older read that a newer one stops: the same.

The other ways to a write:

- **Shift+Space from the diff** (`actions.ts` 660-674): it asks the pending writes and `waits`. It does nothing while the cursor has no row.
- **Delete**: the same target as Space, and it always asks.
- **Marks** (Shift with an arrow): the target is empty while they are written. After the cursor's marked file was taken away nothing is written, and the marks lose only that file.
- **Command panel**: "Stage or unstage", "Discard" and the whole file ask again when they run. "Stage file", "Unstage file" and "Discard file changes" have no guard, as before this change; they write only the file that the diff names.
- **A held key**: these commands do not repeat (`repeats` is not set).
- **Two tabs with the same paths**: an answer names no tab, so the refusal of tab A can end the wait in tab B. Probe: tab B can then write the same file twice, and the cursor has no row after the file has left. No other file is written.
- **A lost and restored connection**: a write with no answer counts as refused. When the file leaves later, no row is the cursor.

The guard cannot leave the keys dead. A refused write frees the file. When a read never comes, only that one file waits, and another file can be written. The next complete read that began after the stroke frees it. Any arrow, Home or End ends the state without a cursor.

**The developer's limit** is right about the file and slightly too narrow about the time. A second write is also possible when the user moves away and back before the read (ANALYSIS-042), and for marked files it repeats all of them. It always writes files that the user wrote just before, with the same action. The worst that is seen is git's error for a deleted file that is staged already. No other file is written.

### ANALYSIS-021: what is fixed

By probe, when the cursor is set and no write of the list took the file: no row is drawn, nothing is written, the diff is not asked to change, and Space, Enter, Left, Right and Delete do nothing. Down and Up go on from the kept place in the middle, at the start, at the end, for the only file of a group, for a file in a closed folder, and while both lists are empty between their reads. A file that comes back has the cursor again.

**Two causes in one read** are kept apart:

| What one read brings | Result |
| --- | --- |
| The user's `m` and the next file `n`, taken by another program | the cursor goes to the file after `n` |
| The user's `m`, while the cursor was moved to `n`, and `n` is taken | no cursor; Down goes to the file after `n` |
| `m` by its button, while the cursor is on `n` | the cursor stays on `n` |
| Another program takes `m` while the user's own write of `m` runs | the cursor goes on. The two causes cannot be told apart, and the user did run the command |

## Changes beyond the three findings

- **The narrow hunk header (QA-044): sound.** It is a container rule on the width of the row (`layout/diff-view/diff-view.scss` 690-691, 763-767). A press or a move of the cursor does not change that width, so no button moves under the pointer. The buttons move only when the diff itself changes its width at that limit. The 370 px fit the default keys; a long key from the user's key file could cut the button again. That is a rare path.
- **The list that stays between its two reads: sound.** `layout/details-panel/details-panel.ts` 99-110 keeps only a list that was shown, and only while a read runs. When the working tree is clean, the text for that comes when the read is complete.
- **The removed flags: one clear rule.** A command that writes the file tells the list (`leaving`), and only then the cursor goes on. In the diff one flag is left, `byKey` (`layout/diff-view/diff-view.ts` 1207-1221), for the case that a key takes the last lines. "Key" there means the command, also from the command panel.
- **Simpler or harder.** Safety is easier to reason about: with a cursor that is set, only its own row can be written, whatever the order of the reads. The movement is harder: the list has three memories of its past (`follow` with eight fields, `gone`, `before`) and two rules for a cursor without a row. ANALYSIS-041 would take one of the two rules away.
- **The deferred suggestions** (ANALYSIS-007 to 015, 022): none became a real fault.

## The document

"The keyboard (step 10a)" in `docs/architecture.md`, the paragraph on writes and the cursor (line 340):

| Sentence | True |
| --- | --- |
| The two lists are read apart | yes |
| From a write until the list shows its result, a stroke does nothing | yes, while the cursor stays on the file |
| It does nothing while the cursor is set and no row shows it | yes; a row can be drawn all the same (ANALYSIS-041) |
| No stroke writes a file that the user did not see under the cursor | **no**, by ANALYSIS-021; yes with the fix |
| None repeats a write of one file | **no**: by the developer's limit, and after a move away and back |
| Stage all and Unstage all do nothing while a file of their group is being written | yes |
| A file that is still in its group after that read can be written again | yes |

In line 338, "the list draws no cursor, and no stroke writes until the user moves the cursor" is **not true** after a change of the tab (ANALYSIS-021). The other sentences there on the cursor are true. For the repeat, a half sentence is enough: a second write of the same file is possible until the list is read again.

## Assessment and limitations

- Open: one warning, ANALYSIS-021, in one case. New: three suggestions, ANALYSIS-041 to 043. No critical finding: a stage can be undone, and a discard always asks.
- Decision needed: ANALYSIS-001 has no open part, and its fix rounds are used up. ANALYSIS-021 needs one more call and one test, or the user's acceptance as a known limitation. I recommend the fix: this user works in several tabs while agents change the repositories.
- Not verified: the case of ANALYSIS-021 in the built app. The list is tested; that the store keeps the chosen file and the diff over a change of the tab is read, not run.
- Checks ran on Windows only. Mac behavior was not tried.
- Unexpected writes: none. The only file written in the repository is this report.
- ANALYSIS-044 to 060 are not used.
