# Analysis report: operate-by-keyboard / 11

## Review target

- Reviewer / role: independent code analyzer / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / version not available / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-29 03:15 UTC
- Change root / assignment: `openspec/changes/operate-by-keyboard` / Analysis 11, recheck of two findings and review of Build 19
- Task and requirement references: [spec](../specs/keyboard-operation/spec.md), requirements "Nothing is staged unseen", "Go to the uncommitted changes" and "Keys do not fight with typing"
- Scope: `git diff 8a1fc7c 685eeca -- ui docs/architecture.md`. Read beside it: `actions.ts`, `panels.ts`, `file-list.ts`, `details-panel.ts`, `commit-box.ts`, `diff-view.ts`, `graph-view.ts`, `sidebar.ts`, `prompt.ts`, `with-overlay.ts`, `with-repositories.ts`, and `tick` of the installed Angular 21.2.25
- Baseline commit: `9c79b06`
- Implementation identity, before: `Summary: head=685eeca baseline=9c79b06 files=98 diff=da686d022f7c untracked=0/e3b0c44298fc`
- Before/after identity: after the analysis the same summary. No unexpected change
- Prior reports / rechecked findings: [analysis-010](analysis-010.md): ANALYSIS-181, 182. [qa-012](qa-012.md): QA-221, QA-222. [analysis-009](analysis-009.md): ANALYSIS-165

## Verdict

ANALYSIS-181 and ANALYSIS-182 are verified. **Nothing that I found must hold the merge.** ANALYSIS-165 can stay deferred.

No key was found that still writes a file that the window does not show under the cursor. Four smaller things are left:

| ID | Severity | In short |
| --- | --- | --- |
| ANALYSIS-201 | warning | A key at the same instant as Enter on a move of the command panel acts at the old place. In the list, text for the message then stages the shown file. This is what is left of QA-222 |
| ANALYSIS-202 | warning | When another tab arrives, a click or a typed letter before the next render goes to the new tab, with the file or the text of the old one |
| ANALYSIS-203 | suggestion | A question that opens inside the draw does not stop the command of that key |
| ANALYSIS-204 | suggestion | Enter in a name prompt closes one render later, and a second Enter at once runs the prompt twice |

201 and 202 are older than Build 19. 202 is older than the whole change for the files.

## Analysis performed

"Probe" means a temporary unit test in a scratch copy of `ui` outside the repository, now deleted. It drew the whole app component with the real store, key handler, list, diff, commit box and overlays, over a fake backend. "At once" means no timer and no render between two events. All runs were on Windows, in jsdom, which has no layout, no inert content and does not paint.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Unit tests of the target | `../scripts/quiet.ps1 npx ng test --watch=false` with `--include` for `layout/keyboard`, `layout/overlays`, `layout/command-panel`, `layout/file-list` and `diff-keys.spec.ts` | 347 passed | Targeted only |
| Ways past the draw (scope 1) | Probe and reading | Section 1 | 201, 202 |
| The draw itself (scope 2) | Probe, and reading of Angular | Section 2 | 203 |
| The older renders (scope 3) | Reading | Section 3 | They stay |
| QA-221 and QA-222 (scope 4) | Probe and reading | Section 4 | Right. 204 beside them |
| ANALYSIS-165 (scope 5) | Probe, also with a trial fix | Section 5 | Can stay deferred |
| The browser test (scope 6) | Reading | Section 6 | A good test |
| The rule (scope 7) | Reading | Section 7 | Agrees with the code |

### 1. Ways by which a command can read what is not drawn

Closed, by the probe. In each case the page showed the written file when the write was sent:

- "Next file" then Space, in the list and in the diff;
- "Next file" then stage by the second key of a series;
- another tab arrives, then Space: the file under the new tab's cursor, in the new tab.

What is left:

| Way | What the next writing key or click can do | Evidence |
| --- | --- | --- |
| Arrows in the list, then Space | right. The list sets its cursor at once, not in a render | probe, reading |
| Arrows or a step in the diff, then Shift+Space | right. The cursor and the scroll position are set at once. While the next file is read there is no diff, so nothing is written | reading |
| Text fields | a typed letter is stored at once. After a switch of the tab it goes to the new tab: ANALYSIS-202 | probe |
| A click right after a key in the same tab | right. The button acts on the row or the lines it was drawn for. A write of lines also carries the hash of that read | reading |
| **A click when another tab has arrived and is not drawn** | **stages the old tab's path in the new tab: ANALYSIS-202** | probe |
| Enter in the command panel | runs the entry of the text as it is now. The entry acts on the state of that moment | reading |
| **A move of the command panel, then a key at once** | **acts at the old place: ANALYSIS-201** | probe |
| Effects that set signals | settled. One `tick` repeats until nothing is dirty, up to 10 times. The list needs two rounds | reading, probe |
| Work in a later frame | only scrolls the row or the diff into view. The cursor in the diff is empty until its file has arrived, and Shift+Space then only places it | reading |
| Rows of a virtual list | not asked. The commands read the list of rows, not the drawn ones | reading |
| Data between the draw and the command | not possible: both run in one turn. What the draw itself starts can open a question: ANALYSIS-203 | reading, probe |
| A key while the backend still switches the tab | acts in the old tab, which the window still shows. This is the longest gap, one answer of the backend. It is not unseen | probe |

### 2. The draw

- **Inside a running render or an effect:** no way found. `tick` throws when it is called inside itself. No product code sends a key event or calls `click()`, and no focus handler calls `tick`.
- **An error in the draw.** Probe with a view that throws. The command does not run, nothing is written, and the key is lost. While the view keeps failing, every key of the map is lost, also the command panel. The browser's own action of the chord is not stopped then. When the view draws again, the next Space writes the right file. No series waits. This is the safe side: a command must not act on a window that could not be drawn. No code is needed.
- **Cost.** The draw replaces the render that would follow: Angular cancels its planned render after a `tick`, so nothing is drawn twice.
  - Probe, 5,000 changed files, 40 strokes of "Next file" with none waited for: 24 and 26 ms a key with the draw, 23 and 25 ms without it. That is within the noise. The time goes into finding the next file, not into the draw. jsdom does no layout or paint.
  - The only new cost comes when strokes queue: they shared one render before, and now each draws. That matters when one render takes longer than the pause of a held key, about 30 ms.
  - A large graph does not make it so, by reading. Its rows are virtual, its list is made again only when the number of rows changes, and its own arrows do not go through the handler. This is a hypothesis, not a measurement.

### 3. The renders of Builds 17 and 18

The developer is right. A letter or an arrow does not go through `handle`, so it needs the render of the move before it. One example: after "Go in" to a list, an arrow before the render would be undone by the effect that follows the chosen file.

One render does little now: in `goUncommitted` the last one, in `go`, follows a render and a `toFile` that already put the cursor right. It draws only that cursor. It is not worth a special case.

### 4. QA-221 and QA-222

- **The caret goes only into the field that was left.** The code asks that the element is the one kept in `previous` and that it has the focus. In any other case it is not touched, or it goes to the end of a text that changed.
- **A selection is kept**, with its direction. It is lost only when the text changed, where its numbers mean nothing.
- **No button of a question acts twice.** Probe: two clicks at once on the confirming button ran the action once. The answer is taken before the draw, so the dialog cannot close before it.
- **Cancel** now stops its click from reaching the dialog. Nothing listens for it there: `outside` acts only on the dialog itself.
- **Enter in the command panel** closes the panel, and the focus is back in the same turn (probe).
- A name prompt is not part of the fix: ANALYSIS-204.

### 5. The case that is left of QA-222, and ANALYSIS-165

- What the key can do: it runs its normal command at the place that had the focus before the panel. Space stages or unstages the file under the shown cursor. Delete asks. A letter does what the key file gives it there; by default most letters do nothing. A series such as push needs its leader first.
- Can it write something not meant: **yes, but not unseen.** The file is the one that the window shows under the cursor. A stage can be undone.
- When: only in the time between Enter and a timer of 0 ms. In the probe a key 5 ms after Enter was right already. A key that waits while a busy page draws can also fall into it. Build 18 ended the same way: the probe with its command panel staged the same file.
- **ANALYSIS-165 can stay deferred.** Its effect is larger than a clean-up, so I give it as ANALYSIS-201, with a smaller fix that I tried.

### 6. The new browser test

- It tests the worst case of fast keys: no render between them. Real keys come in two tasks, and a busy page can leave out the render between them too. The key events are not trusted ones, but the app does not ask for that, and the handler gets the same data.
- It cannot pass by luck on a product with the fault. Both keys are in one task, so the result does not depend on time. In the list the old code stages the wrong file. In the diff it stages the right file while the page shows the old one, which the second check sees. If the write were sent another way, the attribute would be missing and the test would fail.
- Limits: "shown" means the path in the page, not painted, and the content of the new diff is not read yet at that moment. A series and a switch of the tab are not in it. The probe covered both.

### 7. The rule in `docs/architecture.md`

The two new points agree with the code. The first speaks only of a command that a key runs, which is right: a click does not draw first (ANALYSIS-202). The second names the command panel and the button of a question, and leaves out the prompt, which is also right as the code is now.

## Findings

### ANALYSIS-201: A key at the instant of Enter on a move of the command panel acts at the old place

- Severity: warning
- Related task / requirement: "Keys do not fight with typing"; QA-222
- Locations: `ui/src/app/layout/command-panel/command-panel.ts` 104-110; `ui/src/app/layout/overlays/actions.ts` 527-546, 747-759, 812-832, 876 and 958-961; `ui/src/app/layout/keyboard/navigation.ts` 183-222
- Observation: the panel closes at once now, but its moves still start in a timer or a frame.
  - Probe, the focus in the list on `a.txt`: Ctrl+P, "Go to the commit message", Enter, and at once the text "fix it all now". The first letter ends the move. The message stays empty, the whole text goes to the list, and its first space stages `a.txt`.
  - With 5 ms before the first letter the text is not sent to the list and nothing is staged.
  - The same with the command panel of Build 18, so it is not new.
- Proposed improvement and benefit: in `CommandPanel.run`, draw once between `dismissOverlay()` and `action.run()`, and let the moves of the command panel go "by key". That is about 11 changed lines and removes nothing yet; the clean-up of ANALYSIS-165 can follow later.
- Behavior-preservation risks: low.
  - In the trial the six moves that were tried had the focus at the right place at once, and the text above staged nothing.
  - 272 of 273 unit tests of the keyboard, the overlays, the command panel and the diff's keys passed. The one that failed is the new test of the command panel, which asks for the draw after the run. It must change with the fix.
  - No browser test ran on the trial.
- Evidence type: measured result (probe, also with the trial fix)
- Verification / measurement plan: one unit test: the move from the panel, then the focus is there with no timer
- Relationship: ANALYSIS-165, QA-222. It can wait for a later change

### ANALYSIS-202: When another tab arrives, a click or a letter before the next render goes to the new tab

- Severity: warning. A wrong write is possible, but not by a key, and only by an event in the few milliseconds between the backend's answer and the render
- Related task / requirement: "Nothing is staged unseen", by its sense; the requirement speaks of keys
- Locations: `ui/src/app/layout/details-panel/details-panel.ts` 247-255; `ui/src/app/layout/overlays/actions.ts` 443-465; `ui/src/app/layout/details-panel/commit-box.ts` 130-136 and 225-228
- Observation: the event carries what was drawn, and the store gives the tab of now.
  - Probe: the window shows tab `a`, tab `b` has arrived. A click on "Stage" of the row `a.txt` sends `a.txt` to the repository of `b`. Worktrees of one project have the same paths.
  - Probe: a letter typed in the message of `a` at that moment replaces the message that was begun in `b` with the text of `a`.
  - Both are as they were before the change (`9c79b06`).
- Proposed improvement and benefit: the list and the commit box give the tab that they were drawn for, and the request is dropped when another tab is active. The list has it already as `listId`. A draw before each click would not help: the click would then meet a row that the user never saw.
- Behavior-preservation risks: low
- Evidence type: measured result (probe). How often it happens was not measured; it needs a very unlucky click
- Verification / measurement plan: reading. A line under known limits is enough for now
- Relationship: the tab case of ANALYSIS-181, by other input

### ANALYSIS-203: A question that opens inside the draw does not stop the command of that key

- Severity: suggestion
- Related task / requirement: "Keys do not fight with typing", scenario "Behind a dialog"
- Locations: `ui/src/app/layout/keyboard/keys.ts` 105-107 and 129-130
- Observation: the handler looks for an open surface before the draw. The draw can open one: the question of a force push opens in an effect. Probe: the check for the push has just ended, then Space. The question opens and the file is staged behind it. With the leader of a series, the series waits behind the question, and the next key goes to it. Delete opens no second question. The written file is the one that was shown.
- Proposed improvement and benefit: after each of the two draws, return when a surface is open.
- Behavior-preservation risks: the key is lost then, which is right, as the user has not seen the question
- Evidence type: measured result (probe; with the line in `handle` nothing is staged). The line in `second` is by reading
- Verification / measurement plan: reading. It can wait

### ANALYSIS-204: Enter in a name prompt closes one render later, and a second Enter at once runs it twice

- Severity: suggestion
- Related task / requirement: QA-222, the same moment
- Locations: `ui/src/app/layout/overlays/overlays.ts` 279-282
- Observation: `confirmPrompt` does not draw. Probe: two Enter keys at once ran the action of the prompt twice. For a new branch the second one is refused by git. A letter at once is lost. Older than the change. A held Enter does not reach it, because its repeat comes long after the render.
- Proposed improvement and benefit: `this.app.tick()` at the end, as in the three methods beside it.
- Behavior-preservation risks: none found
- Evidence type: measured result (probe) for the second Enter; reading for the rest
- Verification / measurement plan: reading. It can wait

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-181 | `685eeca` | Probe: the list, the diff, the second key of a series, and the arrival of another tab, each with Space at once: the written file is the shown one. The new unit test passed. The browser test was read, not run | verified |
| ANALYSIS-182 | `685eeca` | Probe: Down, then the key for the changes at once, then Space stages the first file. In the tree, with the cursor on a folder, the key and Space stage the first file. The new unit test passed | verified |

QA-221 and QA-222 are right in the code, by reading and by the unit tests. The caret in a real browser is QA's.

## Assessment and limitations

- Must hold the merge: nothing. All four findings can be deferred. If one more build is made for another reason, 203 and 204 are one or two lines each.
- Simplification: Build 19 has no leftover. The draws in the single moves are still needed for typing and arrows. The two paths of ANALYSIS-165 stay the one thing to remove later.
- Not performed, as assigned: browser tests, the full suites, a build of the app.
- Not checked: a Mac, the real window, the cost of a draw with a large graph in a browser.
- The scratch copy is deleted, no process of another run was stopped, and no window opened. The only write in the repository is this report.
- The PM owns triage and the ledger.
