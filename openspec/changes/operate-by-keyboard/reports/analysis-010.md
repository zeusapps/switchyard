# Analysis report: operate-by-keyboard / 10

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-29 01:12 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 10, recheck of five findings and review of Build 18
- Task and requirement references: [design](../design.md) decisions 8, 12 and 14; [spec](../specs/keyboard-operation/spec.md), requirements "Nothing is staged unseen", "Go to the uncommitted changes" and "Keys do not fight with typing"
- Scope: `git diff 0d8a7bc 6ec8d5c -- ui docs/architecture.md`. Read beside it: `panels.ts`, `file-list.ts`, `command-panel.ts`, `sidebar.ts`, `keymap.ts`, `with-writes.ts`, `with-drafts.ts`, `with-repositories.ts`, `app.store.ts`, and `tick` of the installed Angular 21.2.25
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=6ec8d5c baseline=9c79b06 files=97 diff=3758204a1728 untracked=0/e3b0c44298fc`
- Before/after identity: after the analysis the same summary. No unexpected change
- Prior reports / rechecked findings: [analysis-009](analysis-009.md): ANALYSIS-161, 162, 163, 164, 166. [qa-011](qa-011.md): QA-201, QA-202. [ledger](ledger.md): CI-004, CI-005

## Verdict

The five findings are fixed as they were reported. The renders that Build 18 added are safe and do no double work.

One way is left by which Space writes a file that is not the shown target: ANALYSIS-181. It needs no unusual key: "Next file" and then Space, both default keys. It is the same kind of gap as ANALYSIS-161, and it is older than Build 18.

**It must hold the merge** by the rule of the assignment. The effect is a wrong stage, which the user can take back; Delete asks first and names the file. The fix is one line, and it was tried.

| ID | Severity | In short |
| --- | --- | --- |
| ANALYSIS-181 | critical | "Next file", or a switch of the tab, and then Space before the next render writes the file of the old cursor |
| ANALYSIS-182 | warning | The key for the changes leaves the cursor where it is when the first file is already the open one |
| ANALYSIS-183 | suggestion | A second Enter in the closing command panel runs "Open repository" |

## Analysis performed

"Probe" means a temporary unit test in a scratch copy of `ui` outside the repository, now deleted. It drew the whole app component with the real store, key handler, list, diff, commit box and overlays, over a fake backend. "At once" means that two keys were sent with no timer and no render between them, as on a busy page. All runs were on Windows, in jsdom. jsdom has no layout, no inert content behind a dialog and no caret. No time was measured.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Unit tests of the target | `../scripts/quiet.ps1 npx ng test --watch=false` with `--include` for `layout/keyboard`, `layout/overlays`, `commit-box.spec.ts` and `diff-keys.spec.ts` | 19 files, 281 passed | Targeted only |
| Where the cursor is after each move (scope 1) | Probe, 22 cases | Section 1 | One critical gap |
| Renders at once (scope 2) | Reading, and a count of renders in the probe | Section 2 | No fault |
| ANALYSIS-164's fix (scope 3) | Probe and reading | Section 3 | Right |
| QA-202's fix (scope 4) | Reading | Section 4 | Harmless. The cause is not proved |
| CI-005 (scope 5) | Reading and probe | Section 5 | A fault of the test |
| Enter in the panel and in a question (scope 6) | Probe and reading | Section 6 | One suggestion |
| The architecture text, complexity (scope 7) | Reading | Section 7 | The new rule says a little more than the code does |

### 1. Every way to the list or the diff, then a key at once

| Way | Is the cursor on the shown target before the next key | Evidence |
| --- | --- | --- |
| The key for the changes, from the message and from the diff | yes: Space stages the file that the app went to, and Delete names it | probe |
| The same, when the first file is already open | the cursor stays where it was: ANALYSIS-182 | probe |
| Panel key to the list | yes, when nothing else waits for a render | probe |
| Go in, go back | yes, the same | probe |
| After a commit with changes left | yes, at the moment the focus arrives | probe |
| After the discard of the last change | the focus is in the history. No list is there | probe |
| **Next or previous file, in the list, then Space or Delete** | **no: the old file** | probe |
| **Next file in the diff, then Go back or the panel key, then Space** | **no: the old file** | probe |
| **After a switch of the tab, with the focus in the list** | **no: a path of the old tab is written in the new tab** | probe |
| Next file in the diff, then Space | yes: the file that the app went to | probe |
| Next file in the diff, then Shift+Space | nothing is written while the file is read | probe |

### 2. The renders at once

- **Not inside a running render.** Every call comes from a key, a click, a timer or the end of a request. `tick` throws when it is called inside itself, and no probe run showed that. Closing the dialog inside a render causes focus events, and these only set signals. By reading.
- **No double work.** The key for the changes calls `tick` two times. The first draws the list to go to, the second the chosen file. Both renders are needed, and the render that followed before then finds nothing to do. A panel key and the key of the message add none when nothing has changed. Closing the diff needs one real render.
- **A held key.** None of the commands with a new render repeats, but for "Close diff", which can run only once. So a long diff or a large graph costs a held key nothing more. By reading.

### 3. After a commit

| Case | Where the focus is | Evidence |
| --- | --- | --- |
| Nothing typed | in the list, on the first file | probe |
| A letter typed while the reads go on | stays in the message | probe |
| A message that git prepared fills the box | in the list | probe |
| Text typed in the last turn, after the look at the box | the key ends the move | reading |
| Amend chosen meanwhile, which fills the box | stays, by an act of the user | reading |

One rare case stays without typing: an AI draft that was asked for before the commit and arrives in the empty box after it. The focus is then in the message with the draft. That does no harm. No code is needed.

### 4. The caret of QA-202

- `restoreCaret` reads the selection that the field has and sets the same one. So it cannot move a caret that the user placed. It selects nothing that was not selected before the window opened. It runs only when the field has the focus, and skips fields that have no selection.
- It is at the place where the fault arises, right after `dialog.close()`, but it cures the effect. Its comment states the cause as a fact, while the cause is only likely. Only a run in a browser can show that it helps; that is QA's.

### 5. CI-005

The report of the developer is right. The arrow key sets the sidebar's row at once, in a signal. The sidebar's entry for a panel key is always the tree, and the tree reads that signal. Only the attribute in the page follows in the next render. Probe: Down, then the key of the main view, then the key of the sidebar, all at once, comes back to the new row.

### 6. Enter that runs an entry or answers a question

| Next key at once | What it does |
| --- | --- |
| Enter in the command panel | runs the first entry of the empty search: ANALYSIS-183 |
| A letter or Space in the command panel, also a single key of a key file | stays in the closing field and is lost |
| Enter, Space or Delete after the button of a question | nothing more: one discard was written, not two (probe) |
| A single key of the window from a key file, after the button of a question | runs its command, as it is meant to |
| The key of the message, Find, the key for the changes | right: they draw the window first |
| The keys of the sidebar, the main view and the list, F6 | lost in a browser, because the page behind an open modal dialog cannot take the focus. By reading. The fix of ANALYSIS-181 closes this too |

None of these writes on something that is not meant. A menu that Escape closes also gives the focus back one render later. Space at once wrote nothing in the probe.

### 7. The rule, and complexity

- The new sentence is right for the moves that Build 18 touched. It is not yet right for "what the focus stands on" after "Next file": ANALYSIS-181. It then only needs the words that each command key finds a drawn window.
- Build 18 adds two more places that draw at once, so there are now six, and it passes "by a key" through three more signatures (`back`, `close`, `toGraph`). ANALYSIS-165 is therefore a little more useful as a clean-up. It is less urgent, because the faults that it would close are small once ANALYSIS-181 is fixed. Keep it deferred.
- `toGraph` got a third parameter only so that closing by the button shows no focus ring. That is small. Take it up with ANALYSIS-165.

## Findings

### ANALYSIS-181: "Next file", or a switch of the tab, and then Space at once writes the file of the old cursor

- Severity: critical, by the rule of the assignment. Staging loses no work, and Delete asks first
- Related task / requirement: "Nothing is staged unseen"; decision 12
- Locations: `ui/src/app/layout/keyboard/keys.ts` 108-142 (`handle`) and 92-106 (`second`); `ui/src/app/layout/overlays/actions.ts` 724-741 (`atCursor`) and 752-759 (`toPanel`); `ui/src/app/layout/keyboard/navigation.ts` 78-83; `ui/src/app/layout/file-list/file-list.ts` 163-175
- Observation: these commands change the store, and the list hears of it only in the next render. A command key before that render asks the old list.
  - Probe, three unstaged files, the cursor on `a.txt`, default keys. **Alt+Down then Space in the list stages `a.txt`**; the app shows `b.txt`. With a render between them it stages `b.txt`.
  - Alt+Down then Delete asks to discard `a.txt`, while the list and the diff are on `b.txt`.
  - From the diff, Alt+Down, then Left or Alt+3, then Space stages `a.txt`.
  - Two tabs that both show their uncommitted changes, the focus in the list. The new tab arrives, then Space before its render: **the path under the old tab's cursor is staged in the new tab's repository**. Worktrees of one project have the same paths.
  - Older than Builds 17 and 18, which do not touch these lines. The gap is one task, as in ANALYSIS-161. "Next file, stage it" is a more common pair of keys than the one of ANALYSIS-161. For the tab, the gap starts when the backend answers, so no very fast second key is needed.
- Proposed improvement and benefit: draw the window before a stroke runs its command. In `handle`, after `lookup`: `if (found.length > 0) this.app.tick();`. The same line in `second`, because a key file can put these commands on a series. This is one rule in the one key handler, in place of a render after each command that changes something.
- Behavior-preservation risks: low.
  - With nothing changed the call does nothing.
  - Typing and the arrows inside lists do not reach it, so a held arrow costs nothing more.
  - A held "Next file" or scroll key draws once for each stroke. Before, strokes that queue on a busy page shared a render. This is a performance hypothesis and was not measured.
- Evidence type: measured result (probe). With the line in `handle`, every case above writes or names the file that the app went to, and in the new tab its own file. All unit tests under `src/app/layout` passed on the trial copy. The line in `second` is by reading.
- Verification / measurement plan: one unit test with the real list and the key handler: "Next file", then the key of stage with no render between; the second file is written.
- Relationship: the same kind of gap as ANALYSIS-161, by other keys

### ANALYSIS-182: The key for the changes leaves the cursor where it is when the first file is already the open one

- Severity: warning
- Related task / requirement: "Go to the uncommitted changes": the focus is on the first unstaged file; decision 8
- Locations: `ui/src/app/layout/keyboard/navigation.ts` 104-110
- Observation: the cursor follows the chosen file only when that file changes. When the first file is already open, nothing moves the cursor.
  - Probe: Down and, within the pause of 100 ms, the key for the changes. The first file stays open, the cursor stays on the second, and Space stages the second. After the pause the diff goes to the second file too.
  - By reading, with no hurry needed: in the tree, Left puts the cursor on a folder and the diff stays. The key for the changes then leaves the cursor on the folder, and Space says that a folder cannot be staged.
  - The cursor is drawn where Space acts, so nothing is staged unseen. Older than Build 18.
- Proposed improvement and benefit: after `this.open(id, file)`, draw once and call `this.panels.list()?.toFile()`, as "Go in" does. `toFile` also ends the pause of the arrow.
- Behavior-preservation risks: low. Marked files stay marked.
- Evidence type: measured result for the first case, also with the fix: the first file is staged. Source observation for the folder
- Verification / measurement plan: one unit test: the first file chosen, the cursor on another row, then the key

### ANALYSIS-183: A second Enter in the closing command panel runs "Open repository"

- Severity: suggestion
- Related task / requirement: QA-201, the same moment
- Locations: `ui/src/app/layout/command-panel/command-panel.ts` 103-107 and 109-112
- Observation: `run` empties the search and closes the panel, but the panel is on the screen until the next render. A second Enter then finds the full list and runs its first entry. Probe: "Show uncommitted changes", Enter twice at once: the system's folder dialog was asked for too. When the first entry opened a question, the second Enter also closes that question; by reading. Nothing is written.
- Proposed improvement and benefit: `run` does nothing when the command panel is no longer the open surface.
- Behavior-preservation risks: none found
- Evidence type: measured result (probe)
- Verification / measurement plan: reading. It can wait; ANALYSIS-165 would close it too

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-161 | `6ec8d5c` | Probe: the reported case stages `a.txt`; from the diff, Delete names `a.txt`; after a commit the cursor is on the file when the focus arrives. The new unit tests passed | verified, for the reported way. The same gap by other keys is ANALYSIS-181 |
| ANALYSIS-162 | `6ec8d5c` | Probe: Escape from the sidebar, then the key of the message at once: the focus is still in the message after 160 ms. The new unit test passed | verified |
| ANALYSIS-163 | `6ec8d5c` | Reading: the new move removes the old listener before its turn, and a listener that is added during the event does not run in it. The new unit test, with a list that is still being read, passed. The probe did not show a slow read | verified |
| ANALYSIS-164 | `6ec8d5c` | Probe, section 3 | verified |
| ANALYSIS-166 | `6ec8d5c` | Reading, section 7 | verified: the rule is there. It is fully true once ANALYSIS-181 is fixed |

QA-201: verified in the code by reading and by the unit tests, for Escape and for the panel's own key. CI-005: a fault of the test, section 5. CI-004: the test now waits for the button of the stash, which is the state that the commands of the series need. QA-202 and the three tests in the browser are QA's.

## Assessment and limitations

- Must hold the merge: ANALYSIS-181 only. ANALYSIS-182 is small and can go into the same build. ANALYSIS-183 can wait.
- Not performed, as assigned: browser tests, the full suites, a build of the app. No time was measured.
- Not checked: a Mac, the real window, the caret of QA-202 in a browser.
- The probe cannot say how often a key falls into the gap. In QA 11 the case of ANALYSIS-161 did not show in Edge.
- No unexpected writes. The scratch copy is deleted, no process of another run was stopped, and no window opened.
- The PM owns triage and the ledger.
