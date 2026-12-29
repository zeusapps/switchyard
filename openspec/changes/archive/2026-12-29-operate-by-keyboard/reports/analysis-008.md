# Analysis report: operate-by-keyboard / 8

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-28 20:28 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 8, narrow recheck of Build 15
- Task and requirement references: [tasks](../tasks.md) E.4 and E.5; [design](../design.md) decisions 10, 12 and 20; [spec](../specs/keyboard-operation/spec.md), requirements "One key map", "Keys do not fight with typing", "See a change after a step" and "Nothing is staged unseen"
- Scope and relevant neighboring paths: `git diff ac4e743 4aadfd7 -- src tests ui docs/architecture.md`; read beside it: `file-list.ts`, `keys.ts`, `keymap.ts`, `diff-rows.ts`, `with-writes.ts`, `with-changes.ts`
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=4aadfd7 baseline=9c79b06 files=94 diff=194ae6a0f591 untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line after the analysis
- Prior reports / rechecked findings: [analysis-007.md](analysis-007.md): ANALYSIS-121, 122, 123, 125 and 126

## Verdict

ANALYSIS-121, 122, 123 and 125 are verified. Of ANALYSIS-126, the texts in `docs/architecture.md`, the comment and decision 20 are verified. The two sentences of the spec no longer say what the first finding named, but they now leave out some keys: ANALYSIS-144.

No path was found that leaves the check of ANALYSIS-125 stuck for good.

There are 5 new findings, all suggestions. ANALYSIS-141 is a small step back that Build 15 made.

| ID | Severity | In short |
| --- | --- | --- |
| ANALYSIS-141 | suggestion | A step that ends in "There are no more changes." forgets the place of the scroll by key |
| ANALYSIS-142 | suggestion | "None of these keys writes" is not true for Space after Shift+Space |
| ANALYSIS-143 | suggestion | The keys of the diff can do nothing while the list draws its cursor on the shown file |
| ANALYSIS-144 | suggestion | The spec's words "a key that types a character" leave out Delete, Enter, Left and Right |
| ANALYSIS-145 | suggestion | Small code that can go: one copy of a rule, one test |

## Analysis performed

"Probe" means a temporary unit test in a scratch copy of `ui` outside the repository. The copy had no `.git` and is deleted. All runs were on Windows, in jsdom, which has no layout. The probes gave the view a size and a scroll place.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Unit tests of the target | `quiet.ps1 npx ng test --watch=false` with `--include` for the specs of the diff view, the keyboard, the file list, the details panel, the actions, the key map and the shortcuts screen; run on the clean copy of `4aadfd7` | 17 files, 511 passed | Targeted only |
| The new tests against the old code | `diff-keys.spec.ts` of Build 15 with `diff-view.ts` of `ac4e743` | 6 failed: three for 122, one each for 121, 123 and 125 | The tests see the faults |
| The four fixes | Reading and probes | "Re-verification" | done |
| Stuck keys | Reading and probes of the real file list | "The check of ANALYSIS-125" | done |
| Browser tests, full suites, app build, a Mac | none | none | Not performed: excluded by the assignment |

## Answers to the scope

### 1. The check of ANALYSIS-125

There is one check, `writing(file)` in `actions.ts` 692. Two places ask it: Space on the whole file (684), and Shift+Space and Delete in the diff (`diff-view.ts` 977). There is no other caller.

| Question | Answer | Evidence type |
| --- | --- | --- |
| The next file | Does not wait. The check names the group and the path | the new unit test; probe: the file "b" is free while "a" waits |
| A write that fails | The check is free again. The write ends its entry in both cases, and the list drops its wait | probe |
| A read that does not come | The keys of that one file stay dead until a read of the lists ends. A read that fails counts as ended, and the backend sends its notice after every write that reached the queue. Other files stay free. To leave the row and come back does not free it earlier. Space already had this rule | probe; reading |
| A change of the tab and back | Free. The list drops its wait, and the other tab's file with the same path does not wait | probe |
| No list on the screen | The check then looks only at the running write | reading |
| Several quick reads | Only the newest one counts, and it is newer than the write | reading |

**The side effect.** Shift+Space and Delete in the diff do nothing while the list's cursor has no row. Decision 12 says this in the same words: "while the cursor has no row, these keys do nothing". The requirement "Nothing is staged unseen" also asks it for a file that another program took. So the side effect agrees with both. When the user closes a folder with a click or with Left, the cursor goes to the folder's row. It then has a row, and the keys in the diff still work. One case goes further than the two texts: ANALYSIS-143.

### 2. What else Build 15 changed

| Part | Can it affect code outside the diff view | Evidence type |
| --- | --- | --- |
| `actions.ts` | No. The condition of Space moved into a method with the same words. The method is new, and only the diff view uses it from outside | reading |
| The two effects on `scrolledTo` | No. They set one private field | reading |
| `goTo` and the rendered passage | No, but they serve every diff: the uncommitted changes, a commit and a comparison | reading |
| Templates, styles, the store, the server | Not changed | reading |

So the full suites of QA 9 carry over for all code outside the diff view. The browser specs that go through the diff view do not carry over by this reason: `code-diff-view`, `keyboard-operation` and `keyboard-scenario` beside `keyboard-diff`, `markdown-diff-view` and `stage-and-commit-lines`. This analysis did not see whether QA runs the first three on this target. The PM can check it in QA's report.

### 3. The PM's part of ANALYSIS-126

- **Decision 20** agrees with the key table for the keys that Build 14 changed: Space, Shift+Space, Delete and the scroll keys. One key of a Mac is missing: see ANALYSIS-144.
- **"One key map"** and **"Keys do not fight with typing"** agree with the code for the function keys, the menu key and Escape. They do not cover Delete, Enter, Left and Right: ANALYSIS-144.

## Findings

### ANALYSIS-141: A step that ends in "There are no more changes." forgets the place of the scroll by key

- Severity: suggestion
- Related task / requirement: E.4; requirement "See a change after a step": a scroll by key does not move the place that the next step starts from
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 828-830, 840, 861 and 874; `docs/architecture.md` 353
- Observation: the fix of ANALYSIS-123 clears the place at the start of every step, also of a step that goes nowhere. The cursor is then off the screen with no remembered place, so the following step goes on from what is seen. Two cases, on the last file of the list:
  - The last change is tall. The user steps to it, scrolls down four times and presses "next change". The app says that there are no more changes. "Previous change" then goes to the top of the same tall change, and not to the change before it.
  - The user scrolls up by key from the last change and presses "next change" two times. The first stroke says that there are no more changes. The second one goes to the last change again.
- Before Build 15 both cases were right.
- Proposed improvement and benefit: clear the place in `goTo`, as [analysis-007.md](analysis-007.md) proposed, and not in `step`. The three lines in `step` and the new parameter of `hunkBeside` go, and one line comes. The two effects of Build 15 stay.
- Behavior-preservation risks: none found. With this change both cases were right, and all other tests of `diff-keys.spec.ts` and `file-list.spec.ts` passed, also the new test for ANALYSIS-123.
- Evidence type: probe on the target, on the code before Build 15, and on the trial fix
- Verification / measurement plan: the existing unit tests
- Relationship: follows from the fix of ANALYSIS-123

### ANALYSIS-142: "None of these keys writes" is not true for Space after Shift+Space

- Severity: suggestion
- Related task / requirement: E.5; decision 12
- Locations: `docs/architecture.md` 354, last sentence; `ui/src/app/layout/overlays/actions.ts` 692
- Observation: the new sentence says that from a write of the shown file until it is read again, none of these keys writes. Shift+Space and Delete keep this rule. Space does not look at a write of lines: in the probe, with a write of lines under way, Space sent the write of the whole file. An existing unit test, "stages the whole file by Space and a part of it by Shift+Space", also has this order. The effect is what the user asked for: the whole file is staged.
- Proposed improvement and benefit: correct the sentence: Shift+Space and Delete wait for any write of the shown file, and Space waits for a write of the whole file. No code is needed.
- Behavior-preservation risks: none
- Evidence type: probe; reading
- Verification / measurement plan: none

### ANALYSIS-143: The keys of the diff can do nothing while the list draws its cursor on the shown file

- Severity: suggestion
- Related task / requirement: E.5; decision 12; requirement "Nothing is staged unseen"
- Locations: `ui/src/app/layout/file-list/file-list.ts` 101-110 and 615-629
- Observation: two parts of the list answer "where is the cursor" in different ways. When the row of the cursor goes away and it was a folder, `cursor()` draws the cursor on the chosen file. `unseen()` looks only for the old row and says that there is no cursor.
  - In the probe the cursor was on the folder `src`, and the diff showed `src/a/x`. The last file of `src/b` left, so the tree joined the rows to `src/a`. The list drew the cursor on `src/a/x`, which is the shown file, and the check said that no key may write it.
  - Space, Shift+Space and Delete then do nothing, and the app says nothing, until the user moves the cursor. Space had this before. Shift+Space and Delete have it since Build 15.
- Proposed improvement and benefit: it is rare, so one line under "Known limits" in `docs/architecture.md` is enough. If a build touches this function, `waits` can let a file pass when the row that is drawn as the cursor is that file. That is one condition.
- Behavior-preservation risks, for the code way: with the chosen file in a closed folder the drawn cursor is the first file of the list. The condition must compare the file, so that this case stays blocked.
- Evidence type: probe of the real list; the code way was not tried
- Verification / measurement plan: none for the limit

### ANALYSIS-144: The spec's words "a key that types a character" leave out Delete, Enter, Left and Right

- Severity: suggestion
- Related task / requirement: requirements "One key map" and "Keys do not fight with typing"; decision 20
- Locations: `specs/keyboard-operation/spec.md` 23, 30-32 and 65; `design.md` 53; `ui/src/app/layout/overlays/keymap.ts` 148; `ui/src/app/layout/keyboard/keys.ts` 116
- Observation: this is mostly the wording that [analysis-007.md](analysis-007.md) proposed, and it was too narrow.

| Where | Text | Code |
| --- | --- | --- |
| `spec.md` 23 | The exceptions are a key that types a character, and Escape | Also Delete, Backspace, Enter, Left and Right: when a panel and the window both have one, the panel's wins and no clash is named. `docs/architecture.md` 304 says "types or moves" |
| `spec.md` 65 | Only a key that types a character does not run in a text field | Delete, Enter, Left and Right do not run there either, and must not |
| `spec.md` 32 | "no single key runs where the user types" | F1, F6 and the menu key run in the commit message |
| `design.md` 53 | Go to the uncommitted changes: Mod with the key left of 1 | On a Mac it is Cmd+0, because macOS takes the other one |

- Proposed improvement and benefit: in lines 23, 32 and 65, write "a key that a text field uses (it types, deletes or moves)". Add the Mac's key to decision 20. The default keys have no such case in line 23, so only the user's key file can meet it.
- Behavior-preservation risks: none
- Evidence type: reading
- Verification / measurement plan: `openspec validate --strict`
- Relationship: rest of ANALYSIS-126

### ANALYSIS-145: Small code that can go

- Severity: suggestion
- Related task / requirement: E.4, E.5; the profile's rule "one test per behavior"
- Evidence type: reading

| Where | What can go | Size | What removing it would break |
| --- | --- | --- | --- |
| `actions.ts` 693 | The key of an entry written by hand. `entryKey` of `with-writes.ts` has this rule, and the file list uses it | same line | nothing |
| `diff-keys.spec.ts` 314-334 | The unit test of the tall passage. It gives false sizes and checks the word that is passed to the browser. The new browser test checks the real place | about 20 lines | nothing for the tall passage; a passage that fits in the view is then checked by the existing browser tests of the Markdown views only |

- Proposed improvement and benefit: take these along when a build touches the files
- Behavior-preservation risks: none
- Verification / measurement plan: the existing tests

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-121 | `4aadfd7` | Reading: one function, which every step, arrival and view switch uses, takes "start" for a passage taller than the view, else "center". A passage is one block, or one row of a table. `revealedTop` is set after the scroll, as before. The new unit test passes, and fails on the old code. Not seen in a browser by this analysis | verified |
| ANALYSIS-122 | `4aadfd7` | Reading: the header row stands directly before the first line of the hunk, in both layouts and in "Whole file". Where nothing can be staged there is no header, and the view starts at the first unchanged line of the hunk. The unit tests pass with the new places, and three fail on the old code | verified |
| ANALYSIS-123 | `4aadfd7` | The new unit test passes, and fails on the old code: an old place no longer counts after a step, after the wheel, or in another file. Reading: the scroll event that follows a scroll by key finds the same place and keeps it, and a view switch still carries the place. Side effect: ANALYSIS-141 | verified |
| ANALYSIS-125 | `4aadfd7` | Section 1. The new unit test passes, and fails on the old code | verified |
| ANALYSIS-126, `docs/architecture.md` and the comment | `4aadfd7` | Reading: line 304 agrees with `faultsOf` and `typesNothing`; lines 352 and 353 agree with the code, but for ANALYSIS-141; the first part of line 354 is right, and its last sentence is ANALYSIS-142; the comment names Shift+Space or Delete | verified |
| ANALYSIS-126, decision 20 and the spec | the records at `4aadfd7` | Section 3. The contradictions that the finding named are gone | verified; the rest is ANALYSIS-144 |

## Assessment and limitations

- No finding must hold the trial package. If another build is made, ANALYSIS-141 is the one to take: it removes more code than it adds and was tried. ANALYSIS-142 and 144 are text only.
- Not verified here: the real place of a tall passage and of a header in a browser, a real wheel or scroll bar, WebKit, and a Mac.
- Unexpected writes: none by this analysis. The only file written in the repository is this report. A new QA screenshot appeared in the change root while it ran.
