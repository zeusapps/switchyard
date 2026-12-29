# Analysis report: operate-by-keyboard / 9

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-29 00:05 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 9, review of Build 17
- Task and requirement references: [design](../design.md) decisions 6, 8, 12 and 14; [spec](../specs/keyboard-operation/spec.md), requirements "Keys do not fight with typing" and "Nothing is staged unseen"
- Scope: `git diff c785963 a715e5d -- ui`. Read beside it: `keys.ts`, `panels.ts`, `file-list.ts`, `diff-view.ts`, `commit-box.ts`, `command-panel.ts`, `overlays.ts`, `with-changes.ts`, `with-diff.ts`, `app.store.ts`, and the render code of the installed Angular 21.2.25
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=a715e5d baseline=9c79b06 files=96 diff=e2ddc0a7ed0b untracked=0/e3b0c44298fc`
- Before/after identity: after the analysis `Summary: head=767a6e6 baseline=9c79b06 files=96 diff=e2ddc0a7ed0b untracked=0/e3b0c44298fc`. The head moved by records only; the diff is the same
- Prior reports / rechecked findings: [ledger](ledger.md), CI-003

## Verdict

The cause of CI-003 is fixed in the code: a panel key moves the focus before the next key. That part is verified.

Build 17 brings one new fault that blocks: right after the key for the uncommitted changes, Space can stage a file that is not the one the app went to (ANALYSIS-161). The fix is one line.

| ID | Severity | In short |
| --- | --- | --- |
| ANALYSIS-161 | critical | After the key for the changes, the next key writes the file of the old cursor |
| ANALYSIS-162 | warning | Escape that closes the diff still moves the focus later, and takes it from the next key |
| ANALYSIS-163 | warning | The key for the changes, pressed again while git reads, cancels itself |
| ANALYSIS-164 | warning | Text typed while a commit ends goes to the list, where Space stages |
| ANALYSIS-165 | suggestion | The two paths differ, and one path can replace both |
| ANALYSIS-166 | suggestion | One sentence for the architecture text |

## Analysis performed

"Probe" means a temporary unit test in a scratch copy of `ui` outside the repository, now deleted. It drew the real changed files list, diff, commit box, command panel and dialogs with the real store, over a fake backend. It sent two keys with no timer and no render between them, as on a busy page. The same probe ran on `c785963`, on `a715e5d` and on trial fixes. All runs were on Windows, in jsdom. jsdom has no layout, so no time and no scroll place was measured.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Unit tests of the target | `../scripts/quiet.ps1 npx ng test --watch=false` with `--include` for `layout/keyboard/*.spec.ts` and `overlays/actions.spec.ts` | 5 files, 123 passed | Targeted only |
| The fix (scope 1) | Reading and probe | Section 1 | One new fault, two gaps |
| The render on a key (scope 2) | Reading, also of Angular's `tick` | Section 2 | No fault |
| The two paths (scope 3) | Reading, probe, a trial with one path | Section 3 | They differ |
| What is still late (scope 4) | Reading and probe | Section 4 | Two warnings |
| Browser tests (scope 5) | Reading and probe | Section 5 | No hidden fault found |
| Texts (scope 6) | Reading | Section 6 | One sentence |

### 1. The fix

| Command by a key | Moves before the next key |
| --- | --- |
| The four panel keys, next and previous panel | yes, by reading and by the new unit tests |
| Find | yes. The box is drawn first. By reading |
| Command panel, new branch, shortcuts screen | yes. They are drawn and take the focus inside the same call, by `afterRenderEffect` in `overlays.ts`. By reading |
| Go to the message from the history | yes, also while git still reads the files, because the box does not wait for them. Probe |
| Go in, go back | yes when nothing is read. By reading |
| Go to the changes | yes, but the cursor of the list comes later: ANALYSIS-161 |
| Close the diff by Escape from outside it | no: ANALYSIS-162 |

### 2. The render on a key

- **No recursion.** `tick` runs only from `Actions.command` with a target, and only `keys.ts` gives one, from a real `keydown` listener on the document. No effect, no template and no render hook calls it. The inner events (`appmenu`, `togglemark`, `toggleline`, `diffenter`) do not come back to it. The focus events that a render causes only set signals in `panels.ts`.
- **Cost.** With nothing changed, `tick` does nothing: it looks at its dirty flags. With changes it does the render that would follow in the next task, and that later render then finds nothing to do. So the work moves and is not doubled. None of the commands that call it repeats while its key is held, so a held key adds no render. By reading, not measured.
- **A narrower call does not do the same.** `afterNextRender` waits for the next render, which is the fault itself. A component's own `detectChanges` does not run the root effects of the store, and these start the read of the new selection. Without them the old list would count as ready.

### 3. The two paths

- The deferred path is needed today for one reason: the command panel gives the focus back in the render after it closes. A trial shows that this reason goes away when the command panel draws once after it closed: ANALYSIS-165.
- They differ already. A deferred move from the command panel runs after a key that came later, and takes the focus back from it. Before Build 17 two panel moves were both deferred and kept their order.
- `Navigation.when` guards against this with its run number. `toPanel`, `walk` and `find` have no guard.

### 4. What is still late

"Trial keys" are the single keys of `trial-keymap.json`.

| Case | What the user meets when a key follows at once | Can it write what the user did not mean |
| --- | --- | --- |
| (a) Go to the changes while git reads | The next key cancels the move and acts at the old place. From a commit the diff closes and the list is empty, so Space, Delete and the arrows find nothing. With the trial keys, `G P` pushes from anywhere, as it is meant to | No. But the same key again cancels itself: ANALYSIS-163 |
| (a) Go into a file while its diff is read | The focus is still in the list. Space stages the same file. Delete asks about the whole file and names it, where in the diff it asks about one change. Down goes to the next file, and Space then stages that one, which the list shows under its cursor | No write of a file that is not under the shown cursor. By reading |
| (b) A commit that has not ended | The message is read-only while git commits, so letters are dropped. Between the end of the commit and the end of the reads after it, the box takes text again. Then the focus goes to the list | Yes, by typed text: ANALYSIS-164 |
| (c) A move from the command panel | A key in the same moment goes to the closing panel. A panel key works, and then the older move takes the focus back | A letter typed in a message can reach the diff or the list. Part of ANALYSIS-165 |
| (d) Draft instructions, rename of a tab | No key can run them: they are not in `COMMANDS`. From the command panel the window or the field is drawn in one render. The instructions are read-only until they are read, so early letters are dropped | No. By reading |

**Holding keys back while a move waits is not a good common remedy.** The wait can last up to 10 seconds. A held key would then run late, on a place that the user no longer looks at. A held Space or Delete would be a worse fault than a lost one. To cancel the move by the next key is the safe rule. Keep it, and fix ANALYSIS-161 to 163.

### 5. The browser tests

- `stage-and-commit-commit.spec.ts`: right. After a commit with changes left the diff covers the graph (decision 14). The old test looked at the graph in the moment before.
- `keyboard-diff.spec.ts`: the three waits hide no fault that the probe can see. "Next file" twice at once ends on the third file with the focus in the diff, and V then F at once does both, before and after Build 17. The probe has no layout. It does not show whether the line that was read keeps its height when F follows V at once.
- `keyboard-scenario.spec.ts`: the wait after the command panel hides case (c), a real gap of the product (ANALYSIS-165). With that fix the wait can go.

### 6. The texts

- Decision 6 and the requirement "Keys do not fight with typing" agree with the code.
- `docs/architecture.md` says "So no stroke writes a file that the user did not see under the cursor." This is false until ANALYSIS-161 is fixed. The section does not state the new rule: ANALYSIS-166.

## Findings

### ANALYSIS-161: After the key for the changes, the next key writes the file of the old cursor

- Severity: critical. It writes to the index what the user did not mean, which the assignment names as critical. Staging loses no work, and the discard question names the file.
- Related task / requirement: "Nothing is staged unseen"; decision 8; CI-003
- Locations: `ui/src/app/layout/keyboard/navigation.ts` 103-107 and 176-184; `ui/src/app/layout/file-list/file-list.ts`, the effect on `chosenKey` and `cursorTarget`
- Observation: `goUncommitted` chooses the first file and focuses the list at once. The list's cursor follows the chosen file only in an effect of the next render. A key before that render finds the focus in the list and the cursor on the old file.
  - Probe, three unstaged files `a`, `b`, `c`. The user went down to `c`, then to the commit message. Then the key for the changes and Space at once. The app shows `a`. **`c` is staged.** On `c785963` nothing is written.
  - The same from the diff with Delete: the question asks to discard `c`. On `c785963` no question opens.
  - With a render between the keys, `a` is staged, as it should be.
  - The gap is short, one task. It is the kind of gap that made CI-003 fail twice on the hosted Windows machine.
- Proposed improvement and benefit: draw once more after the move: `if (place) { then(place); this.app.tick(); return; }`. The deferred path needs the same after its `then(place)`, because the same gap is there after a commit.
- Behavior-preservation risks: low. The render would follow anyway.
- Evidence type: measured result (probe). With the line for the key's path, `a` is staged and the question names `a`. The deferred path is by reading.
- Verification / measurement plan: one unit test with the real list: cursor on the third file, the key for the changes, Space with no render between, the first file is written.

### ANALYSIS-162: Escape that closes the diff still moves the focus later, and takes it from the next key

- Severity: warning
- Related task / requirement: CI-003, the same fault by another key
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 1088 (`close`), run by `close-diff` in `actions.ts` 952
- Observation: `close` focuses the history in `requestAnimationFrame` and does not look whether the focus has moved on. Escape is a default key of the window and closes the diff from the sidebar, the tabs or the toolbar. In the list and in the diff "Go back" takes Escape first, so they are not touched.
  - Probe: Escape, then the key of the message at once. The focus is in the message, and one frame later it is in the history. Text typed from then on goes to the history. With the trial keys a typed "gp" there is a push.
  - Older than Build 17, which does not reach it.
- Proposed improvement and benefit: let `close` use the way that "Go back" has (`toGraph` in `navigation.ts`), which moves at once by a key and gives up when the user goes on. This also removes a second copy of "close the diff and go to the history".
- Behavior-preservation risks: the button of the diff uses `close` too. `restoreGeneration` must still go up.
- Evidence type: measured result (probe); the typed push is by reading
- Verification / measurement plan: one unit test: Escape from outside the diff, the key of the message, one frame later the focus is still in the message.

### ANALYSIS-163: The key for the changes, pressed again while git reads, cancels itself

- Severity: warning
- Related task / requirement: decision 8; "Go to the uncommitted changes"
- Locations: `ui/src/app/layout/keyboard/navigation.ts` 176-207 (`when`)
- Observation: a waiting move ends at the next key through its own `keydown` listener. The key handler listens at the same place and was added first. So a second chord starts its new move, and then the old listener raises the run number and ends the new move too.
  - Probe, the read takes 100 ms or more: one press ends on the first file in the list. Two presses end with no focus in any panel and no diff open.
  - This needs no busy page, only a slow read and an impatient second press. A single key, such as Enter, is not touched, because it is handled after the old listener.
  - Older than Build 17.
- Proposed improvement and benefit: a new move first removes the listeners of the one before. Keep `stop` in a field and call it at the start of `when`. A listener that is removed during the event does not run.
- Behavior-preservation risks: none found.
- Evidence type: measured result (probe); with the change two presses end on the first file
- Verification / measurement plan: one unit test with two presses during the read.

### ANALYSIS-164: Text typed while a commit ends goes to the list, where Space stages

- Severity: warning
- Related task / requirement: decision 14; "Keys do not fight with typing"
- Locations: `ui/src/app/layout/details-panel/commit-box.ts` 184-189 (`finish`); `ui/src/app/state/app.store.ts` 366-372; `ui/src/app/state/with-writes.ts` 180-186
- Observation: when git has committed, the box is empty and takes text again. The store then reads the history and the changes, and only after that the focus goes to the list. A user who starts the next message in this time is moved in the middle of a word. The next space stages or unstages the file under the cursor.
  - Probe: keys were sent all the time while a commit ended. In one of the runs on Build 17 the focus went to the list and Space staged the first file. In the others a key fell into the last turn and ended the move, so the result is a matter of luck.
  - With the trial keys more letters are commands: `g` then `p` pushes, `g` then `h` stashes ("through"), `g` then `u` pops the newest stash ("argument"). These run without a question. By reading.
  - Older than Build 17. The move itself is the decided behavior.
- Proposed improvement and benefit: in `finish`, stay when the box has text again after a commit that was made: the user has begun the next message. The draft is emptied at the commit, so one condition is enough.
- Behavior-preservation risks: a prepared message, such as that of a merge, must not count as typed text.
- Evidence type: measured result for Space; source observation for the rest
- Verification / measurement plan: one unit test in `commit-box.spec.ts`: text in the draft after the commit, no move.

### ANALYSIS-165: The two paths differ, and one path can replace both

- Severity: suggestion
- Related task / requirement: "Every key runs a command" (a command behaves the same from each place); CI-003
- Locations: `ui/src/app/layout/overlays/actions.ts` 527-545, 571-583, 613-619, 657-671, 685-688, 737-753; `ui/src/app/layout/keyboard/navigation.ts`, `byKey` in 6 methods; `ui/src/app/layout/command-panel/command-panel.ts` 103-107
- Observation: `byKey` goes through about 15 places only to choose between "now" and "later".
  - Probe with the real command panel: "Go to the main view" or "Find commits" from the panel, then the key of the message at once. The focus is in the message, and then the older command takes it back to the diff or to the search field. On `c785963` the message kept it after "Go to the main view"; "Find commits" took it back there too.
- Proposed improvement and benefit: draw once in the command panel between `dismissOverlay()` and `action.run()`. The panel then gives the focus back in that call, and each command can move at once. `byKey`, both `setTimeout` and the frame in `find` can go, and case (c) is closed. `Navigation.when` keeps its wait for reads only. This also gives ANALYSIS-161 one place for its line.
- Behavior-preservation risks: a menu entry closes its menu in another way (`execute` in `overlays.ts`). By reading, no menu entry runs one of these moves. The move after a commit would also be made at once. That is right only with ANALYSIS-164 fixed: in the trial Space then staged the first file every time.
- Evidence type: measured result (trial in the scratch copy: the probes of the command panel and of ANALYSIS-161 and 163 all end at the right place). The existing unit tests were not run on the trial.
- Verification / measurement plan: the keyboard specs, the search spec and the command panel spec. It can wait for a later change: it is not needed for the fixes above.

### ANALYSIS-166: One sentence for the architecture text

- Severity: suggestion
- Related task / requirement: documents
- Locations: `docs/architecture.md`, "The one key handler"
- Observation: the rule that CI-003 taught is only in two comments of the code. A later command with a timer of its own would bring the fault back, as `close` in ANALYSIS-162 shows.
- Proposed improvement and benefit: add one rule to the list: "A key that moves the focus moves it before the next key: the window is drawn at once, and no timer or frame stands between. Only a place that git still has to read comes later, and the next key ends that wait."
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: reading, after ANALYSIS-162

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| CI-003 | `a715e5d` | Reading: `toPanel` and `walk` have no timer by a key. Probe: the key of the message, then a look at the focus with no timer between: `c785963` had not moved, `a715e5d` is in the message. The new unit test covers the case of the failed run, the sidebar's filter | verified in the code. The hosted Windows run is still the proof for the browser. The fix brings ANALYSIS-161 |

## Assessment and limitations

- Recommended before the merge: ANALYSIS-161. ANALYSIS-162 and 163 are small and belong to the same fault, so the same build can take them. ANALYSIS-164 is older and small. The two suggestions can wait.
- Not performed, as assigned: browser tests, the full suites, a build of the app. No time was measured.
- Not checked: a Mac, the real window, CI-004.
- No unexpected writes. The scratch copy is deleted, no process of another run was stopped, and no window opened.
- The PM owns triage and the ledger.
