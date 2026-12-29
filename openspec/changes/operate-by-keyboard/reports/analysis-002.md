# Analysis report: operate-by-keyboard / 2

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-28 04:33 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 2, recheck of fix round 1
- Task and requirement references: [tasks](../tasks.md) A.3 to A.7, B.3 to B.7, C.1 to C.4, D.1; [design](../design.md) decisions 2, 3, 5, 6, 12, 13, 15; [keyboard-operation spec](../specs/keyboard-operation/spec.md)
- Scope and relevant neighboring paths: `src`, `tests`, `ui`, `docs/architecture.md`; the neighbors read are the store features for changes, writes and diffs, the refresh in `app.store.ts`, and the write queue and the change notice of the server
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=35760ed baseline=9c79b06 files=82 diff=a2bf7bb31623 untracked=23/27a300061f4d`
- Identity, after: `Summary: head=35760ed baseline=9c79b06 files=82 diff=a2bf7bb31623 untracked=23/27a300061f4d`. The same; no unexpected difference
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md), ANALYSIS-001 to 006

Paths below without a root are under `ui/src/app/`. Line numbers are those of the reviewed working tree.

## Analysis performed

"Probe" means a temporary unit test that ran the real classes in a scratch copy of `ui` outside the repository. The copy had no `.git` and is deleted. The probes are not in the repository.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-001 | Read of the guard, of every way to a write, of the store's refresh and of the server's write queue; 7 probes of `FileList` | "ANALYSIS-001" below | Still failing |
| ANALYSIS-002, 004 | Read; 1 probe with 12 keys on both systems | "Re-verification" | Verified |
| ANALYSIS-003, 005, 006 | Read; the existing unit tests | "Re-verification" | Verified |
| What the round changed beyond those | Read of the badges, the mode switch, the notice's focus, the top line and the styles | "Changes beyond the six findings" | One link to ANALYSIS-001. No other fault |
| `docs/architecture.md` | Compared sentence by sentence with the code | "The document" | Three sentences are not true |
| Unit tests | `quiet.ps1 npx ng test --watch=false --include ...` for the file list, the keyboard folder, `keymap`, `actions`, `diff-keys` and `platform`, in the scratch copy | 199 existing tests passed. The 7 probes end as failed on purpose: that is how they print | Passed |
| Browser tests, .NET tests, full suites, builds | none | none | Not performed: excluded by the assignment |

## Findings

### ANALYSIS-001 (recheck): The guard ends too early, and the cursor then falls to the first file of the list

- Severity: warning (safety: nothing is staged unseen)
- Related task / requirement: B.5; design decision 12; requirement "Stage and unstage by one key"
- Locations: `layout/file-list/file-list.ts` 628-642 (`followLeft`), 604-608 (`wrote`), 610-622 (`leaving`), 172-184 (switch of the mode), 97-105 (`cursor`), 579-589 (`cursorTarget`); `state/with-changes.ts` 351-353; `layout/overlays/actions.ts` 420-430 (`write`)
- Observation: both gaps of the first report are closed when one write runs alone. But `follow` now ends when "git wrote" and "the read count went up" are both true and the file is still in the list. The count also goes up for a read that **began before the write**. The list then takes the old answer for the new one and drops `follow`. When the file leaves a moment later, nothing moves the cursor on. It falls to the first row of the list, and it stays there until the user moves it. The diff still shows the file that was staged.

  Probes. The files are `aa`, `m`, `n` unstaged; the cursor is on `m`, and Space staged `m`:

  | Case | What Space writes next | Right |
  | --- | --- | --- |
  | An older read ends during the write | `m` again, before the new read; then `aa` | nothing, then `n` |
  | An older read ends after git's answer | `m` again; then `aa` | nothing, then `n` |
  | The same, `m` is the last unstaged file and the unstaged list is read first | the first **staged** file, which it unstages | nothing |
  | Space, Down, Space: the answer of the first write is taken for the second | after `n` has left: `aa` | the file after `n` |
  | T (tree or flat list) while git writes | after `m` has left: `aa` | `n` |

  By the third case the first gap is open again.
- When it happens, by reading: a read is under way when the user presses Space. (a) Another program changes files in the same repository, so the app refreshes often. (b) The user taps Space quickly: the cursor moves when the unstaged list arrives, and the staged list of that same refresh is still being read. Not measured: how often this is hit in the real app.
- This is a step back for the cursor. By the first report's probe, the earlier target kept `follow` while the file stayed in its group, so the cursor went on to the next file.
- Can the guard stick: no lasting case found. A refused write clears it (probe). When the read never comes, only that one file stays blocked; another file under the cursor can be written (probe), and the next complete read frees it (probe). By reading, a lost connection reads the lists again, and another tab, or a list that failed and is built again, starts without the guard. `stage-all` and `unstage-all` do not use it.
- The other ways to a write, by reading: Shift+Space, the command panel's three entries and Delete ask the same guard, and Delete always asks the user. Held keys do not repeat a write (`repeats` is not set for them). The diff writes only lines that are on the screen, from one read of the diff.
- Proposed improvement and benefit: most of it is less code.
  1. `followLeft` does not end `follow` while the file is still there. Only `waits` uses "written and not read again". An early count can then at worst repeat a write of the same file, and the cursor always goes on.
  2. The switch of the mode does not clear `follow`.
  3. `cursorTarget` gives nothing when `cursorKey` is set and its row is not in the list. This is also the fix of ANALYSIS-021.
- Behavior-preservation risks: a submodule with changes inside keeps `follow` until the cursor moves. `waits` must allow the second write after the read, as the test of this round expects. Keep that test.
- Evidence type: test (the five cases); source observation (when it happens)
- Verification / measurement plan: the first and the fourth row of the table as unit tests in `file-list.spec.ts`: raise `read` between `leaving` and `wrote`, and write two files one after the other
- Relationship: remainder of ANALYSIS-001

### ANALYSIS-021: When another program takes the cursor's file away, the next Space writes the first file of the list

- Severity: warning (safety: nothing is staged unseen)
- Related task / requirement: B.5; design decision 12; the profile's "Other programs, including agents and terminals, using the same repository at the same time"
- Locations: `layout/file-list/file-list.ts` 97-105 (`cursor`), 166-193 (the effect on the groups), 579-589 (`cursorTarget`)
- Observation: this is the third path that the assignment asks for, and no write of the app is needed. The user reads file `m`. Another program reverts or commits it. The list is read again without `m`, and the cursor falls to the first row. Probe: the target is then `aa`. The list does not scroll to the new row, by reading: that happens only when a whole group appears or goes away. In a long list the cursor is then above the screen. The diff still shows `m`, and Space stages the first file. This does not last a moment: it stays until the user moves.
- It is not new in this round. The fallback is older than the change, but before the change no key wrote what it points at.
- Proposed improvement and benefit: point 3 of ANALYSIS-001, one condition. Better for the user, and optional: hand the cursor on by the rule of `followLeft`, so that it stands on the next file.
- Behavior-preservation risks: the default cursor, when nobody put it anywhere (`cursorKey` is null), must still write: the user sees it on the first row. A file in a closed folder also has no row; to write nothing is right there.
- Evidence type: test (the target); source observation (no scroll)
- Verification / measurement plan: one unit test in `file-list.spec.ts`: remove the cursor's file with no write and ask for the target
- Relationship: the same line fixes a part of ANALYSIS-001

### ANALYSIS-022: The key file still accepts letters and signs that no key gives

- Severity: suggestion
- Related task / requirement: A.6; requirement "One key map"
- Locations: `layout/overlays/keymap.ts` 86-97 (`SHIFTED_SIGNS`, `readKey`)
- Observation: the rule names what is refused, so everything else of one character passes. Probe: `Mod+Ф`, `Mod+Ö` and `§` give no fault. The letter and punctuation keys are read by their place, so `Mod+Ф` arrives as `Mod+A` and never runs, while the badge shows `Mod+Ф`.
- Proposed improvement and benefit: name what is allowed: one letter A to Z, one digit, or one of the eleven signs of `PLACED`. It replaces the list of refused signs and leaves no gap.
- Behavior-preservation risks: a sign of the extra key beside the left Shift of a European keyboard could then not be bound. The deny list already refuses `<`, which that key gives on many layouts.
- Evidence type: test
- Verification / measurement plan: one row in the existing fault test of `keymap.spec.ts`
- Relationship: remainder of ANALYSIS-004, outside its three cases

### ANALYSIS-023: "Stage all" by key repeats a write that its button does not

- Severity: suggestion
- Related task / requirement: requirement "Every key runs a command" (the same from its button)
- Locations: `layout/overlays/actions.ts` 855-857; `layout/file-list/file-list.html` 157
- Observation: the button is disabled while a file of its group is being written. The key and the command panel do not look at that. By reading, a second stroke before the lists are read sends the same files again. The first report tried that in a disposable repository: for a deleted file `git add` fails, so the user would see an error for a stage that worked. No file is written that was not in the group.
- Proposed improvement and benefit: leave out the entries that are pending, as `cursorTarget` does.
- Behavior-preservation risks: low
- Evidence type: source observation
- Verification / measurement plan: one unit test in `actions.spec.ts`, if this is fixed
- Relationship: the second gap of ANALYSIS-001, for whole groups

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | the identity above | The two gaps are closed for one write alone. Five probes open them again or lose the cursor; see above | **still failing** |
| ANALYSIS-002 | same | `keys.ts` 32 and 125 keep the places of the leader; `seriesOf` (`keymap.ts` 110-115) goes through `lookup` with them; the strip and the second key use the same list (39, 101). Probe with `"stage-cursor": "Mod+G S"`: the graph's series has no S, the file list's has it | verified |
| ANALYSIS-003 | same | `keys.ts` 143 looks up only `["window"]`. Alt+Down is then not found and not stopped, and the second listener runs nothing while a dialog is open (86). The window's chords and function keys are still stopped | verified |
| ANALYSIS-004 | same | Probe on both systems: `Down` for the next file and `Shift+Home` for stage are faults; `Mod+constructor`, `constructor+P` and `Mod+<` cannot be read; `Mod+Shift+,` is read, and the stroke of that key gives the same text. All name tables are `Map`s (`platform.ts` 11-16, `keymap.ts` 61-62, 80, 91) | verified; ANALYSIS-022 is left |
| ANALYSIS-005 | same | `actions.ts` 866 asks `command("commit")` and runs it. There is no circle: `command` answers "commit" before it reads the panel's list | verified |
| ANALYSIS-006 | same | `diff-view.html` 31 and 35 call `goToFile(…, "first", true)`, the function of the command. The button always gives the focus to the diff, which is the recorded decision | verified |

More on ANALYSIS-004:

- **The places.** The default map uses two punctuation keys. `Mod+/` is `Slash` on both systems. The key left of 1 is `Backquote` on Windows. The Mac default for it is `Mod+0`, so the Mac keyboards that have another key left of 1 are not affected. Both strokes give the right text in the probe. On a keyboard that prints another sign at that place, the text shows the US sign; that is the recorded decision. No real Mac was used.
- **`KeyFile.cs` unchanged is right.** It checks only the form: an object of texts or lists of texts. Which keys there are is known in the interface alone. A second list in the server would be a copy of one rule.

## Changes beyond the six findings

- **Room of the badges (QA-024): sound.** The row's room is a key in a signal. `letRoomGo` ends at once when no row has it, so moving the mouse costs nothing. In the diff the badges are always there and only hidden, so no button moves; two small elements for each drawn hunk.
- **Cursor over a switch of the mode (QA-025): sound for a quiet list.** During a write the switch clears `follow`; see ANALYSIS-001. `openFoldersTo` (`file-list.ts` 239-248) is the third copy of the loop of ANALYSIS-013.
- **Focus after a notice (QA-023): sound, by reading.** The page is watched only while a button of a notice has the focus, and a click or a move of the focus ends it. When one notice replaces another in one step, the focus goes to the first button of the new one. Design decision 15 says that the focus does not jump onto an offered action by itself. Here the user was in the notice already, and the ledger names this choice, so it is no finding.
- **`rememberTopLine`: sound.** It works out the row from the scroll position, because each row is 20 px high, and reads the line from the rows. After a jump the drawn elements are still those of the old place, which was the fault.
  - Very long files: it looks at one row, or a few when a fold or a hunk header is on top. The old code measured every drawn line for each scroll event. The new code is cheaper, and its cost does not grow with the file.
  - Side by side: it takes the right line of a pair, else the left one, and then the new number, else the old one. That is the order of the old code.
  - After it goes back to a line, it works out the same line again, so the place does not drift.
- **Line cursor: no layout cost that matters.** The frame, the bar and the colors only paint. The bold number stands in a grid column of fixed width, so its neighbors do not move. The bold hunk header changes only when the cursor goes to another hunk. The `:has()` rule depends on the focus and not on the cursor's line. By reading; not measured.
- **The deferred suggestions.** ANALYSIS-013 is a little worse: three copies now. ANALYSIS-009 is a little better: "Commit" has one rule. The others are as they were. None became a real fault.

## The document

"The keyboard (step 10a)" in `docs/architecture.md` is true of the code, but for these sentences:

- Line 340: "From a write of the cursor's file until the list shows its result, a stroke that would write does nothing" and "So no stroke writes a file that the user did not see under the cursor". Not true by ANALYSIS-001 and ANALYSIS-021. With the fixes the text can stay.
- Line 340: "and none repeats a write". Not true for "Stage all" and "Unstage all" (ANALYSIS-023).
- Line 338: "When the cursor's file leaves its group, the cursor goes to the file that followed it there". Not true when another program took the file away (ANALYSIS-021).

The three sentences that the first round corrected are true now.

## Assessment and limitations

- Of the six warnings five are verified and one is still failing. New: one warning (ANALYSIS-021) and two suggestions (ANALYSIS-022, 023). No critical finding: stage and unstage can be undone, and a discard always asks.
- ANALYSIS-001 and ANALYSIS-021 have one small fix in one file, and it removes a condition more than it adds.
- Not verified: how often the cases of ANALYSIS-001 happen in the real app. The probes give the list its inputs in that order; the order itself is read from `with-changes.ts` 353 and `app.store.ts` 310-323.
- Checks ran on Windows only. Mac behavior was read, not tried.
- Unexpected writes: none. The only file written in the repository is this report.
- ANALYSIS-024 to 040 are not used.
