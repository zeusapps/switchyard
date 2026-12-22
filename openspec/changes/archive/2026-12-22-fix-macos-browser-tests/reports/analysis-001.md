# Analysis report: fix-macos-browser-tests / final review 1

## Review target

- Reviewer / role: Analysis 1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.354 (from the ledger) / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-21T23:23Z (clock read in the session)
- Change root / assignment: `openspec/changes/fix-macos-browser-tests` / Analysis 1, final review of step 8b
- Task and requirement references: tasks 1.1, 1.2, 3.1-3.3, 4.1, 5.1; design decisions 1-8; [context-menus delta](../specs/context-menus/spec.md), [release-publishing delta](../specs/release-publishing/spec.md)
- Scope and relevant neighboring paths: `.github/workflows/mac-probe.yml`, `.github/workflows/validate.yml`, `tests/ZeusApps.Git.Tests/SyncEndpointTests.cs`, `ui/e2e/` (`app.ts`, `all-files`, `branch-trial-fixes`, `code-diff-view`, `commit-message-drafts`, `stage-and-commit-commit` specs, `mac-probe.txt`), `ui/src/app/layout/diff-view/diff-view.ts`, `ui/src/app/layout/tab-bar/tab-bar.scss`, `docs/development.md`, `docs/releases.md`, `.agents/profile.md`. Neighbors read: `src/ZeusApps.Git.Server/Repositories/SyncManager.cs`, `src/ZeusApps.Git.Server/LocalServer.cs`, `tests/ZeusApps.Git.Tests/TestServer.cs`, `ui/src/app/layout/overlays/context-menus.ts`, `ui/playwright.config.ts`, the base specs of `release-publishing` and `context-menus`, `docs/roadmaps/macos-checklist.md`.
- Baseline commit: `e803b47`
- Implementation identity (before): `head=222f5d3 baseline=e803b47 files=14 diff=a2ca81bcf1d8 untracked=0/e3b0c44298fc` (tracked diff SHA-256 `a2ca81bcf1d8d06f47bf965dc9db3b3ccba642b0a58254b521b1da260b852c6e`)
- Before/after identity: after the analysis, see "Assessment and limitations".
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture: Validate trigger and upload | Reading of `validate.yml` against GitHub's rules for `branches-ignore` and status functions | `branches-ignore: ['mac-probe/**']`; tags still reach Validate only through `release.yml` (`workflow_call`), as before. The upload `if:` holds `failure()`, so GitHub adds no implicit `success()`; the condition equals the Windows job's | Design decision 7 holds |
| Duplication: probe workflow | Line comparison of `mac-probe.yml` with Validate's macOS job | The setup (checkout, .NET, Node 24.13.0, restore, `npm ci`, build, WebKit install, pinned SHAs) is a copy, about 30 lines | ANALYSIS-005 |
| Simplicity: probe list parsing | Reading | Two steps (check the list before the setup, then read it into an array) make the probe fail in seconds for a bad list. Playwright treats the arguments as path filters; each line starts with `e2e/`, so a name cannot match a longer file name in a way that matters here | Holds, no finding |
| Sync stop test and its cause | Reading of the test, `SyncManager.RunAsync` / `StopAsync`, `LocalServer` host options | `ShutdownTimeout` is 3 s (`LocalServer.cs:132`); `Remove` comes before the "ended" log line (`SyncManager.cs:232-240`) | ANALYSIS-002 |
| `expectAligned` polling | Reading, plus a Node check of Playwright 1.64.1's `toEqual` on `-0` | [analysis-001-negative-zero.txt](evidence/analysis-001-negative-zero.txt): `[-0, 0]` does not equal `[0, 0]` | ANALYSIS-001 |
| `focusKeys` helper | Reading of every `press("Tab")` and `press("Shift+Tab")` in `ui/e2e` | 16 plain Tab presses remain. Those in `overlays`, `mascot` and `branch-trial-fixes` go through the app's own Tab handling (dialog traps, prompt completion). Two in `code-diff-view.spec.ts` (932, 976) use the browser's own focus order in the diff | ANALYSIS-004 |
| Junction / symbolic link | Reading of `all-files.spec.ts:175-207` | `unlinkSync` removes a junction and a symbolic link alike; the platform branch covers the Mac counterpart (design decision 3) with no skip | Holds. The test name describes the Windows case; the comment explains the Mac case. No finding |
| Reading order | Reading of `branch-trial-fixes.spec.ts:273-278` | Same row or a later row, with half a row height of tolerance | Holds, no finding |
| AI-client scan waits | Reading of both specs and `commit-box.html:59-63` | `draft-reason` and `commit-reason` render in the same template, so the `not.toHaveText` wait starts from "Looking for the AI clients." and does not pass early. The two specs use different signals because one has fake clients and one has none | Holds, no finding |
| Product: tab label `user-select: none` | Reading of `tab-bar.scss`, every `user-select` in `ui/src`, `context-menus.ts` | Every other app-menu host already has `user-select: none`; the fix follows that convention. A central change in `context()` (the app menu wins over a selection) was considered: it would change the "Selected text" scenario for selectable text inside a menu host, so it is not smaller | Holds, no finding |
| Product: keydown handler in `expandFold` | Reading of `diff-view.ts:647-712` and `choiceKey` (`diff-view.ts:856-875`) | See "Keydown handler" below | Holds; ANALYSIS-003 for its test |
| Spec deltas against code | Reading of both deltas against the workflows, docs and CSS | See "Spec deltas" below | Match |
| Performance | Reading | One handler per Show all that lands on a row, removed on the first key or the first blur. Probe: 2 workers, as Validate | No finding |
| Records | Reading of `macos-checklist.md` | No real-Mac item for the two product fixes | ANALYSIS-006 |

### Keydown handler in `expandFold`

- Lifetime: the handler runs at most once. `element.focus()` moves the focus off the row, the row's `blur` listener runs during that call and removes the `keydown` and `scroll` listeners and the `tabindex`. The scroll that follows (`scrollTop += delta`) then finds no `release` listener. No listener is left on a row that keeps living.
- Scroll release: unchanged. A scroll from elsewhere still blurs the row, and the blur removes the new listener too.
- Tab: `Tab` is not in the map, so the handler returns and the default focus move happens; `Shift+Tab` returns at the modifier check. Tab behavior is unchanged.
- Line choosing: `choiceKey` returns when `event.target !== event.currentTarget`, so a key on the row is not handled twice. The next key goes to the diff body, where `choiceKey` works as before.
- Distances: 40 px is the line step of Chromium and of WebKit, and 87.5% of the visible height is the page fraction of both. Two small differences from the browser's own scroll, not measured: the hand-set scroll is instant, and Edge may animate its own arrow scroll; and Edge may use a different line step on Windows. Both affect only the first key after Show all. Home, End and Space are not handled, as before; no requirement names them. No action recommended.

### Design decisions 1-8

| Decision | Holds | Note |
| --- | --- | --- |
| 1 Evidence first | Yes | code-diff-view:988 was fixed only after the diagnostic probe |
| 2 Mac probe | Yes | `mac-probe/**` only, no retry, the same setup as Validate (a copy: ANALYSIS-005), documented in `docs/development.md` |
| 3 Skips | Yes | No new skip. The junction spec covers the symbolic link. "The design records each such case": the cases are in the ledger's History, not in `design.md` |
| 4 Product fixes | Yes | The `context-menus` delta covers the tab fix. The keydown fix restores behavior that no requirement states, so it has no delta |
| 5 Timing fixes | Yes, with one defect | The waits are for conditions. `expectAligned` has a sign defect (ANALYSIS-001) |
| 6 Sync stop test | In part | The test waits for the line, but it cannot tell a prompt cancel from an operation that outlives the stop (ANALYSIS-002) |
| 7 Blocking again | Yes | No `continue-on-error`; the upload condition is the Windows one; the Mac keeps one retry |
| 8 Profile | Yes | The eight macOS checks are the eight steps of Validate's macOS job |

### Spec deltas

- `release-publishing`, "Validate on both systems": `branches-ignore` covers "Push to a Mac probe branch"; the blocking browser step and `if: failure() || ...` cover "macOS browser test fails". `measure-graph.spec.ts` shows the skip pattern. "Publishing from a tag" and `docs/releases.md` step 4 agree.
- `context-menus`, "Right click on an item's name on a Mac": `user-select: none` on `.tab`; the other menu hosts already had it.

## Findings

### ANALYSIS-001: `expectAligned` fails for a sub-pixel edge on the left side

- Severity: warning
- Related task / requirement: task 3.1, design decision 5
- Locations: `ui/e2e/commit-message-drafts.spec.ts:16-23` at `222f5d3`
- Observation: The poll returns `[Math.round(box.x - card.x), Math.round(...)]` and expects `[0, 0]`. `Math.round` gives `-0` for a difference from -0.5 to just below 0, and Playwright's `toEqual` treats `-0` and `0` as different. Measured: `[-0, 0]` does not equal `[0, 0]` ([evidence](evidence/analysis-001-negative-zero.txt)). Thus an edge up to half a pixel to the left fails the spec after the expect timeout. The removed `toBeCloseTo(..., 0)` accepted less than half a pixel on both sides. Not seen in a run: the Edge runs and the Mac probe passed. A different viewport width or font can give a fractional edge, and the Mac now blocks.
- Proposed improvement and benefit: Make each value sign-free, for example `Math.round(...) || 0`, or return `Math.abs(...) < 0.5` for each edge. This restores the old tolerance and keeps the poll.
- Behavior-preservation risks: none for the product. The tolerance is the same as before the change.
- Evidence type: measured result (the comparison); the layout values that would trigger it are not measured
- Verification / measurement plan: the Node check in the evidence file; then the spec once in Edge and in WebKit for Windows.
- Relationship: none

### ANALYSIS-002: The sync stop test cannot tell a prompt cancel from an operation that outlives the stop

- Severity: warning
- Related task / requirement: task 1.2, design decision 6
- Locations: `tests/ZeusApps.Git.Tests/SyncEndpointTests.cs:55-68` and `:272-285`; `src/ZeusApps.Git.Server/LocalServer.cs:132`; `src/ZeusApps.Git.Server/Repositories/SyncManager.cs:54-66` and `:231-240` at `222f5d3`
- Observation:
  - The comment says "a stop that returns within this hang limit has cancelled it". That is not true. The host's `ShutdownTimeout` is 3 s, so `StopAsync` returns within about 3 s whether or not the fetch was cancelled. The 30 s `WaitAsync` proves nothing about the cancel.
  - The test waits up to 60 s after the stop for "ended: cancelled". The fetch sleeps for 60 s from the marker. An operation that sees its cancel only when git ends by itself (about 60 s later) still writes the line inside the wait, and the test passes. The name says "promptly", but nothing checks that now.
  - The ledger records one cause from the code: `Remove` comes before the log line. A second cause fits the failure under load just as well: killing git takes more than the host's 3 s, `StopAsync` returns at its timeout, and the operation is still running. Design decision 6 calls that a product fault. The new test passes in both cases, so it hides the second one. No run evidence shows which cause happened.
  - `Assert.Contains("ended: cancelled", await WaitForLogAsync(...))` can never fail: the helper returns only a log that contains the text. `WaitForLogAsync` has the same shape as `WaitForFileAsync` in the same file.
- Proposed improvement and benefit (PM decides, one of these):
  - A. In `SyncManager.RunAsync`, write the "failed" or "ended" log line before `Remove(repository, operation)`. This only moves lines. `StopAsync` then waits for every operation whose line is not written yet, and its summary ("waits ... until each operation has sent its end") becomes true for the log. The test can read the log right after `StopAsync`, as before, and `WaitForLogAsync` goes away. A missing line then means only one thing: the operation outlived the host's 3 s stop, which is the product fault of decision 6. The risk: under heavy load the test fails again whenever the kill takes more than 3 s. That is real behavior for the user (git still running after the app has stopped), and the PM must accept it or fix it.
  - B. Keep the wait, but make its limit clearly shorter than the fetch's sleep (for example 20 s against `sleep 60`). Then only a cancel can write the line in time. Drop the redundant `Assert.Contains` (just await the helper) and correct the comment. This is still a hang limit, not a wall-clock budget, but it does not find the second cause.
- Behavior-preservation risks: A changes only the order of a log line and the removal from the running list. No client message moves: `SyncFinished` still goes out after `Remove`, so the repository is free before the final message, as the `RunAsync` summary requires. B changes only the test.
- Evidence type: source observation
- Verification / measurement plan: for A, the stop test 20 times under load as in Build 1, and once with the cancel on stop removed in a temporary copy (must fail). For B, the same, and once with git's sleep left to run (cancel token honored only after the process ends) in a temporary copy (must fail).
- Relationship: none

### ANALYSIS-003: The first-key check of the line-988 tests is skipped when the first key scrolls too far

- Severity: suggestion
- Related task / requirement: tasks 3.2 and 3.4 (code-diff-view:988)
- Locations: `ui/e2e/code-diff-view.spec.ts:1015-1030` at `222f5d3`
- Observation: The check of `defaultPrevented` and of the 39 to 41 px distance runs only `if (key === "ArrowDown" && previous - start <= 41)`. This stands for "the first key", but it is false when the first key scrolls more than 41 px. Example: a regression that drops `event.preventDefault()` but keeps the hand scroll. In Edge the hand scroll (40 px) and the browser's own scroll after the focus moves would add up to about 80 px. The check is then skipped and the test passes. So the test does not guard the `preventDefault` that the ledger says it asserts. Not run: the product could not be changed here.
- Proposed improvement and benefit: Check on the first key by its position in the loop (for example `for (const [index, key] of [...].entries())` and `if (index === 0)`), so that a first key that scrolls too far fails. One line changes, and the condition becomes simpler.
- Behavior-preservation risks: none for the product. On a Mac, the check still holds when the handler works.
- Evidence type: source observation (the 80 px sum is a hypothesis)
- Verification / measurement plan: in a temporary copy without `event.preventDefault()`, the four line-988 tests in Edge: they should fail with the change and pass without it.
- Relationship: none

### ANALYSIS-004: Two diff specs still press a plain Tab, so the Mac runs them along a different path

- Severity: suggestion
- Related task / requirement: task 3.1 (the `focusKeys` helper)
- Locations: `ui/e2e/code-diff-view.spec.ts:932` and `:976` at `222f5d3`
- Observation: These presses use the browser's own focus order in the diff. On a Mac, Tab skips buttons (the reason for `focusKeys`), so the focus leaves for a control that is not a button. The assertions there are loose enough to pass on that path ("not the same test ID", "not in a row", "no scroll up"), so the Mac checks a weaker case than Edge. The other plain Tab presses (`overlays`, `mascot`, `branch-trial-fixes`) go through the app's own Tab handling and are right as they are.
- Proposed improvement and benefit: Use `focusKeys.next` at these two lines. Then all four browsers and systems check the same path. The rule becomes simple: the browser's own Tab order uses `focusKeys`, and the app's own Tab handling uses `Tab`.
- Behavior-preservation risks: the Mac run may show a real difference that the loose path hides. That needs a probe before the merge, or it can wait for step 8d.
- Evidence type: source observation
- Verification / measurement plan: both tests in Edge and in WebKit for Windows (no change there), then a Mac probe of `e2e/code-diff-view.spec.ts`.
- Relationship: none

### ANALYSIS-005: The probe copies the macOS job's setup, and Validate does not point to the copy

- Severity: suggestion
- Related task / requirement: task 1.1, design decision 2
- Locations: `.github/workflows/mac-probe.yml:22-71`; `.github/workflows/validate.yml:126-160` at `222f5d3`
- Observation: The probe is useful only while its build and WebKit install match Validate's macOS job ("the same build, the same WebKit install"). The checkout, the .NET and Node setup with pinned SHAs and the Node version, the restore, `npm ci`, the build and the WebKit install are a copy (about 30 lines). The probe points to Validate in a comment, but Validate does not point to the probe. A Node or action update made only in `validate.yml` would make probe results stop matching, with no sign of it. The Windows job already holds a third copy of the same steps (not part of this change).
- Proposed improvement and benefit: Add one comment line at the macOS job in `validate.yml`: `mac-probe.yml` copies the setup steps through the WebKit install, so change them in both. A composite action for all three jobs would remove the copy, but it adds a file and changes the Validate wiring that releases depend on. Not recommended now.
- Behavior-preservation risks: none (a comment).
- Evidence type: source observation
- Verification / measurement plan: reading.
- Relationship: none

### ANALYSIS-006: The Mac checklist has no real-Mac item for the two product fixes

- Severity: suggestion
- Related task / requirement: task 5.2; design "Risks" (the hosted WebKit is not the app's webview)
- Locations: `docs/roadmaps/macos-checklist.md` at `222f5d3` (PM-owned)
- Observation: Step 8b changes two Mac behaviors in the app: the tab menu on a right click on a tab name, and the first arrow or page key after Show all. The hosted Mac's WebKit proves them, but the real webview can differ. The design says the checklist keeps the real-Mac items. The checklist has items for steps 4a-6 and 8a, but none for these two fixes.
- Proposed improvement and benefit: two checklist lines under a "step 8b" heading: right-click a tab's name (with the mouse and with a two-finger trackpad click) and get the tab's menu; Show all on a long run with the keyboard, then ArrowDown and PageDown scroll at once.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: reading.
- Relationship: none

## Re-verification

None: first report.

## Assessment and limitations

- Scope covered: every changed code path of the change, the two spec deltas, design decisions 1-8, and the neighbors listed above. The macOS side was checked only by reading; there is no Mac here. Nothing was run in a browser: another review was running the full suite. The one measurement is the Node check of ANALYSIS-001, outside the repository.
- Recommendations: fix ANALYSIS-001 before the merge (one token, and the Mac now blocks). ANALYSIS-002 needs the PM's choice between A and B. ANALYSIS-003 to 006 are small and optional.
- Simplifications offered: ANALYSIS-002 A removes `WaitForLogAsync` and a redundant assertion. ANALYSIS-003 makes a condition simpler. Nothing else in the change can be removed: the probe's two parsing steps, the platform branch in the junction spec and the keydown handler each have a stated job.
- Writes: this report and `reports/evidence/analysis-001-negative-zero.txt` only. A temporary script was written to the session's scratch folder, outside the repository.
- After identity: recorded at the end of the review (`head=222f5d3 baseline=e803b47 files=14 diff=a2ca81bcf1d8 untracked=0/e3b0c44298fc`); it is equal to the identity before. The ledger shows as modified in `git status`, as at the start (PM-owned; outside the identity's paths).
