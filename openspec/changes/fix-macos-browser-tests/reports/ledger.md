Ledger format: 1

# Ledger: fix-macos-browser-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-21T22:08Z
- Stage: 2. Build: group 3 (fixes) with the developer; first probe and Validate on GitHub
- Target: base `e803b47`, `head=a510a9e files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc`
- Waiting for the user: nothing
- Next: a probe of the fixes and of the code-diff-view:988 diagnostic spec; then group 4

## Current orchestrator

- Client / version: Claude Code 2.1.354
- Session identity: Claude Code main session of 2026-12-21 (PM)
- Since (UTC): 2026-12-21T21:55Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-21T22:00Z | Approved the draft plan for step 8b ("Start the plan") with the recommended answers: A, the PM may push `change/fix-macos-browser-tests` as often as the Mac runs need, without asking each time (merge still waits for gate B); B, Mac-only skips only for what cannot happen on a Mac, with a reason; C, the Windows sync stop test that turned `main` red is fixed in this step; D, QA-121 and QA-162 move to step 8d | Planning of the OpenSpec change |
| 2026-12-21T22:07Z | Gate A: approved the change ("go ahead"), including pushing and later deleting the probe branch `mac-probe/fix-macos-browser-tests` without asking each time | Build may start; pushes of the change branch and the probe branch are allowed; merge waits for gate B |
| 2026-12-21T22:55Z | Approved the overnight plan ("okay, so mac build and images"): step 8b to gate B, and step 8c (README pictures) planned and built in its own worktree with the PM's choices recorded, stopping at its gate B with nothing pushed; step 8e not planned tonight. Asked for a release after both | Group 3 starts; a release waits for the user's approval of both merges and of the tag |
| 2026-12-21T23:30Z | Gate B given in advance: "you have my approval to fix and the release it", with version 0.1.2 ("0.1.2 - we don't deliver anything valuable") | Merge into `main` once the change's completion criteria hold and Validate is green; then release 0.1.2 from a green `main` |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code 2.1.354 / claude-sonnet-5-5 | none | Tasks 1.1-1.2 | `e803b47`, `files=0 diff=e3b0c44298fc` | 2026-12-21T22:08Z | 2026-12-21T22:31Z | handed off | inline handoff; target `head=a510a9e files=5 diff=587d1892f5fc untracked=2/ac03e9833c42` (PM re-ran it, matches) | none |
| Diagnosis 1 | Developer | Claude Code 2.1.354 / claude-sonnet-5-5 | none | Tasks 2.1-2.2, read-only (no file writes, no test runs, beside Build 1) | `e803b47`, `macos-logs` of run 50905121727 | 2026-12-21T22:20Z | 2026-12-21T22:45Z | partial | inline handoff (7 of 8 causes found; repository unchanged) | none |
| Build 2 | Developer | Claude Code 2.1.354 / role default | none | Tasks 3.1-3.3 (all but code-diff-view:988's product fix) and a diagnostic spec for code-diff-view:988 | `377ed32`, `files=5 diff=12ec948ffd3c untracked=0/e3b0c44298fc` | 2026-12-21T22:58Z | 2026-12-21T23:22Z | handed off | inline handoff; target `head=377ed32 files=13 diff=7af6726d5e37 untracked=1/8b0c3ad3a748` (PM re-ran it, matches; `overlays.spec.ts` had a line-ending-only change, restored by the PM) | none |
| Build 3 | Developer | Claude Code 2.1.354 / role default | none | Tasks 3.2 and 3.4: product fix for code-diff-view:988 | `5450c40`, clean | 2026-12-22T00:20Z (clock: about 23:00Z) | 2026-12-21T23:15Z | handed off | inline handoff; target `files=13 diff=9e4a3c205776` | none |
| Build 4 | Developer | Claude Code 2.1.354 / role default | none | Task 4.1: the Mac browser step blocks again | `4b187d9` | 2026-12-21T23:15Z | 2026-12-21T23:16Z | handed off | inline handoff; target `files=14 diff=a2ca81bcf1d8` | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No reports yet.

## History

### 2026-12-21T22:04Z · Planned

- Evidence used: Validate run 50696648110 (CI-007, 9 Mac browser specs failed), run 50776467120 (7 failed, 3 flaky on the Mac), runs 50863314610 and 50900193335 (macOS job cancelled after 15 minutes without a step), run 50905121727 on `main` at `5a71617` (Windows .NET test `SyncEndpointTests.Stopping_the_app_cancels_a_slow_fetch_and_ends_it_promptly_with_cancelled` failed, 990 passed; macOS still running at planning time).
- Spec delta: `release-publishing` "Validate on every push" removed and replaced by "Validate on both systems" (OpenSpec does not drop a scenario under MODIFIED); "Publishing from a tag" modified.
- Decision of the PM: a probe workflow on `mac-probe/**` branches instead of `workflow_dispatch`, which starts only workflows on the default branch.

### 2026-12-21T22:19Z · CI: `Validate` run 50905121727 on `main` (`5a71617`)

- Windows: failed at .NET tests, 990 passed and 1 failed (`SyncEndpointTests.Stopping_the_app_cancels_a_slow_fetch_and_ends_it_promptly_with_cancelled`, task 1.2).
- macOS: job passed; its browser step (reported, not blocking) had 569 passed, 94 skipped, 7 failed and 2 flaky in 19.2 min. Failed: all-files:175, branch-trial-fixes:263, code-diff-view:808, code-diff-view:988 (last run, side by side), overlays:240 and :499 (both at the 60 s limit), stage-and-commit-commit:251. Flaky: code-diff-view:988 (long run, unified), stage-and-commit-commit:276. Since run 50776467120, branches:304 no longer fails. `macos-logs` downloaded by the PM to the session scratch folder for Diagnosis 1.

### 2026-12-21T22:24Z · Task 2.2 evidence from GitHub (PM)

- The macOS jobs of runs 50863314610 and 50900193335 were never given a machine: the annotation of both reads "The job was not acquired by Runner of type hosted even after multiple attempts", with GitHub's notice "Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times". No runner name, no step. Not caused by the workflow. With the Mac step blocking, such a run is re-run, not merged around.

### 2026-12-21T22:32Z · Build 1 received (Windows)

- Release build 0 warnings; .NET 991/991; format clean for the changed test; the stop test 20/20 with 12 of 24 logical processors busy; with the cancel on stop removed in a temporary edit the test fails (restored, no diff). actionlint not installed; both workflows read against GitHub's workflow syntax page (`branches` and `branches-ignore` cannot be combined) and parsed as YAML.
- Task 1.2 cause, from the code: `SyncManager.RunAsync` removes the operation from the running list before it logs "ended", so `StopAsync` can return before the line is written. The git process does not outlive the stop; only a log line and a hub message come after. Test race, per design decision 6: the test now waits for the line (60 s hang limit) and drops its 20 s wall-clock check. PM decision: the product order is left as it is (the developer's optional reorder is not needed for any requirement).
- Task 1.1: `mac-probe.yml` on `mac-probe/**` only, no retry, 2 workers, list check with clear errors, logs uploaded always; Validate now uses `branches-ignore: ['mac-probe/**']`; "Mac probe" in `docs/development.md`. Verification on GitHub follows with the first probe.

### 2026-12-21T22:46Z · Diagnosis 1 received (from the evidence of run 50905121727; no runs)

- all-files:175: test assumes Windows. On a Mac the junction is a symbolic link, which git reports as a file, and `rmdirSync` fails on it in `finally`. Fix in the spec: remove the link with `unlinkSync`, and on a Mac expect a `junc` file entry and still nothing read outside. No skip.
- branch-trial-fixes:263: test assumes one row of buttons. The Mac font wraps the footer (`flex-wrap` by design); the order is still right. Fix in the spec: compare reading order.
- code-diff-view:808 and stage-and-commit-commit:251 (inferred): WebKit on macOS skips buttons with Tab by default, so the specs' Tab presses never reach the button. Not an app defect. Fix in the specs (Option+Tab on a Mac, or focus the button), after a probe confirms.
- code-diff-view:988 (failed side by side, flaky unified): after Show all puts the focus on a row, the first ArrowDown does not scroll in WebKit. Probable product bug in the row-focus path of `expandFold`; why WebKit ignores the key is not found. Probe with focus and scroll logging first. Capability `code-diff-view`.
- overlays:240 and :499: product bug. In WebKit on a Mac a right click selects the word under the pointer, and the context-menu code then treats it as a click on a selection, so a right click on a tab name opens no app menu. Tab labels lack `user-select: none`. Capabilities `context-menus`, `repository-tabs`.
- stage-and-commit-commit:276: timing. The box is measured while "Looking for the AI clients." still adds a second hint line. Fix in the spec: wait for that line to go.
- Passing now, cause not found (no trace): branches:304, raster-image-preview:190, the stage-and-commit-lines spec of CI-007; commit-message-drafts:396 is probably the same AI-client scan timing as :276.
- Task 2.2: the git history shows no later push to the same ref; agrees with the PM's GitHub evidence (no Mac runner).

### 2026-12-21T23:12Z · Mac probe run 50912364360 (`mac-probe/fix-macos-browser-tests`, the specs of step 8b's lists, no fix yet)

- Task 1.1 on GitHub: the push started only the Mac probe (Validate did not start for the probe branch, and did start for the change branch, run 50912371914); the probe ran exactly the nine listed files in 10.0 min with no retry.
- Result: 179 passed, 9 skipped, 7 failed: all-files:175, branch-trial-fixes:130 (new on this list: checkout menu, git still on `main` after "Checked out beta"; it was on CI-007), branch-trial-fixes:263, code-diff-view:808, overlays:240 and :499, stage-and-commit-commit:251. Passed this time: code-diff-view:988 both layouts, stage-and-commit-commit:276, branches, commit-message-drafts, raster-image-preview, stage-and-commit-lines.
- branch-trial-fixes:130 added to Build 2's scope by message; logs in the session scratch folder.

### 2026-12-21T23:40Z · Build 2 received (Windows)

- Release build; changed specs in Edge `--repeat-each 5` 40/40 and in WebKit for Windows 35/35 plus 5/5; the tab specs once in Edge (134 passed, 6 skipped) and in WebKit for Windows (4 failed while the diagnostic spec ran at the same time, then passed alone); `npm test` 924 passed. Each changed test fails under a temporary break, restored byte for byte.
- all-files:175: `unlinkSync` removes only the link on both systems; outside Windows the spec expects one `junc` file entry and no folder; "reads nothing outside" kept on both. No skip.
- branch-trial-fixes:263: reading order. branch-trial-fixes:130: test assumption: its "nothing happens" case double-clicked a commit that holds `main`, which correctly checked out `main` (two checkout calls in the trace); now a commit with no branch.
- code-diff-view:808 and stage-and-commit-commit:251: `focusKeys` in `app.ts` (Option+Tab on a Mac, Tab elsewhere).
- stage-and-commit-commit:276 and commit-message-drafts:396: wait for the AI-client scan to end before measuring; `expectAligned` polls until the edges agree (it failed 1 of 5 in Edge right after a viewport change).
- overlays:240 and :499: `user-select: none` on the tab (product, `context-menus` delta). Every other app-menu host already had it; the details panel, toolbar, status bar and merge bar open no app menu. No new browser test: neither Edge nor WebKit for Windows selects a tab name on a right click, so a test could not fail without the fix; the overlays specs stay the Mac test.
- code-diff-view:988: `mac-diagnose-988.spec.ts` records focus, scroll and key events, for the probe only; it is never committed to the change branch.

### 2026-12-22T00:18Z · Mac probe run 50918568565 (Build 2's fixes and the diagnostic spec)

- 138 passed, 9 skipped, 0 failed in 6.2 min, no retry: all-files, branch-trial-fixes (both specs), code-diff-view, stage-and-commit-commit, commit-message-drafts, overlays (both specs, the tab menu fix) pass on the hosted Mac.
- Diagnostic records for code-diff-view:988: in the long-run unified case the first ArrowDown reached the focused `div.diff-row[tabindex=-1]`, was not prevented, and the viewport did not scroll (scrollTop 0, no scroll event); the second ArrowDown scrolled. In the three other cases the first key scrolled. This confirms the developer's hypothesis B: WebKit on a Mac does not always scroll the container from a key on a focused row. A product fault a keyboard user can hit; the behavior comes from commit 03eb890 and no requirement states it, so no spec delta (the fix restores agreed behavior).

### 2026-12-21T23:12Z · Correction of times

- The PM wrote the times from 2026-12-21T22:31Z on without reading the clock, and they ran ahead (up to 2026-12-22T00:25Z). The clock reads 2026-12-21T23:12Z now. Those times keep their order but not their value; from here on every time is read from the clock.

### 2026-12-21T23:15Z · Build 3 received (Windows)

- `expandFold` in `diff-view.ts`: while the run's row holds the focus, ArrowUp/Down (40 px) and PageUp/Down (87.5% of the height), with no modifier, are handled by hand: default prevented, focus to the diff body, scroll set. Chromium's distances, so Edge users see no change. Home and End were never handled; unchanged.
- The line-988 test now also asserts that the first ArrowDown's default is prevented and that it scrolls 39 to 41 px; without the listener it fails 4/4 in Edge. Release build, `npm test` 924, line-988 tests `--repeat-each 10` 40/40 in Edge and in WebKit for Windows, the whole spec in both. Only the Mac probe can show the Mac result.

### 2026-12-21T23:16Z · Build 4 received; PM records

- `validate.yml`: the macOS browser step has no `continue-on-error` and no exception comment; the upload condition is `failure() || hashFiles('ui/test-results/flaky-specs.txt') != ''`, as on Windows; the Mac keeps one retry until step 8d. `docs/releases.md` step 4 says the release waits for Validate as a whole, the Mac browser tests included. `release.yml` and `mac-probe.yml` have no reference to the exception. Both workflows parse; actionlint not installed; checked against GitHub's expressions documentation. When the Mac browser tests fail, the later Mac steps (smoke, window check) are skipped, as on Windows.
- PM (tasks 5.2 and 5.3): the checklist's step 8a note now says the Mac browser tests block; the roadmap's decision of 2026-12-21 is marked as ended by step 8b; step 8d names QA-121 and QA-162.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| QA-121 (step 8a) | The mascot burst spec asserts before the other tab's change can have been processed | Step 8d, user decision D of 2026-12-21 |
| QA-162 (step 8a) | A second `settle()` in the Markdown spec keeps slow default intervals; the workflow comment overstates the failures | Step 8d, user decision D of 2026-12-21 |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: all
- Commit: not yet committed; CI: not run
- OpenSpec tasks: none done
