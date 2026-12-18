# Analysis report: refine-look-and-feel / Analysis 12 (Build 11, task 5.5)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.352, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-18T13:42Z
- Change root / assignment: `openspec/changes/refine-look-and-feel` / Analysis 12, the recheck of ANALYSIS-156 to 158 after Build 11
- Task and requirement references: task 5.5; [mascot delta](../specs/mascot/spec.md) Mascot in questions; [app-shell delta](../specs/app-shell/spec.md) Choose for the other mode, Choose while following the system; [design](../design.md) decision 6 (Questions); [ledger](findings.md) "Build 11"
- Scope and relevant neighboring paths: `ui/src/app/state/with-mascot.ts`, `with-mascot.spec.ts`, `app.store.ts`, `with-color-themes.ts`, `with-overlay.ts`, `ui/src/app/layout/overlays/*`, `layout/command-panel/command-panel.{ts,html}`, `layout/tab-bar/tab-bar.ts`, `layout/mascot/*`, `ui/e2e/mascot.spec.ts`, `ui/e2e/overlays.spec.ts`, `docs/architecture.md`, `docs/mascot.md`, the mascot delta and `design.md`. Neighbors read: `layout/overlays/actions.ts` (theme actions), `with-preferences.ts` (default mode)
- Baseline commit: `789b031`
- Implementation identity: `./scripts/review-identity.ps1 -Baseline 789b031 -Paths docs,scripts,src,tests,ui` (PowerShell 7, `GIT_OPTIONAL_LOCKS=0`): HEAD `789b031455e8a679169f0ff957f2c71645e915bf`, 20 modified files, tracked diff SHA-256 `e0f89b537174fdfc54bdb41e3f46349bb45d730260138f8356d863935272df93`, no untracked files. Summary: `head=789b031 baseline=789b031 files=20 diff=e0f89b537174 untracked=0/e3b0c44298fc`, as assigned
- Before/after identity: the same command after the analysis printed the same summary line; no unexpected mutation
- Prior reports / rechecked findings: [Analysis 11](analysis-011.md); ANALYSIS-156, 157, 158 and the two moved doc comments

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Leftovers of the room rule (156) | Search of `ui/src`, `ui/e2e`, `docs`, the change's specs, design and tasks for `room`, `resize`, `hasRoom`, `479`, `319`, `innerWidth`, `innerHeight`, "without room", "too narrow"; `git diff 789b031` of the mascot store, overlay styles and both test files | No constant, `room` signal, `resize` listener or media query is left in `with-mascot.ts` or `overlays.scss`; the 440 by 600 browser test and the second half of the calm mode unit test are gone. The remaining hits belong to other features (workspace, graph, diff views, sidebar strip) | Clean |
| Requirement, design and docs (156) | Read the mascot delta, design decision 6, `docs/architecture.md` and `docs/mascot.md`; `openspec validate refine-look-and-feel --strict` | The requirement ends with "The app's smallest window leaves room for it in every question." Decision 6 names the 800 by 500 minimum, accepts a page zoom of about 160 % as a known limitation and cites ANALYSIS-156. Neither doc mentions a narrow-dialog rule. The validator reports the change valid | Consistent |
| Duplicate browser test (157) | Read `ui/e2e/overlays.spec.ts:188-277` against the two app-shell scenarios | One system-mode test is left (line 188): fresh preferences are `system` (`with-preferences.ts:15`), the system turns light, Nord is chosen from the dark page, and line 224 polls the saved mode to `dark`, which fails if `chooseColorTheme` does not switch. Lines 234 and 262 cover Escape and Choose for the other mode in explicit dark mode, so they are not duplicates | One test left, still meaningful |
| Preview ends with the panel (158) | Read `command-panel.ts`, `overlays.ts`, `overlays.html`, `tab-bar.ts`, `actions.ts:194`, `app.store.ts:279-284`, `with-color-themes.ts:105-112`; grep of all callers of `clearColorThemePreview` | The callers are now only the panel's `DestroyRef` hook, its own effect and `chooseColorTheme`. The panel exists only inside `@else if (overlay.kind === "commands")` (`overlays.html:18-19`), so every path that changes `overlay` away from the panel destroys it: Escape and the native `cancel` (`overlays.ts:77-81`), a click on the backdrop (`outside`), Ctrl+P (`tab-bar.ts:78`), and `run` (`command-panel.ts:76-80`), which covers a chosen theme, a mode action and the Close tab action that opens a question (`dismissOverlay` runs first, so `open` accepts the question and the `@if` switches branch) | All paths covered; details in Re-verification |
| Double clear (158) | Same reading | `run` calls `dismissOverlay`, then `chooseColorTheme`, which clears the preview and saves theme and mode synchronously; the panel is destroyed only at the next render. The hook then sets `themePreview` from `null` to `null`. If the panel's effect ran before the destroy, it would see the page equal to the shown kind (the mode was switched, or the theme was of the shown kind) and the chosen ID equal to `current()`, so it would clear as well. Neither touches `theme`, `lightTheme` or `darkTheme` | No clear can undo a choice |
| Tab removed under an overlay (158) | Read the `tab() === undefined` effect (`overlays.ts:40-42`) | It dismisses only a question whose tab is gone; for the command panel `tab()` is `null`, so a tab removed by another program leaves the panel and its preview open, which is right while the user is still choosing. A removed question's tab can carry no preview | Holds |
| Moved doc comments | Diff of `with-mascot.ts` and `app.store.ts` | "The place the mascot should be in" sits on `_mascotWanted` again (`with-mascot.ts:129`), and "A previewed theme shows the window in its own mode" sits on the `applyTheme` effect (`app.store.ts:307-308`); the release effect has its own comment | Corrected |
| Regression | Inspection of the full Build 10 and 11 diff of the scoped files | The question layout keeps its flex slot without the media query; the mascot target, `follow`, the hold after confirming and the preview of the other kind are unchanged from what Analysis 11 traced | No regression found |
| Suites | Not run | QA runs the suites in a copy at the same time, and the assignment forbids builds in the checkout | Not performed by this role |

## Findings

**No findings.** No new problem was found; reserved IDs ANALYSIS-176 to 185 are unused.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-156 | `head=789b031 baseline=789b031 files=20 diff=e0f89b537174 untracked=0/e3b0c44298fc` | Variant A was taken. No trace of the threshold, the `room` signal, the `resize` listener, the media query, the 440 by 600 browser test or the second half of the calm mode unit test in code, styles or tests. The mascot requirement and design decision 6 agree (the minimum window always has room; zoom is a known limitation), the docs describe no narrow-dialog rule, and `openspec validate --strict` passes. `_mascotWanted` is now a four-line block instead of the baseline's one-line ternary with the same result; that is shape only and not raised | verified |
| ANALYSIS-157 | same | The test at `ui/e2e/overlays.spec.ts:188` is the only browser test of the system case and still fails if the mode does not switch. It checks the scenario Choose while following the system with the kinds swapped (light system, dark theme); the unit test in `app.store.spec.ts` derives the other kind from the system and covers either direction. The comment about an unchecked opposite case went with the removed test | verified |
| ANALYSIS-158 | same | `CommandPanel` registers `inject(DestroyRef).onDestroy(() => this.store.clearColorThemePreview())` (`command-panel.ts:55`); `Overlays.cancel` and the tab bar's toggle no longer clear. Every way of closing traced above destroys the panel: Escape, the native cancel, a backdrop click, Ctrl+P, a chosen theme, a mode or other action, and a question opened through Close tab. A tab removed while the panel is open does not close it, so the preview correctly stays. `chooseColorTheme` keeps its own clear; the second clear at destroy is a no-op on `null` and changes no saved value | verified |
| Two misplaced doc comments (Analysis 11, not numbered) | same | Both comments are back above the code they describe | verified |

## Assessment and limitations

Build 11 applied all three suggestions the way Analysis 11 proposed: the room rule is gone from code, styles, tests, the requirement, the design and the docs; one browser test of the system case is left and still fails if the behavior breaks; and the preview ends once, when the command panel is destroyed, on every path that closes it, without a second clear undoing a choice. The two doc comments are back in place. I found no regression and no new problem.

Not raised (recheck, no new suggestions): `ui/e2e/overlays.spec.ts:218` and `:251` still assert `not.toContainText("No preview")`, a text that Build 10 removed from the template, so both assertions can no longer fail; Analysis 11 saw them and did not raise them either. The orchestrator may take the two lines along if the file is opened again.

No suites, builds or measurements were run: QA runs the suites in a copy, and the assignment forbids builds in the checkout. `openspec validate` and `git diff` only read. No git write command was run; the identity script and `git diff` ran with `GIT_OPTIONAL_LOCKS=0`. The only file written is this report. Triage and ledger status belong to the orchestrator.
