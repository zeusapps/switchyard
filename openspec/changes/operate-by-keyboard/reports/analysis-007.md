# Analysis report: operate-by-keyboard / 7

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-28 19:35 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 7, recheck of four findings and review of Build 14
- Task and requirement references: [tasks](../tasks.md) E.4 and E.5; [design](../design.md) decisions 6, 10 and 12; [spec](../specs/keyboard-operation/spec.md)
- Scope and relevant neighboring paths: `git diff 6a3f70e ebd8e2c -- src tests ui docs/architecture.md`; read beside it: `file-list.ts`, `navigation.ts`, `line-choice.ts`, `diff-rows.ts`, `with-changes.ts`, `with-writes.ts`, `with-diff.ts`, `trial-keymap.json`
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=ebd8e2c baseline=9c79b06 files=94 diff=5351d9301fb2 untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line after the analysis
- Prior reports / rechecked findings: [analysis-006.md](analysis-006.md): ANALYSIS-101 to 105

## Verdict

ANALYSIS-101, 102, 104 and 105 are verified. The two sentences of ANALYSIS-103 no longer forbid what decision 6 allows.

Space inside the diff cannot stage a file other than the shown one. An old key file loses only its line for `stage-diff-file`.

There are 8 new findings: 1 warning and 7 suggestions. No finding is critical.

| ID | Severity | In short |
| --- | --- | --- |
| ANALYSIS-121 | warning | In the rendered Markdown a passage taller than the view is shown at its middle, not from its top |
| ANALYSIS-122 | suggestion | A step to a tall change now hides the header of that change |
| ANALYSIS-123 | suggestion | The place of an old scroll by key is not forgotten at the next step |
| ANALYSIS-124 | suggestion | In the source view of a Markdown file, a layout switch loses the place of the next step |
| ANALYSIS-125 | suggestion | Directly after Space, Shift+Space still writes a part of the same file |
| ANALYSIS-126 | suggestion | Some sentences of the plan and the documents do not agree with the code |
| ANALYSIS-127 | suggestion | Two new unit tests repeat what other tests or the table say |
| ANALYSIS-128 | suggestion | Small code that can go |

## Analysis performed

"Probe" means a temporary unit test in a scratch copy of `ui` outside the repository. The copy had no `.git` and is deleted. All runs were on Windows, in jsdom, which has no layout. The probes gave the view a size and a scroll place.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Unit tests of the target | `../scripts/quiet.ps1 npx ng test --watch=false` with `--include` for the specs of the keys, the panels, the navigation, the key map, the shortcuts screen, the actions and the diff's keys | 7 files, 179 passed | Targeted only |
| The four fixes | Reading and probes | "Re-verification" | done |
| Task E.4 | Reading and probes, two of them before and after a trial fix | Section 1; findings 121 to 124 | Real scrolling not tried |
| Task E.5 | Reading and probes | Section 2; finding 125 | done |
| Simplification | Trial changes with the targeted tests | Findings 127, 128 | done |
| Browser tests, full suites, app build, a Mac | none | none | Not performed: excluded by the assignment |

## Answers to the scope

### 1. A change after a step (E.4)

| Question | Answer | Evidence type |
| --- | --- | --- |
| Middle, or from the top | Right in one column, side by side and "Whole file". The rows of the change count, so a pair of lines counts once. In the rendered Markdown: ANALYSIS-121 | existing tests; reading |
| The two scroll commands | Half of the view's height, for lines, rendered Markdown and the blocks in place of lines. They move neither cursor. While a file is read they do nothing | existing tests; reading |
| Next step after a scroll by key | From the cursor, also off the screen. Two gaps: ANALYSIS-123 and 124 | probe |
| Next step after a scroll by the wheel | From what is seen | probe |
| Scroll by key before any step in the file | There is no cursor yet, so the next step goes on from what is seen. That is useful: the change that was just read is not shown again. The requirement does not name this case | probe |
| Held key | Both kinds of command repeat, one move for each stroke | reading |
| Cost of a step | 0.2 ms with 10,000 rows and 500 changes. 1.4 to 2.4 ms with 100,000 rows and 5,000 changes | probe, not a browser time |
| Cost of a step from what is seen | 1.9 s in the middle of 100,000 rows with 5,000 changes, because each change is looked up in all rows. By calculation about 20 ms with 10,000 rows. This was so before Build 14, and no finding is made of it | probe; calculation |
| A second layout | None found. A step reads the size once and then scrolls. A scroll reads the place, writes it and reads it back, and a changed scroll place does not make the layout old | reading |

### 2. Staging by one key (E.5)

| Question | Answer | Evidence type |
| --- | --- | --- |
| The next file after the whole file is staged from the diff | Right. The list's cursor goes to the shown file first, then on by the list's rule, and the focus stays in the diff | reading; the developer's browser test was read, not run |
| The first stroke that only brings the cursor into view | It belongs to Shift+Space and Delete, which act on lines. Space acts on the shown file and does not need it | existing tests; reading |
| The time after a write | Space waits for its own write and for the list. Shift+Space waits only for a write of lines: ANALYSIS-125 | probe |
| Can Space in the diff stage another file | No. It writes the chosen file, and the chosen file and the open diff are set and removed together. When the list's cursor is on another row, it goes to the shown file first | reading |
| The file was taken away by another program | The cursor has no row, so Space does nothing. This also holds for a file in a closed folder. If the list itself is gone for a moment, Space names the shown file again, which changes nothing | reading |
| A key file with `stage-diff-file` | A notice says "stage-diff-file: there is no such command.", and every other line applies. The app does not change the file. No released version had this name, so no code is needed | probe |

### 3. Architecture text

The parts that Build 14 changed agree with the code, but for the places in ANALYSIS-121 and 126. The code itself stays in its layers: the commands in `actions.ts`, the place and the scrolling in the diff view, the keys in the key map.

## Findings

### ANALYSIS-121: In the rendered Markdown a tall passage is shown at its middle

- Severity: warning
- Related task / requirement: E.4; requirement "See a change after a step"; decision 10
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 1470-1474; `docs/architecture.md` 352
- Observation: the requirement has no exception for a view. In the rendered view each step calls `scrollIntoView` with `block: "center"`. For an element taller than the view, the browsers then put its middle in the middle, and its start is above the view. A new table, code block or list is one passage, so this can happen in any longer document. Rendered is the first view of a Markdown file. The user must scroll up to read the change from its start.
- Proposed improvement and benefit: use `"start"` when the passage is taller than the view, else `"center"`. It is two lines in one function, which every step and every arrival uses. The other way is one sentence in the requirement that leaves the rendered view out.
- Behavior-preservation risks: the current passage must stay current after the scroll. `revealedTop` is set after it, as now.
- Evidence type: reading of the code and of the rule for `scrollIntoView`; not seen in a browser
- Verification / measurement plan: one step to a table taller than the view, in the existing browser test of the Markdown views

### ANALYSIS-122: A step to a tall change now hides its header

- Severity: suggestion
- Related task / requirement: E.4; decision 10
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 28-29 and 887
- Observation: a tall change is shown from two rows above its first changed line. In a working tree diff the header of the change is four rows above that line: the header and three unchanged lines. In the probe the header was in row 208 and the view started at row 210; side by side 203 and 205. So the header with "Stage hunk", the badge of Shift+Space and the mark is just off the screen. Before Build 14 the step started at the header.
- Proposed improvement and benefit: start at the header, as before: `(this.rowOf(hunk.start) - (this.choosing() ? 1 : 0)) * DIFF_ROW_HEIGHT`. The user sees what Shift+Space acts on, and the constant with its comment goes.
- Behavior-preservation risks: the change starts two rows lower. Three numbers in `diff-keys.spec.ts`, one limit in `keyboard-diff.spec.ts` and one half sentence in `docs/architecture.md` change with it.
- Evidence type: probe, before and after the trial fix
- Verification / measurement plan: the same unit tests with the new numbers

### ANALYSIS-123: The place of an old scroll by key is not forgotten at the next step

- Severity: suggestion
- Related task / requirement: E.4; decision 10
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 197, 850, 861 and 870
- Observation: the view remembers the scroll place that a scroll key left, and compares only the number. Nothing clears it, not even another file. The top of a file is always 0, so this number comes back easily. In the probe: scroll up by key at the top, two steps, back to the top by the wheel, one step. The step went to the third change. With no scroll key before, it went to the first change, which is what is seen.
- Proposed improvement and benefit: `this.scrolledTo = null;` at the start of `goTo`. One line. In the scratch copy the step then went to the first change.
- Behavior-preservation risks: none found. After a step the cursor is in view, so the old place has no use. The only tests that failed in that run were the three of ANALYSIS-122.
- Evidence type: probe, before and after the fix
- Verification / measurement plan: the existing unit tests

### ANALYSIS-124: In the source view of a Markdown file, a layout switch loses the place of the next step

- Severity: suggestion
- Related task / requirement: E.4; requirements "See a change after a step" and "View switches keep the place"
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 590-597, beside 767-784
- Observation: `keepPlace` carries the place of the scroll key over a view switch. The layout switch of a Markdown file has its own path, which does not. In the probe: a step to the second change, four scrolls down by key, a layout switch, then the previous change. In a text file the step went to the first change. In a Markdown file it went to the second one again. So two mechanisms do one job, and a new rule reached only one of them.
- Proposed improvement and benefit: use `keepPlace` for both and delete the Markdown branch, about 8 lines. "Whole file" already uses `keepPlace` for Markdown source.
- Behavior-preservation risks: the branch goes to the passage that was current in the rendered view when that passage is on the screen. `keepPlace` keeps the cursor's line or the first change in view, which is the same place in most cases.
- Evidence type: probe for the fault; the fix was not tried
- Verification / measurement plan: the browser tests of the Markdown views. It can wait until a build touches this function

### ANALYSIS-125: Directly after Space, Shift+Space still writes a part of the same file

- Severity: suggestion
- Related task / requirement: E.5; decision 12: between a write and the next read of the lists these keys do nothing
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 969-971, beside `ui/src/app/layout/overlays/actions.ts` 685
- Observation: `actAtCursor` waits only for a write of lines. In the probe, with the write of the whole file under way, Shift+Space sent the lines of the same file, while a second Space sent nothing. The server refuses the lines, because the diff is another one by then, so nothing wrong is staged. By reading, one effect is left: in a file with a single change, the refusal can end the list's wait, and the next file then does not show by itself. The gap was there before Build 14 with the keys the other way round. Now Space is the common key.
- Proposed improvement and benefit: put the check of line 685 into one function and ask it in both places.
- Behavior-preservation risks: Shift+Space on the next file must not wait for the file before. The check names the file, so it does not.
- Evidence type: probe for the second write; reading for its effect
- Verification / measurement plan: one line in the unit test that stages by both keys

### ANALYSIS-126: Some sentences of the plan and the documents do not agree with the code

- Severity: suggestion
- Related task / requirement: E.2, E.5; requirements "One key map" and "Keys do not fight with typing"
- Evidence type: reading; probe for the clash of F6

| Where | Text | Code |
| --- | --- | --- |
| `design.md` 56 (decision 20) | "Stage or unstage: Space. The whole file from the diff: Shift+Space." | The other way round since E.5. The scroll keys are missing in this list |
| `spec.md` 23 | The exception holds for every key without a modifier | F1, F6 and the menu key have no exception: they are named as a clash |
| `spec.md` 65 | A key without a modifier does not run in a text field | F1 and F6 do, and must: F6 leaves the commit message |
| `docs/architecture.md` 304 | "no command of the commit message has a single key" | Function keys, Escape and the menu key are allowed. Named before in [analysis-006.md](analysis-006.md), section 5 |
| `docs/architecture.md` 354 | "Space does the same with the whole file", after the rule of the first stroke | Space has no first stroke that only shows the cursor |
| `diff-view.ts` 952 | "What Space or Delete does in the diff" | Shift+Space or Delete |

- Proposed improvement and benefit: in the spec, write "a key that types a character" in place of "a key without a modifier" in both sentences, and name Escape in the exception of line 23. The spec becomes the standing text at the archive. The other places need a few words.
- Behavior-preservation risks: none
- Verification / measurement plan: `openspec validate --strict`

### ANALYSIS-127: Two new unit tests repeat what other tests or the table say

- Severity: suggestion
- Related task / requirement: E.2, E.5; the profile's rule "one test per behavior"
- Locations: `ui/src/app/layout/overlays/keymap.spec.ts` 74-86 and 88-94
- Observation:
  - Lines 88-94 write the default keys of four commands a second time. The table itself says that a change of a key is a change of that table and of nothing else. The user will change these keys. The behavior has its test in `diff-keys.spec.ts` with real key events.
  - Lines 74-86 hold a third copy of the trial layout, beside `trial-keymap.json` and `keyboard-operation.spec.ts`. The test does not read the file, so it cannot find a fault in it. Its check of the defaults is the same as in line 13. The browser test already checks that the layout gives no notice.
- Proposed improvement and benefit: delete both, about 20 lines
- Behavior-preservation risks: the trial layout is then not checked with Mac keys. The probe checked the real file on both systems and found no fault.
- Evidence type: reading; probe for the file
- Verification / measurement plan: none

### ANALYSIS-128: Small code that can go

- Severity: suggestion
- Related task / requirement: E.4, E.5; ANALYSIS-102
- Evidence type: the first four were tried together in the scratch copy, and the 144 targeted tests passed. The last one is by reading.

| Where | What can go | Size | What removing it would break |
| --- | --- | --- | --- |
| `actions.ts` 678 | The check for an open diff in `wholeFromDiff`. Its only caller has made it | 1 line | nothing |
| `actions.ts` 609-620 | `stage-change` and `discard-cursor` have the same five lines. One case can serve both | 4 lines | nothing |
| `actions.ts` 621-626 | The two scroll cases. The general way finds the entries of lines 931-932, with the same words when no diff is open | 6 lines | nothing |
| `panels.ts` 42-44 and 149 | Four of seven panels are named as not remembered, and a second table has one entry. One table of what is remembered (tabs and toolbar everything, the message its two fields) says both | the long condition | nothing |
| `diff-view.ts` 608, 845 and 948 | Three copies of the list of what a diff can show | 2 copies | nothing |

- Proposed improvement and benefit: take these along when a build touches the files. They need no build of their own.
- Verification / measurement plan: the existing unit tests

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-101 | `ebd8e2c` | Probe: `G` then `Ctrl+P`, and `G` then `Shift+P`, ran nothing. `Ctrl+G` then P pushed, with Ctrl held and without. A leader with Ctrl and Shift took its second key with both held, with one held and with none | verified |
| ANALYSIS-102 | `ebd8e2c` | Reading: the main view remembers no element, and its first entry that is shown is the content. Existing test: with the focus on the frame, the key goes to the lines. A real click was not tried | verified |
| ANALYSIS-103 | the two sentences of the spec | Reading: both now allow a single key of the window, and the panel's key wins, as decision 6 and the code say. A smaller gap for function keys is in ANALYSIS-126 | verified |
| ANALYSIS-104 | `ebd8e2c` | Probe on both systems: F6, F1 and Shift+F10 for a panel are named as a clash, and so is a series that starts with F6. Escape is not | verified |
| ANALYSIS-105 | `ebd8e2c` | Probe on both systems: `X S` for a panel and for the window is named. A panel's `G` beside the window's `G P` is not. In the handler, `G` in the changed files opened no strip, and in the history it did | verified |

The defaults and the real `trial-keymap.json` give no notice on Windows and on a Mac. Evidence: probe. The fix of ANALYSIS-101 also closes ANALYSIS-010, which is deferred. Evidence: probe.

## Assessment and limitations

- No finding must hold the trial package. ANALYSIS-121 needs a decision: the fix of two lines, or a limit in the requirement.
- If a build is made for it, ANALYSIS-122 and 123 are in the same part of the file. One removes a constant and one adds a line.
- Not verified here: real scrolling and its layout cost, a held key, a real mouse click on the diff's header, WebKit, and a Mac.
- Unexpected writes: none by this analysis. The only file written in the repository is this report. Two new QA screenshots appeared in the change root while it ran.
- For the PM: in `ledger.md` line 148 two table rows stand on one line, ANALYSIS-109 and QA-141.
