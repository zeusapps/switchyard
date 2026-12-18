# Analysis report: refine-look-and-feel / Analysis 11 (Build 10, task 5.5)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.352, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-18T12:42Z
- Change root / assignment: `openspec/changes/refine-look-and-feel` / Analysis 11, the code recheck of Build 10
- Task and requirement references: task 5.5 (TRIAL-002, TRIAL-003); [app-shell delta](../specs/app-shell/spec.md) Color themes (Choose for the other mode, Choose while following the system) and Choosing a color theme; [mascot delta](../specs/mascot/spec.md) Mascot in questions; [design](../design.md) decisions 6 (Questions) and 8 (Choosing); [ledger](findings.md) "User trial, 2026-12-18" and "Build 10: trial fixes"
- Scope and relevant neighboring paths: `ui/src/app/state/with-color-themes.ts`, `app.store.ts` (`chooseColorTheme`, `closeConfirmed`, the `data-theme` and release effects), `with-overlay.ts`, `with-mascot.ts`, `ui/src/app/layout/overlays/*`, `layout/mascot/*`, `layout/command-panel/*`, the changed unit and browser tests, `docs/architecture.md`, `docs/mascot.md`. Neighbors read: `with-repositories.ts` (`close`, `request`), `with-preferences.ts` (`change`, `flush`), `core/document-theme.ts`, `core/themes/theme-css.ts`, `layout/tab-bar/tab-bar.ts`, `src/ZeusApps.Git.Desktop/WindowPlacement.cs` (minimum size)
- Baseline commit: `789b031`
- Implementation identity: `./scripts/review-identity.ps1 -Baseline 789b031 -Paths docs scripts src tests ui` (PowerShell 7, `GIT_OPTIONAL_LOCKS=0`): HEAD `789b031455e8a679169f0ff957f2c71645e915bf`, 19 modified files (the four stale-stat files of TRIAL-001 are not in the content manifest, as expected), tracked diff SHA-256 `b02b301a9657b7c2ca35d9cb27380c40e60aeb324f139aa4275be162620689a9`, no untracked files. Summary: `head=789b031 baseline=789b031 files=19 diff=b02b301a9657 untracked=0/e3b0c44298fc`
- Before/after identity: the same command after the analysis printed the same summary line; no unexpected mutation
- Prior reports / rechecked findings: [Analysis 10](analysis-010.md); no earlier analysis finding is assigned for recheck

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| One-mascot rule, state machine with the question | Read `with-mascot.ts` `follow`, the target effect and `mascotPose`, `mascot.html` | The question is only a new value of the derived target; `follow` is unchanged. From `question` he never leaves in steam (the dialog is gone), he arrives at the target. At most one `@if (move.place === place())` holds, and home shows the lantern for any other place | Holds. Cases traced: a new target during a move (question opened while arriving home or leaving to main arrives at the question; Escape while leaving home arrives back home), a non-active tab closed (target stays home), the window inactive or still (instant) |
| Hold after confirming | Read `overlays.ts` `confirm`, `closeConfirmed`, `holdClosing` and `releaseClosing`, the release effect, `with-repositories.ts` `request` | `dismissOverlay` and `holdClosing` run in the same task before any effect, so the target never passes through home. `close` never throws (`request` catches), so the 1.5 s release always runs after the answer. The effect releases at once when the tab leaves the list; it and the mascot effect settle in one flush. `releaseClosing` ignores a stale timer of another tab | No stuck place and no flash through home found. During the hold the mascot is in no visible place (the dialog is gone, home shows the lantern), at most until the list arrives or 1.5 s after the answer of a failed close. A stale timer of the same tab ID could end a second hold early after a failed close and an immediate retry; that is a rare path and not raised |
| Reconnect and problems during a question | Read `_mascotWanted`, `mainReady`, `mascotPose` | In the question the pose is always `resting`, as the requirement says. If `_mascotWanted` became null the effect does not move him, and he follows once it is known again | Holds |
| Theme preview of the other kind | Read `with-color-themes.ts` `wanted`, `show`, `syncColorThemes`, `chooseColorTheme`, the `applyTheme` effect, the command panel effect, `with-preferences.ts` `change` | The preview's kind drives `data-theme` and the first loaded mode. Escape only clears the preview, so the mode was never changed and both come back. `chooseColorTheme` clears the preview, then `setTheme` and `setLightTheme`/`setDarkTheme` go into one pending save. In system mode, clearing returns `applyTheme("system")`, which removes the attribute, so no stale `data-theme`. The chosen theme is already loaded as the preview, so no other colors show in between | Holds. The first paint after a restart reads the saved mode as before; the save timing is unchanged |
| Focus and accessibility of the question | Read `mascot.html`, `overlays.html`, `overlays.ts` `cycleFocus` | In the question he is a `div` with `aria-hidden="true"`, no `menuTarget`, no button; `cycleFocus` collects only buttons and inputs; `autofocus` stays on the confirm button | Unchanged |
| Duplication and simplification | Inspection of the diff and its tests | ANALYSIS-156, 157, 158 | Raised as suggestions |
| Comments | Inspection | The doc comment "The place the mascot should be in" (`with-mascot.ts:131`) now sits on `_mascotQuestion`, and "A previewed theme shows the window in its own mode" (`app.store.ts:302`) now sits above the release effect instead of the `applyTheme` effect | Wording only, no behavior; not raised as a finding. The developer can move them back when the files are open |
| Architecture | Against `docs/development.md` and `docs/architecture.md` | The store derives the place; components stay presentational; docs describe the new place, the hold and the theme preview | No drift |
| Performance | Inspection | One `resize` listener whose signal write is a no-op without a change; the effect on `tabs()` runs only while `closing` is set | Nothing to measure |
| Suites | Not run | QA runs the suites at the same time, and the assignment forbids builds in the checkout | Not performed by this role |

## Findings

### ANALYSIS-156: The rule "a dialog without room leaves him out" is two copies of a threshold that the app's minimum window does not reach

- Severity: suggestion
- Related task / requirement: task 5.5, Mascot in questions (last sentence), design decision 6 Questions
- Locations at `789b031` plus Build 10: `ui/src/app/state/with-mascot.ts:25-27`, `190-193`, `201`, `239` (constants, `hasRoom`, the `room` signal, the `resize` listener and its removal, the `&& room()` in the target); `ui/src/app/layout/overlays/overlays.scss:25-26` (the comment and the media query with 479 and 319); `ui/e2e/mascot.spec.ts:604` (the test at 440 by 600); `ui/src/app/state/with-mascot.spec.ts:270-283` (the second half of the calm mode test)
- Observation: the window's minimum is 800 by 500 (`src/ZeusApps.Git.Desktop/WindowPlacement.cs:84`), and the ledger's Build 10 entry says the 480 by 320 threshold is never reached. The only way to reach it in the app is page zoom of about 160 % or more in a minimum-size window (a hypothesis: the app does not turn off the web view's zoom, and no code mentions zoom). The same threshold is written twice, once in TypeScript (`>= 480`, `>= 320`) and once in SCSS (`max-width: 479px`, `max-height: 319px`). Both copies must agree: if only the SCSS changed, the store would put him in a slot that is hidden, and since home shows only the lantern he would be nowhere; if only the TypeScript changed, the dialog would keep an empty 96 px slot.
- Proposed improvement and benefit: decision for the PM. Variant A, preferred under "Scope of robustness": state in design decision 6 that the app's minimum window always has room, record zoom as a one-line known limitation, and remove both copies, the `resize` listener, the browser test and the half of the unit test, about 12 lines of code and one browser test. The requirement's last sentence becomes satisfied by the minimum size, or is dropped from the delta. Variant B, if the PM keeps the rule: keep one copy. Expose the store's `room` as a signal (for example `mascotInQuestion`) and render the `<sy-mascot class="company">` slot only while it is true, which removes the media query and keeps one threshold.
- Behavior-preservation risks: Variant A changes what a narrow browser viewport or a heavily zoomed window shows: the question gets the mascot and its 96 px slot, and the dialog is `min(388px, 90vw)` wide, so the text gets narrower. Variant B keeps the behavior.
- Evidence type: source observation; the zoom path is a hypothesis, not tried
- Verification / measurement plan: Variant A: the remaining mascot tests in `with-mascot.spec.ts` and `e2e/mascot.spec.ts`. Variant B: the existing unit test and browser test stay and pass unchanged.
- Relationship: new

### ANALYSIS-157: Two browser tests check that choosing a theme of the other kind ends the system mode

- Severity: suggestion
- Related task / requirement: task 5.5, Color themes scenario Choose while following the system
- Locations: `ui/e2e/overlays.spec.ts:188` (the changed test: system mode with a dark system, the system turns light, Nord is chosen from the dark list, the saved mode becomes `dark`) and `ui/e2e/overlays.spec.ts:279` (the new test: system mode with a dark system, Solarized Light is chosen, the saved mode becomes `light`); the unit test `ui/src/app/state/app.store.spec.ts` "switches from the system mode only for a theme of the other kind" covers the same rule in the store
- Observation: the two browser tests check the same rule with the kinds swapped. The task asks for a unit test and a browser test of each changed scenario; it does not ask for two browser tests. The new test also ends with a comment about the opposite case that it does not check.
- Proposed improvement and benefit: keep one browser test of the system case. The changed test at line 188 already covers it, so the new test at line 279 (12 lines, one app start) can go. Or keep the new test, which follows the scenario's wording, and end the changed test after the preview part.
- Behavior-preservation risks: none for the product; a test run is a little shorter.
- Evidence type: source observation
- Verification / measurement plan: the remaining test passes in Edge.
- Relationship: new

### ANALYSIS-158: Ending the preview when the panel closes is up to each way of closing it

- Severity: suggestion
- Related task / requirement: task 5.5, Choosing a color theme (Escape restores the theme and the mode)
- Locations: `ui/src/app/layout/overlays/overlays.ts:80` (`cancel`, also used for the question), `ui/src/app/layout/tab-bar/tab-bar.ts:79` (the Ctrl+P toggle), `ui/src/app/state/app.store.ts:280` (`chooseColorTheme`), `ui/src/app/layout/command-panel/command-panel.ts:54-59` (the panel's own effect)
- Observation: every path that closes the command panel must call `clearColorThemePreview` itself. All current paths do, so there is no defect today. Build 10 raises the cost of a missed path: a preview left behind would now keep the window in the other mode, while the mode switch shows the saved mode, until the next preview or a restart.
- Proposed improvement and benefit: the panel is created only while the overlay is the command panel (`overlays.html:18-19`), so `inject(DestroyRef).onDestroy(() => this.store.clearColorThemePreview())` in `CommandPanel` ends every preview with the panel. The calls in `Overlays.cancel` and in the tab bar's toggle can go (2 lines). `chooseColorTheme` keeps its own call, because it saves while the panel is still open.
- Behavior-preservation risks: the order changes for Escape and Ctrl+P: the preview ends when the panel is destroyed, after the overlay is cleared, instead of before. Both happen in the same task before rendering, so no frame shows a difference. `cancel` of the question no longer clears a preview that cannot exist.
- Evidence type: source observation
- Verification / measurement plan: the existing browser test at `ui/e2e/overlays.spec.ts` "marking a light theme in dark mode ... Escape brings the dark theme and mode back" and the Ctrl+P toggle test still pass.
- Relationship: new

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| TRIAL-002 (code side) | `head=789b031 baseline=789b031 files=19 diff=b02b301a9657 untracked=0/e3b0c44298fc` | Traced preview, choice, Escape and system mode through `with-color-themes.ts`, `app.store.ts:279-284`, `app.store.ts:308`, `command-panel.ts:57`, `with-preferences.ts` `change` | Matches the app-shell delta and decision 8; no defect found. Suites not run by this role |
| TRIAL-003 (code side) | same | Traced the place, the hold and the pose through `with-mascot.ts`, `with-overlay.ts`, `app.store.ts:272-276` and `301-306`, `overlays.ts:83-88`, `mascot.html` | Matches the mascot delta and decision 6; no defect found. The room rule is ANALYSIS-156 |

## Assessment and limitations

Build 10 adds the question as a third value of the derived target, so the existing state machine carries it, and the theme preview of the other kind is a change of which kind drives `data-theme` and the first loaded mode. Both are small and fit the existing structure. I found no correctness defect in the one-mascot rule, the hold after confirming, the preview of the other kind, Escape, system mode or the focus of the question. The three findings are suggestions: one rule written twice for a path that the minimum window does not reach (156, which needs a PM decision on the requirement's last sentence), one duplicate browser test (157), and three close paths that each end the preview where one would do (158).

No suites, builds or measurements were run: QA runs the suites, and the assignment forbids builds in the checkout. The zoom path in ANALYSIS-156 is not tried. No git write command was run; `git diff` and the identity script ran with `GIT_OPTIONAL_LOCKS=0`. The only file written is this report. Triage and ledger status belong to the orchestrator.
