# Analysis report: stage-and-commit / Analysis 16 (completion review after the rebase onto `main`, and Build 17)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353 / subagent, auto mode / `claude-opus-5-5`
- Date: 2026-12-19 00:14 UTC
- Change root / assignment: `openspec/changes/stage-and-commit` in the worktree of `change/stage-and-commit` / Analysis 16
- Task and requirement references: step 6 completion; Build 17 (raccoon in step 6's confirmations); main spec `openspec/specs/mascot/spec.md` "Mascot in questions"; [findings](findings.md) sections "Onto `main`" and "Build 17"
- Scope and relevant neighboring paths: `docs`, `scripts`, `src`, `tests`, `ui`; the step 6 delta before (`11cc17d..b0e7313`) and after (`86e57e7..2da6869`) the rebase; the base delta `11cc17d..86e57e7`; `ui/src/app/layout/overlays`, `ui/src/app/layout/mascot`, `ui/src/app/state/with-mascot.ts`, `with-overlay.ts`, `with-color-themes.ts`, `app.store.ts`, `ui/src/app/layout/diff-view/diff-view.ts`, `ui/e2e/code-diff-view.spec.ts`, `ui/e2e/app.ts`, `ui/playwright.config.ts`
- Baseline commit: `86e57e7`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 86e57e7 -Paths docs,scripts,src,tests,ui` gave HEAD `2da6869327c35b9775b614303dd11b5d8ba0759f`, 70 manifest entries (the 69 tracked changes of step 6 and Build 17, and the untracked `ui/e2e/stage-and-commit-theme-screenshots.spec.ts`), tracked diff SHA-256 `ad8d9f9663e60b35c85e90214c729098b41d8dc098d00a1aa1040bfc3b1daf53`, untracked `1a50dbdd433d3ce6d97a78d622715d720231c52bac027d7b46bde8dd6d7a59ed`. Summary: `head=2da6869 baseline=86e57e7 files=70 diff=ad8d9f9663e6 untracked=1/de36f39ccbca`.
- Before/after identity: after the analysis the same command gave the same summary line. No unexpected change in the scoped paths. Outside them, an untracked `reports/trial-script.md` appeared during the review. This analyzer did not write it.
- Prior reports / rechecked findings: [Analysis 15](analysis-015.md), [Analysis 3](analysis-003.md) (ANALYSIS-036 item 3). No rechecks assigned.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Rebase fidelity | `git range-diff 11cc17d..b0e7313 86e57e7..2da6869` | Commits 1 and 3 to 8 are `=`. Commit 2 differs only in the context of two hunks (`overlays.ts` next to `closeConfirmed`, `app.store.ts` next to `CLOSING_GRACE_MS`). | The rebased step 6 is the reviewed step 6. |
| Rebase fidelity | `git diff b0e7313 2da6869 -- ui src tests` compared line by line with `git diff 11cc17d 86e57e7 -- ui src tests`, `index` lines removed | The only differences are hunk line numbers and one context line in each of the two files above. | The code the rebase added under step 6 is exactly the base delta: 18 interface files, no C#, no test helper, no Playwright configuration and no package change. |
| Areas the base delta does not touch | `git diff 11cc17d 86e57e7` and `b0e7313 2da6869` limited to `layout/diff-view`, `layout/file-list`, `shared`, `e2e/code-diff-view.spec.ts`, `e2e/app.ts`, `playwright.config.ts`, `package*.json`, `styles.scss`, `index.html` | 0 lines in each. | The diff view, the file list (All files), the focus helper and the flaky tests are byte-identical before and after the rebase. |
| Base delta, by meeting point | Reading the base delta (see the list after this table) against step 6's code | Mascot in the question, `closing` hold and `closeConfirmed`, theme preview of the other mode, command panel ending the preview on destroy, lantern rule at home | Only the overlays and the mascot meet step 6. Build 17 covers that meeting point. |
| Overlays and question dialog | `overlays.html`, `overlays.ts`, `overlays.scss` at the target | Step 6's confirmation reuses `section.question`, so step 5's `dialog:has(.question) { overflow: visible; }` now applies to it as well. Its item list keeps its own scroll (`max-height: 200px; overflow: auto`). `afterRenderEffect` focuses `[autofocus]` only when `overlay` changes, so the raccoon's late arrival does not take the focus back to Cancel. The question's raccoon is a `div`, not a button, so `cycleFocus` is unchanged. | Correct. The size margin is under "Assessment". |
| Actions registry and command panel | `actions.ts`, `command-panel.ts:76-79`, `overlays.ts:107-111` | The command panel and the context menu both dismiss the overlay before the action runs, so `askConfirmation` (one overlay at a time) is never dropped. The base delta does not touch `actions.ts`. | No interaction. |
| Store composition and its limit | `app.store.ts:23-41` | 15 features: the base adds `closing` inside `withOverlay` and `closeConfirmed` inside `withMethods`, and no feature. `withMascot` needs `overlay` and `closing`, and `searchAndOverlay` comes before it. | At the limit, and unchanged in count. |
| Themes | Theme variables that step 6's styles add, checked against `core/themes/theme-mapping.ts` | `--danger`, `--danger-bg`, `--danger-border`, `--surface-muted`, `--surface-subtle`, `--hover`, `--accent-bg` and the others are all mapped. Step 6 reads no `shownKind`, `visibleKind` or `themePreview`. | The preview of the other mode cannot change step 6's behavior. |
| Focus rules | `shared/focus-free.ts`, `overlays.ts:53-66`, `diff-view.ts:640-694`, `:910-950` | The focus returned after a confirmed discard goes to the element that had it before, then step 6's write return takes over when the focus is free. The base delta does not touch these paths. | No interaction. |
| Mascot (Build 17) | `with-mascot.ts:128`, `:204-242`, `:265-271`, `mascot.html`, `overlays.html:18-40`, all `<sy-mascot>` uses | Each `sy-mascot` draws the figure only when `move.place` equals its own place, and the two question instances sit in exclusive branches of one dialog. The home instance then shows only the lantern (`place() === "home" && move.place !== null`). | One raccoon, as the main spec requires ("While the app asks a question in a dialog, such as whether to close a tab"). |
| Duplication / simplification | Build 17's markup and tests, compared with `overlays.spec.ts`, `mascot.spec.ts` and `stage-and-commit-files.spec.ts` | Markup: the `.body/.text/.company` block is now repeated for both questions (ANALYSIS-036 item 3 is the canonical finding). Tests: ANALYSIS-252. | See findings. |
| Docs | `docs/architecture.md:72`, `:96`, `docs/mascot.md:31`, `openspec/specs/mascot/spec.md:76` | The spec covers every question dialog, but the three doc places say the question is only the tab-close dialog. | ANALYSIS-251 |
| WebKit failure, code side | Compared what the two tests run with the base delta. Read `expandFold` (`diff-view.ts:640-694`), `trackRow`, the viewport's `itemSize` and buffers, the Markdown-only anchor after a layout switch (`setLayout`, `diff-view.ts:485-497`), `ui/e2e/app.ts:80-131` and `playwright.config.ts` (`workers: 1`) | No product code that these tests run changed in the rebase. | Hypotheses are under "Assessment". None of them is measured. |
| Interface unit tests | `npm test` in `ui/` (Windows) | 38 files, 677 passed | Passed |
| Browser suites | Not run | The assignment reserves them for QA 14. | Not performed |
| .NET build and tests, format | Not run | Neither the base delta nor Build 17 changes C# or formatting rules, and the developer reported them for Build 17. | Not performed, by proportion |

Base delta `11cc17d..86e57e7` in the interface, as read for question 1:

- `with-mascot.ts`: the `question` place, `_mascotQuestion` (the question overlay or the `closing` hold), and pose `resting` in the question.
- `mascot.html`, `.scss`, `.ts`: a non-focusable figure in the question, and the lantern at home whenever the figure is elsewhere.
- `overlays.html`, `.scss`, `.ts`: the raccoon in the close question, `overflow: visible` for question dialogs, and `closeConfirmed`.
- `with-overlay.ts`: `closing`, `holdClosing` and `releaseClosing`.
- `app.store.ts`: `closeConfirmed`, the release effect, `applyTheme` of the preview's kind, and choosing a theme of the other kind switches the mode.
- `with-color-themes.ts`: `visibleKind` and a preview of either kind.
- `command-panel.*`: ends the preview on destroy, and the "No preview" line is removed.
- `tab-bar.ts`: one call fewer.

## Findings

### ANALYSIS-251: The docs still say the question place is only the dialog about closing a tab

- Severity: suggestion
- Related task / requirement: Build 17; main spec `openspec/specs/mascot/spec.md:75-76`
- Locations: `docs/architecture.md:72` (Overlay), `docs/architecture.md:96` (Mascot and outside changes), `docs/mascot.md:31`, at `2da6869` with Build 17's working tree
- Observation: the Overlay paragraph lists three overlays (the question `askClose`, the command panel, a context menu) and says "the confirm button has the focus on opening". It does not mention step 6's `askConfirmation` (`kind: "confirm"`), whose Cancel button has the focus. Line 96 and `docs/mascot.md:31` define the third place as "an open question (the dialog about closing a tab)". After Build 17, `_mascotQuestion` (`with-mascot.ts:128`) also counts confirmations. The spec already says "a question in a dialog, such as whether to close a tab", and `docs/architecture.md:296` describes the discard question correctly. So the two docs disagree with the spec and the code on which dialog has which focus, and on where the raccoon goes.
- Proposed improvement and benefit: three short edits. At line 72, add the confirmation (`askConfirmation`: title, lines, items, Cancel focused). At line 96 and in `docs/mascot.md:31`, write "an open question (closing a tab, or a confirmation such as a discard)". The rules then agree again.
- Behavior-preservation risks: none, docs only.
- Evidence type: source observation
- Verification / measurement plan: read the three places against `with-overlay.ts:27-31` and `with-mascot.ts:128`.
- Relationship: new. Line 72 already missed the confirmation before the rebase. Build 17 makes lines 96 and `mascot.md:31` stale.

### ANALYSIS-252: Build 17's browser test repeats focus and Escape checks covered elsewhere, and its last assertion cannot fail

- Severity: suggestion
- Related task / requirement: Build 17; project facts "One test per behavior"
- Locations: `ui/e2e/stage-and-commit-files.spec.ts:182-206` (working tree)
- Observation: the new test's own behavior is that the raccoon stands in the confirmation (`data-place="question"`) and is the only one (lines 190-194). The rest repeats behaviors that other tests already check on the same `<dialog>` and the same `cycleFocus`:
  - Cancel has the focus: the same file at :174 checks that Discard does not.
  - Tab and Shift+Tab stay inside: `overlays.spec.ts:139-142`, and with the raccoon in the dialog `mascot.spec.ts:539-542` ("He is no control ... Tab cycles only through them").
  - Escape closes the confirmation: the same file at :175-177.

  The last line, `expect(dialog.getByTestId("mascot")).toHaveCount(0)`, cannot fail. `dialog` is `page.getByRole("dialog")`, and once the dialog is hidden, role locators no longer match it, whatever the raccoon does.
- Proposed improvement and benefit: keep lines 182-194 (setup, the raccoon in the confirmation, a single raccoon), remove the focus and Tab checks at lines 195-201 (7 lines), and replace line 205 with a check that can fail, such as `expect(page.locator("app-sidebar").getByTestId("mascot")).toBeVisible()` after the Escape at lines 203-204, or drop lines 203-205 if his return is left to `mascot.spec.ts`. The test gets shorter, and no check stays that cannot fail.
- Behavior-preservation risks: none. The removed checks are covered at the locations named above.
- Evidence type: source observation
- Verification / measurement plan: run the trimmed test once in Edge, and check that it fails if `<sy-mascot class="company" place="question" />` is removed from the confirmation branch.
- Relationship: new

No other findings. The rebase brought in no semantic defect at the meeting points listed in the assignment.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| none assigned | | | |

## Assessment and limitations

**Question 1: where a clean merge can still be wrong.** The rebased step 6 is byte-for-byte the reviewed step 6, apart from hunk line numbers and two context lines. The code under it changed only in the base delta listed above. I checked each meeting point the assignment names against that delta:

- Diff view, file list, actions registry, focus rules: the base touches none of them. They are identical before and after.
- Store composition: still 15 features. The base added state and methods inside existing features. `withMascot` gets `overlay` and `closing` from `searchAndOverlay`, which is earlier in the composition.
- Themes: every variable step 6 uses is mapped from VS Code themes. Step 6 never reads the preview or mode signals, so a preview of the other mode only recolors it.
- Command panel: both the panel and the context menu dismiss before they run an action, so a discard started from either opens its confirmation. The new destroy hook only ends a theme preview.
- Overlays, question dialog and mascot: this is where the two steps really meet. Before Build 17, the rebased confirmation already shared the class `question`, and with it the base's `overflow: visible`, but it had no raccoon, which goes against the main spec. Build 17 fixes that (question 2). One dependency remains unmeasured. The spec says "the app's smallest window leaves room for it in every question", and the confirmation now has a text column of about 248 px next to the 96 px raccoon, and no scroll of its own outside the item list. My estimate for the tallest discard question (a title, the untracked line, the warning and 8 long paths at the 200 px cap) is about 430 px. In the 800×500 minimum window the dialog's limit is about 468 px, so it should fit, but the margin is small. **Recommended check for QA 14:** one picture of that question at 800×500, in both modes. This is an estimate, not a measurement.

**Question 2: is Build 17 the right change?** Yes.

- Treating a confirmation as a question matches the main spec. `_mascotQuestion` is the one place that decides where he goes, and listing the two dialog kinds there is clearer than an exclusion rule that a future overlay could enter by accident.
- Only one raccoon can exist: each `sy-mascot` draws him only at its own place, and the two question instances are in exclusive branches. While he is in a question, the rail at home shows only the lantern (`mascot.html`, `place() === "home" && move.place !== null`).
- He arrives without taking the focus: the dialog's focus effect does not rerun when he arrives, and he is a `div`.
- The step 6 confirmations are taller than the 81 px figure, so his arrival does not move the buttons.
- No `closing` hold is needed for a confirmation, because no tab disappears.
- The cost is a second copy of the `.body/.text/.company` markup. ANALYSIS-036 item 3 (one dialog for both questions) stays the canonical proposal. Since the base, merging is a little larger: the confirmation would also have to carry the tab for the `closing` hold and close itself when the tab disappears. The decision recorded as choice 18 stands.
- Leftovers: the untracked `ui/e2e/stage-and-commit-theme-screenshots.spec.ts` is a second picture spec for step 6, next to `stage-and-commit-screenshots.spec.ts`. It writes nothing without `SWITCHYARD_SCREENSHOT_DIR`. Either commit it or fold it into the existing picture spec, for the PM to decide.

**Question 3: the code side of the WebKit failure.** No product cause from steps 5 or 5a is plausible from the code:

- The tests and every product path they run are byte-identical before and after the rebase: `diff-view.ts`, `diff-rows.ts`, the virtual list settings, `focus-free.ts`, `code-diff-view.spec.ts`, `e2e/app.ts`, `playwright.config.ts` and the packages.
- The base delta runs only in a question dialog, during a close hold, during a theme preview, or when the command panel is destroyed. None of these happens in these tests.
- The tests use no `.md` file, so the layout-switch anchor (`setLayout`, Markdown only) does not run.
- The mascot at home in these tests behaves as it did at `11cc17d`: the same poses and timers, and its markup is unchanged outside the question branch.
- `workers: 1` rules out parallel tests within a run.

The before and after rates are not measured the same way:

- Before the rebase, "64 of 64" came from QA 13 running the test alternately with its neighbour. Whole-file WebKit runs before the rebase were one per build (Builds 14 to 16, QA 12 and QA 13), and all passed.
- The same test family failed before the rebase too: QA-192 (one failure in a full run), and QA-201 (`all.focus()` timed out 2 of 75 times).
- After the rebase there were 4 runs of the whole file, each with one failure.

These hypotheses are for QA 14. All of them are unmeasured.

- **H1 (environment or load; the control).** The rate went up because of load or throttling outside the product. Other agents' suites in other worktrees run during the night's work, and WebKit for Windows can delay animation frames when its window is busy or not in front. **Test:** run the whole `code-diff-view.spec.ts` file alternately on `backup/stage-and-commit-pre-rebase` (`b0e7313`) and on `2da6869`, with the same command on an otherwise idle machine, at least 10 runs each. Similar rates clear the rebase. A clear difference with identical tests would point to the bundle, and then H4 applies.
- **H2 (the test resolves a fold of the range before the scroll; explains "Enter did not remove the fold").** After `element.scrollTop = …`, the virtual list renders the new range one animation frame after the scroll event. None of the test's waits proves that frame has passed:
  - The `scrollTop` poll is true at once.
  - `toBeVisible()` also passes for a row clipped out of the viewport.

  So `diff-fold.nth(2)` or `.last()` can resolve to a fold of the old range. In the last-run test, `all` is a chained locator that is resolved again at `focus()` and again at `getAttribute`. If the range update lands between those calls, the button that was focused is detached, Enter goes to the body, and `gone` names a fold that was never pressed. That is exactly the "fold not removed" kind. **Test:** log `document.activeElement?.dataset.testid` and its `isConnected` just before Enter, and on failure, whether the `fold-all-` element still exists. Then add a two-frame wait after the scroll assignment, as `code-diff-view.spec.ts:804` already does, before the fold is resolved, and compare failure rates. If H2 holds, the fix belongs in the test; the product is not affected, because a user cannot act within one frame.
- **H3 (a late range update or scroll after the landing; explains "position never settled").** In the side-by-side row branch, any scroll event after the landing runs `release` (`diff-view.ts:681-686`), which moves the focus to the diff body on purpose (QA-202). After that, `inRow` stays false and the two-read poll can never agree. In the button branch there is no fallback: if the list applies the 38 opened rows one update after the `afterNextRender` that placed the focus, the focused button can leave the range and the focus drops to the body. **Test:** after Enter, record every `scroll` event on the viewport with `scrollTop`, and `document.activeElement` every frame for 1 s, in the failing variant. A scroll event, or a detached focused element, shortly after the landing confirms H3. If it happens without a user scroll in a real window, it would be a product issue for the PM: the focus lands where Tab no longer continues.
- **H4 (bundle-level timing; least likely).** The base delta adds work to every render of the mascot effect (`_mascotQuestion`) and the release effect (`closing` against `tabs`). Both are a few signal reads, not a layout or a timer, so a measurable effect on frame timing is not expected. Test it only if H1 shows a difference between the two builds that H2 and H3 do not explain.

**Not performed:** browser suites (QA 14's), .NET build and tests, format check, a real-window or macOS check. Interface unit tests ran on Windows only. This analyzer made no product edits and ran no git write commands.

**Decisions needed:**

- Take ANALYSIS-251 and 252 (both small) or record them.
- Commit or fold the untracked theme picture spec.
- Whether QA 14 takes the minimum-window picture of the tallest discard question.
