# Analysis report: keep-file-cursor-in-view / Analysis 1

**Result: the change is sound as it is.** No critical finding and no warning. Six suggestions; none needs a fix round. ANALYSIS-001 needs a decision of the PM or the user.

## Review target

- Reviewer / role: Analysis 1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, automatic permission mode / `claude-opus-5-6`
- Date: 2026-12-30, UTC
- Change root / assignment: `openspec/changes/keep-file-cursor-in-view` / Analysis 1
- Task and requirement references: tasks 1.1, 1.2, 1.3 ([tasks](../tasks.md)); "The cursor stays in view" ([spec](../specs/changed-files/spec.md)); decisions D1 to D4 ([design](../design.md))
- Scope: `ui/src/app/layout/file-list/file-list.ts`, `ui/e2e/file-cursor-in-view.spec.ts`
- Neighboring paths read: `file-list.html`, `file-list.scss`, `graph-view.ts`, `diff-view.ts`, `diff-view.html` and `diff-view.scss` (parts), `commit-box.*`, `details-panel.*`, `resize-handle.ts`, `ui/e2e/writing.ts`, `app.ts`, `sticky-group-headers.spec.ts`, `changed-files.spec.ts` (parts), `ui/playwright.config.ts`, `docs/development.md` (parts), and the installed source of `@angular/cdk` 21.2.14 (`fesm2022/scrolling.mjs`)
- Baseline commit: `09e6625`
- Implementation identity, before:

```
HEAD: 27d2340d946c6177da2925c981d4022e62b4433d
Baseline: 09e6625c244d8baa922453d132c6cc95367b6234
  ? ui/e2e/file-cursor-in-view.spec.ts
  M ui/src/app/layout/file-list/file-list.ts
Tracked diff SHA-256: 239c3995b2b0ae5589ba8a6583f1de34033ce4ed6d28554e80c187f228be13ed
Untracked: 38ab0e6de299153b482be80128294ea6a806410d659ea3c35b46df49344d0590  ui/e2e/file-cursor-in-view.spec.ts
Summary: head=27d2340 baseline=09e6625 files=2 diff=239c3995b2b0 untracked=1/d67ff5c40124
```

- Before/after identity: the same command after the analysis gave the same manifest and hashes: `head=27d2340 baseline=09e6625 files=2 diff=239c3995b2b0 untracked=1/d67ff5c40124`. No unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Duplication | Compared the new spec with `ui/e2e` and the observer with the graph's | One helper is repeated | ANALYSIS-003 |
| Simplification | Read the seven lines and the callers of `revealCursor` | One wrapper has no effect | ANALYSIS-002 |
| Architecture | Compared the code with D2, D3 and the graph | The model is followed. No new mechanism, state or dependency | Sound |
| Behavior of the library | Read `checkViewportSize`, the fixed-size strategy and the change detection of the viewport | See "Answers to the questions" | Source observation |
| Performance | Read each step of the callback | See "Answers to the questions" | Not measured; statements on time are hypotheses |
| Random failures of the spec | Read each wait; one run of the single spec | `../scripts/quiet.ps1 npx playwright test file-cursor-in-view.spec.ts --workers=2`, on Windows in Edge: 4 passed in 42.6 s with the start; the tests took 7.0, 3.6, 3.2 and 5.2 s, far below the limit of 60 s. One run does not prove that it never fails at random | ANALYSIS-004 |

## Answers to the questions

### Cost of the callback, and loops

What the source shows:

- `checkViewportSize` reads `clientHeight` and calls `onDataLengthChanged` of the strategy. That compares the total size, which does not change here, and computes the range of rows to draw.
- When the list gets shorter, the range has more buffer than before and stays the same, so nothing is drawn again. When it gets taller by more than the buffer (200 px is the least, 400 px the most), a new range is set.
- The library draws a new range later, by a signal that it sets in a microtask. The callback itself draws no row.
- The rest of the callback is a few reads of positions, at most one `scrollToOffset`, and two signals that change only with the scroll position and the width.
- The browser calls the observer at most once for each frame in which the size of the content box changed. The callback runs also for a change of the width alone.
- A window resize now measures twice: once here and once by the library. The second one finds the same height and changes nothing.
- **No loop.** The height of the list comes from the panel (`height: 100%`, `flex: 1 1 0`, `min-height: 0`). The callback changes the scroll position, the pinned header (absolute position) and the drawn rows (inside the scroller). None of them changes the size of the list. A scroll starts `measure`, not the observer.

What is only supposed (hypotheses, not measured):

- The cost for each frame is too small to see, also while the user drags the border of the panel.
- A horizontal scrollbar that comes and goes with the drawn rows could call the observer again. No path was found that repeats this.

### Does the code scroll more than D3 allows?

The code does exactly what D3 says: it scrolls after each new measure, and only while the keyboard is on the list. That is more than the requirement asks: the requirement speaks of a list that gets shorter. The code also scrolls when the list gets taller, and when only its width changes. And there is a path that moves a list which the user scrolled away on purpose: ANALYSIS-001.

"The keyboard is on the list" is `hasKeys`. It is false after a mouse click until the first key. So a user who works only with the mouse is not affected.

### Start of the list and the other callers

- Start: correct. The library measures and attaches its strategy in a microtask, which runs before the first callback of the observer. Were the callback first, the strategy returns at once without a viewport. The first callback repeats the same measure and changes nothing. `hasKeys` is still false, so it does not scroll.
- Page keys and `reveal`: consistent for all moves by keys. A key that comes between a layout change and the next frame still sees the old height, but the callback of that frame corrects it, because the keyboard is on the list.
- The three calls of `revealCursor` from `requestAnimationFrame` run before the observer of the same frame. With the keyboard elsewhere they can use the old height: ANALYSIS-006.

### The new spec

- Row height: the literal `26` in line 116 repeats `FILE_ROW_HEIGHT`. This is the house style: `sticky-group-headers`, `commit-graph`, `repository-refresh`, `file-icons` and `measure-graph` do the same. A wrong value would make the third test weaker, not random. No finding.
- Waits: all are `expect.poll` or web assertions. There is no `waitForTimeout`. This follows the rule of step 8d.
- Limits such as `tall - 150` and `short + 500` have a large margin by the styles: 18 lines make the box several hundred pixels taller, and in the tall window the list grows by much more than 500 px. This is an estimate from the styles.
- The fourth test walks after an expand only, not after a collapse. This is a gap in coverage alone, so it is not a finding by the profile.

## Findings

### ANALYSIS-001: A size change moves a list that the user scrolled away from the cursor

- Severity: suggestion (decision needed)
- Related task / requirement: 1.2; "The cursor stays in view"; D3
- Locations: `ui/src/app/layout/file-list/file-list.ts` 228-232
- Observation: the callback does not ask whether the row of the cursor was in view before the size changed. A path: the user presses an arrow on the list, then looks further down with the wheel. The focus stays on the list, so `hasKeys` stays true. Then the list changes its size without an act of the user, for example a draft arrives and the message box grows, or an error of a write shows below the list. The list jumps back to the cursor, and the user loses the place. The app itself says "You can keep working" while a draft runs. The same jump comes when the list only gets taller or wider, where the requirement asks for no scroll.
- Proposed improvement and benefit: bring the row back only when it was in view under the old height. The library still holds the old height at this point:

  ```ts
  const observer = new ResizeObserver(() => {
    // Only a row that was in view comes back: the user can have scrolled away from it.
    const top = this.cursor() * FILE_ROW_HEIGHT - viewport.measureScrollOffset();
    const inView = top >= 0 && top + FILE_ROW_HEIGHT <= viewport.getViewportSize();
    viewport.checkViewportSize();
    if (this.hasKeys && inView) this.revealCursor();
    measure();
  });
  ```

  With no cursor, `cursor()` is -1, `top` is negative, and nothing scrolls. If the PM keeps D3 as it is, record the path as a known limitation in one line.
- Behavior-preservation risks: the four scenarios stay true, because in each the row is in view before the change. The sentence "the row of the cursor SHALL come back into view" can be read to include a row that was out of view already. A fix should then make the sentence precise.
- Evidence type: source observation. The jump was not reproduced.
- Verification / measurement plan: the new spec must still pass. By hand: arrow down once, scroll with the wheel, let a draft arrive; the list stays.
- Relationship: none

### ANALYSIS-002: `untracked` in the callback has no effect

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `ui/src/app/layout/file-list/file-list.ts` 230
- Observation: a resize observer calls back outside every effect and computed value, so there is nothing to keep from tracking. The three other late calls, in `requestAnimationFrame` (lines 173, 199, 797), use no `untracked`. The wrapper makes a reader look for a reason.
- Proposed improvement and benefit: write `if (this.hasKeys) this.revealCursor();`. One rule for all late calls.
- Behavior-preservation risks: none. `untracked` stays imported, because the effects use it.
- Evidence type: source observation
- Verification / measurement plan: the new spec passes.
- Relationship: goes with ANALYSIS-001 if that is fixed

### ANALYSIS-003: The spec writes `openWorkingTree` again

- Severity: suggestion
- Related task / requirement: 1.1
- Locations: `ui/e2e/file-cursor-in-view.spec.ts` 4 and 26-30; `ui/e2e/writing.ts` 40-43
- Observation: the local function has the name and the two calls of the shared helper, and adds one wait. The spec imports the two parts from the same file. Twelve other specs import the shared helper.
- Proposed improvement and benefit: import `openWorkingTree` from `./writing`. Rename the local function, for example `openManyFiles`, and let it call `openWorkingTree(page, repo)` and then wait for the first entry. Keep the imports of `openRepo` and `selectWorkingTree`: the second and the fourth test use them.
- Behavior-preservation risks: none; the steps stay the same.
- Evidence type: source observation
- Verification / measurement plan: the new spec passes.
- Relationship: none

### ANALYSIS-004: The fourth test clicks a commit before the history has settled

- Severity: suggestion
- Related task / requirement: 1.1
- Locations: `ui/e2e/file-cursor-in-view.spec.ts` 127-128; `ui/e2e/writing.ts` 22-29
- Observation: the test opens the repository and clicks the commit row at once. `waitForWorkingTreeRow` exists because a click during the drawing of the first page is lost in WebKit on a Mac. The three other tests go through it. Here a lost click selects no commit, and the test fails at line 129 with a time-out. On GitHub each spec runs once, so one failure fails the job. Some older specs have the same gap (`overlays`, `side-panels`).
- Proposed improvement and benefit: add `await waitForWorkingTreeRow(page);` between lines 127 and 128, and import it. The repository of the test has uncommitted changes, so the row is there.
- Behavior-preservation risks: none
- Evidence type: source observation of the missing wait; the failure itself is a hypothesis and was not seen
- Verification / measurement plan: the new spec passes. No extra run on a Mac is needed.
- Relationship: none

### ANALYSIS-005: The diff view keeps the same old height (follow-up, outside this change)

- Severity: suggestion
- Related task / requirement: none; the proposal names the diff view as a non-goal
- Locations: `ui/src/app/layout/diff-view/diff-view.ts` 474-489 and 1228-1238
- Observation: `revealLine` uses `getViewportSize()` of the same library, as the file list did. The diff view has a resize observer on the same viewport, but it never calls `checkViewportSize`. Other methods of the class read the true `clientHeight` (lines 814, 890). The bars above the diff wrap (`.choice-bar`, `.controls`), so the diff can get shorter without a window resize. The line of the cursor can then end below the bottom edge. The design names the command panel and the sidebar as lists without this height, and does not name the diff view.
- Proposed improvement and benefit: do not widen this change. Note it in the completion note of step 10e. The likely fix is one line in the existing `measure` of lines 479-483: `this.viewport()?.checkViewportSize();`.
- Behavior-preservation risks: for the later change: a new measure can draw more rows of a large diff.
- Evidence type: source observation of the cause; the fault in use is a hypothesis
- Verification / measurement plan: in a narrow window choose lines by Shift and an arrow until the bar wraps, then move down to the bottom edge.
- Relationship: same cause as this change

### ANALYSIS-006: A switch to Tree by the mouse can still cut off the cursor's row

- Severity: suggestion
- Related task / requirement: next to 1.2; the requirement speaks of moves by keys, so it is not broken
- Locations: `ui/src/app/layout/file-list/file-list.ts` 194-200; `ui/src/app/layout/details-panel/details-panel.html` 170-175
- Observation: a switch from List to Tree adds the line "Expand all / Collapse all", which makes the list shorter. The switch brings the cursor's row into view from `requestAnimationFrame`, which runs before the resize observer of the same frame and so uses the old height. By key, the observer corrects it. By a click on the mode button the keyboard is not on the list, so the row can stay cut off by about the height of that line. The fault is older than this change.
- Proposed improvement and benefit: accept it as a known limitation, or, if the PM wants it fixed, call `viewport.checkViewportSize()` at the start of `revealCursor`. All late calls then use the true height.
- Behavior-preservation risks: small: one more read of the layout for each such call
- Evidence type: hypothesis from the source; not reproduced
- Verification / measurement plan: choose a file far down in List, click Tree, and look at the row.
- Relationship: same cause as this change

## Re-verification

Not applicable: no earlier finding.

## Assessment and limitations

- The fix is small and in the right place. It follows the graph, adds no state, and corrects the drawn rows, the page keys and `reveal` at once. Nothing of the change can be removed except the wrapper of ANALYSIS-002.
- The order in the callback is right: measure, then scroll, then read the scroll position for the pinned header.
- The four tests check four different scenarios and repeat no other spec.
- Measured: only the result and the times of the one spec run. All other statements are source observations or are marked as hypotheses.
- Not looked at: the old code in a running app (D1 is the developer's evidence), WebKit, a real Mac, the full suites (QA runs them), and screen scaling other than 1.
- Writes: only this report. The run of the spec wrote its normal ignored output.
