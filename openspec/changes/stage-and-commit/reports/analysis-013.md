# Analysis report: stage-and-commit / Analysis 13 (recheck of Build 13)

## Review target

- Reviewer / role: independent code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.352 (Agent SDK subagent), auto mode / `claude-opus-5-5`
- Date: 2026-12-18T15:06Z
- Change root / assignment: `openspec/changes/stage-and-commit` / Analysis 13
- Task and requirement references: task 3.4; ANALYSIS-191, 192, 193; QA-161, QA-162; [code-diff-view delta](../specs/code-diff-view/spec.md) (Compact rows and whole-file overview; Context and unchanged lines); ledger section "Build 13" in [findings](findings.md)
- Scope and relevant neighboring paths: `ui/src/app/layout/diff-view/diff-view.ts`, `diff-view.html`, `diff-view.scss`, `diff-rows.ts`, `diff-rows.spec.ts`, `ui/e2e/code-diff-view.spec.ts`, `docs/architecture.md`; neighbors `ui/src/app/state/with-diff.ts` (`openDiff`, `expandFold`), `ui/src/app/shared/focus-free.ts`, `ui/src/app/layout/overlays/context-menus.ts`, `ui/src/styles.scss`, `ui/src/styles/_controls.scss`, Angular 21.2.25 `AfterRenderImpl` in `ui/node_modules/@angular/core`
- Baseline commit: `549d9d6`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 549d9d6 -Paths docs,scripts,src,tests,ui` (PowerShell 7). Manifest: M `docs/architecture.md`, M `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs`, M `ui/e2e/code-diff-view.spec.ts`, M `ui/src/app/layout/diff-view/diff-rows.spec.ts`, M `diff-rows.ts`, M `diff-view.html`, M `diff-view.scss`, M `diff-view.ts`. Tracked diff SHA-256 `556f044a1718bc9b698cb088f62fcf1dde40445f6de3b5434b2d06f571b20b9d`; no untracked files. Summary: `head=549d9d6 baseline=549d9d6 files=8 diff=556f044a1718 untracked=0/e3b0c44298fc`, as expected.
- Before/after identity: after the analysis the same command printed `head=549d9d6 baseline=549d9d6 files=8 diff=556f044a1718 untracked=0/e3b0c44298fc`. Identical. The only intended write is this report, under `openspec/`, outside the scoped paths. One `git status --short` ran once without `GIT_OPTIONAL_LOCKS=0` (see limitations); every other git command set it.
- Prior reports / rechecked findings: [Analysis 12](analysis-012.md) (ANALYSIS-191 to 193), [QA 9](qa-009.md) (QA-161, QA-162)

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| One rule for the strip | Inspection of `diff-view.ts:225`, `diff-view.html:205`; delta line 6; `docs/architecture.md:49` | See Re-verification, ANALYSIS-191 | Verified in code and docs; its new browser check is vacuous (ANALYSIS-211) |
| Shared row and button rule | `git diff 549d9d6` of `diff-view.scss`; inspection of `:436-446`, `:654-692`, `styles.scss:52-55`, `_controls.scss:19-33` | See Re-verification, ANALYSIS-192 | Verified |
| Repeated test checks | `git diff 549d9d6` of `code-diff-view.spec.ts` and `diff-rows.spec.ts`; grep of fold and overview uses in `ui/e2e` | See Re-verification, ANALYSIS-193 | Verified for the three items named; one repeated check added (ANALYSIS-211) |
| Focus ring inside the buttons (QA-161) | Inspection of `diff-view.scss:654-676` against the global `:focus-visible` (2 px outline, 1 px offset) | `.hunk-row button:focus-visible, .fold-actions button:focus-visible { outline-offset: -2px }` overrides the global offset by specificity; a 2 px ring at -2 px sits inside the 18 px border box, so the row's `overflow: hidden` cannot clip it. Applies to the hunk row too, which had the same clipping. | Verified |
| Focus after the button goes (QA-162) | Inspection of `diff-view.ts:642-657`, `diff-view.html:153,170-177`, `diff-rows.ts:139`, `with-diff.ts:187-190`; Angular `AfterRenderImpl.register` in `_debug_node-chunk.mjs:4443-4460` | See Re-verification, QA-162 | Verified |
| `tabindex -1` outside line choice | Inspection of every focus consumer (`focus-free.ts`, `commit-box.ts:112`, `diff-view.ts:790,912`, `context-menus.ts:83-103`, document key handlers in `graph-view.ts` and `diff-view.ts`) | The viewport becomes focusable by mouse and script, not by Tab. A mouse click in the diff now focuses the viewport instead of the body. `focusIsFree` treats both the same for the diff's own returns. The commit box's return no longer takes the focus from a diff the user clicked during a slow commit, which matches that helper's intent. Global Escape and Ctrl+F do not read the focus target. The menu key on the viewport finds no `[data-menu-item]` and does nothing, as on the body. `:focus-visible` matches only after keyboard use, so a mouse click draws no ring. No test asserts the old missing attribute. | No regression found |
| Format / build / tests | Not run | Assignment: no builds in the worktree; QA runs them in a copy. The developer reported build, format, interface 670, Edge 331/61/0, WebKit `code-diff-view` 19/1/1 (unrelated CJK test) | Not performed |

## Findings

### ANALYSIS-211: the browser check for the whole-file part of the single strip rule tests nothing new

- Severity: suggestion
- Related task / requirement: task 3.4; ANALYSIS-191, ANALYSIS-193; delta "Compact rows and whole-file overview" ("When every row fits in the view, there SHALL be no strip")
- Locations: `ui/e2e/code-diff-view.spec.ts:796-799`; `ui/src/app/state/with-diff.ts:130`
- Observation: the marks test ends with the comment "Whole file follows the same rule: a file whose rows fit has no strip", opens `small.txt` and expects no strip. `openDiff` resets `wholeFile` to `false` for every file it opens (`with-diff.ts:130`), so `small.txt` is shown in context mode, not whole file. The three lines repeat the "Switch files" check eight lines above (`:788-790`, the same file and the same assertion). They would also pass against Build 12's rule `wholeFile === true || …`. So the only behavior that ANALYSIS-191 changed, no strip for a whole-file diff that fits, has no guarding test, and the comment says that it has one.
- Proposed improvement and benefit: check Whole file after opening `small.txt` (`await page.getByTestId("whole-file").check()`), then expect no strip once the view has rendered with whole file on. For example, first wait for a state that the same render sets, so that `toHaveCount(0)` cannot pass before the render. This turns three repeated lines into the one check the delta's new sentence needs, and it fails against Build 12's rule. If the PM does not want that check, drop the three lines and the comment instead.
- Behavior-preservation risks: none for the product. One more click in a test that already runs.
- Evidence type: source observation
- Verification / measurement plan: the changed test passes on Build 13. With `item.wholeFile ||` put back into `showOverview` it fails.
- Relationship: new in Build 13; it is a remaining repeated check under ANALYSIS-193 and the missing guard of ANALYSIS-191

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-191 | `head=549d9d6 baseline=549d9d6 files=8 diff=556f044a1718 untracked=0/e3b0c44298fc` | `diff-view.ts:225`: `showOverview = overviewMarkers().length > 0 && rows().length * rowHeight > viewportHeight()`, with no `wholeFile` and no `height === 0` clause. The template uses only `showOverview()`. Delta line 6 adds "When every row fits in the view, there SHALL be no strip". `docs/architecture.md:49` says "left out in every mode while the rows fit the viewport". Code, delta and architecture state one rule. "Fits" means that the rows' height is at most the viewport's height, which matches the strict `>`. The unchanged view has no change rows, so it has no marks and no strip, as `architecture.md:245` says. The new browser check for the whole-file case does not exercise it (ANALYSIS-211). | verified for the code and docs; test gap in ANALYSIS-211 |
| ANALYSIS-192 | same | One grouped block `.hunk-row, .fold-actions` (`diff-view.scss:654-676`) holds flex, centering, `gap: var(--space-2)`, padding `0 var(--space-2) 0 54px`, `border-box`, `overflow: hidden`, `font-size: var(--text-xs)`, and the button height 18 px, padding `0 6px`, font size and inner focus ring. Hunk row keeps `justify-content: space-between`, width, 20 px height, background and top border (`:678-692`). Fold keeps `height: 100%`, color, `white-space: nowrap` (`:442-446`), and `.fold-row` keeps its top border and background (`:436-440`). Each declaration that either row had in Analysis 12 is still there. The only addition for the hunk row is `font-size` on the row, which nothing inherits visibly: `.hunk-header` sets its own `font` and the buttons set their own size. Both rows' buttons still get `button-plain` from the file's `button` rule. | verified |
| ANALYSIS-193 | same | The marks test runs its assertions once per layout. The theme loop only takes the screenshots: it still clicks the two theme buttons when no screenshot folder is set, but it asserts nothing. The geometry and `pointer-events` check is gone from the new test and stays in the whole-file test (`:704`, `:723`). The side-by-side unit test is gone. Side-by-side directions are checked once, in the browser fit test, which loops over both layouts. About the removed step that clicked Show more below on the run at the end: what it covered is still proved elsewhere. The flags stay after a run at the end is partly opened (unit `keeps the direction after the run at the end of the file was partly shown`, `diff-rows.spec.ts:136-140`). A Show more that empties a run removes its row (`code-diff-view.spec.ts:386-387`, and the new keyboard step at `:862-863`). Show more follows the change in the right direction (`:353-375`). The Build 12 text of the step was not available to this review. The judgment rests on the ledger and Analysis 12's description. One repeated check was added (ANALYSIS-211). | verified for the three items named; see ANALYSIS-211 |
| QA-161 | same | See the analysis table. The browser step at `:849-861` focuses by keyboard (Shift+Tab, Tab) so that `:focus-visible` matches, then asserts offset ≤ -width and the button inside its row. | verified |
| QA-162 | same | `expandFold` (`diff-view.ts:642-657`) reads `document.activeElement === button` before the store changes. The template passes `$event.currentTarget`, which is the button even when the click lands on its text. The record is a local constant in one closure, with no field. `afterNextRender` with the component's injector is one-shot and is destroyed with the component. In Angular 21.2.25 its registration notifies the scheduler (`AfterRenderImpl.register`/`addSequence`), so it runs on the next render and never waits for an unrelated later one. It moves the focus only if the button is no longer connected, which covers Show all, a Show more that empties the run, and a row recycled by the virtual list. The fold id is the run's first line (`diff-rows.ts:139`), and `trackRow` keys on it, so a Show more that leaves lines hidden keeps the same element and the focus. `focus({ preventScroll: true })` does not move the view. `tabindex` is `0` in line choice and `-1` otherwise (`diff-view.html:153`), so the viewport can take the focus in both modes and Tab order is unchanged outside line choice. A mouse click that does not focus the button (WebKit, macOS) leaves `hadFocus` false, and nothing moves. In Edge a mouse click focuses the button, so the focus goes to the viewport without a ring, because `:focus-visible` follows the mouse. The browser step at `:862-868` fails with Build 12's code (the focus falls to the body). | verified |

## Assessment and limitations

Build 13 resolves ANALYSIS-191, 192 and 193 as recommended, and the code for QA-161 and QA-162 is correct:

- Code, delta and architecture state one rule for the strip.
- One shared shell and small-button rule loses nothing for either row.
- The repeated test checks named in Analysis 12 are gone.
- Focus rings sit inside the buttons.
- When the focused button leaves the page, the focus moves to the diff body, with no state left behind and no focus taken after a mouse click that did not focus the button.

There is one new suggestion, ANALYSIS-211. The check written for the whole-file part of the new rule opens a file with whole file off, so it repeats the switch-files check and does not guard the behavior that ANALYSIS-191 changed. A one-line fix makes it the check the delta's new sentence needs.

Limitations:

- No build, format or test suite was run, per the assignment. QA runs them in a copy. No browser was driven, so the focus and ring behavior is judged from source and from Angular's and the browsers' documented focus rules.
- The Build 12 text of the removed Show more below step was not available. The coverage judgment in ANALYSIS-193 rests on Analysis 12's description and the tests that remain.
- Not checked: macOS. The WebKit statement about mouse clicks not focusing buttons is the platform's documented behavior, not a trial.
- One `git status --short` ran in the worktree without `GIT_OPTIONAL_LOCKS=0`. It may have refreshed stat data in the worktree's index. The identity before and after is identical and no content changed. Every other git command set the variable.
- Unexpected writes: none besides the one noted above.
