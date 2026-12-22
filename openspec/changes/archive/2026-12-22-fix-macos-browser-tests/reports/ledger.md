Ledger format: 1

# Ledger: fix-macos-browser-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-22T07:11Z
- Stage: 6. Close: accepted; merge into `main` with step 8c, archive, then release 0.1.2 (gate B given in advance)
- Target: base `e803b47`, `head=c97f060 files=20 diff=dbb54b1d9219 untracked=0/e3b0c44298fc` (later commits change only this change's planning files)
- Waiting for the user: nothing
- Next: Validate on `main`, then the tag `v0.1.2`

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
| Analysis 1 | Code analyzer | Claude Code 2.1.354 / role default | none | Final review of the change | `222f5d3`, head=222f5d3 baseline=e803b47 files=14 diff=a2ca81bcf1d8 untracked=0/e3b0c44298fc | 2026-12-21T23:17Z | 2026-12-21T23:26Z | handed off | [analysis-001](analysis-001.md); identity unchanged before and after | ANALYSIS-001 to 040 (007 to 040 unused) |
| Build 5 | Developer | Claude Code 2.1.354 / role default | none | Fix round: ANALYSIS-001, ANALYSIS-002 (option A), CI-001 (added by message) | `222f5d3`, `files=14 diff=a2ca81bcf1d8` | 2026-12-21T23:26Z | 2026-12-21T23:45Z | handed off | inline handoff; target `files=16 diff=24071fe0bb1c` | none |
| QA 1 | QA | Claude Code 2.1.354 / role default | none | Final review of the change with rechecks of ANALYSIS-001, 002 and CI-001; the full browser suite once | `010efd4`, `files=16 diff=24071fe0bb1c untracked=0/e3b0c44298fc` | 2026-12-21T23:46Z | 2026-12-22T00:12Z | handed off | [qa-001](qa-001.md); identity unchanged before and after | QA-001 to 040 (all unused) |
| Build 6 | Developer | Claude Code 2.1.354 / role default | none | Fix round: CI-002, CI-003, CI-004 (Mac flaky specs) | `ca970af`, `files=16 diff=24071fe0bb1c` | 2026-12-22T01:29Z | 2026-12-22T01:48Z | handed off | inline handoff; target `files=18 diff=6c280f42f501` | none |
| QA 2 | QA | Claude Code / role default | none | Recheck of CI-002, CI-003, CI-004 | `c616225`, `files=18 diff=6c280f42f501 untracked=0/e3b0c44298fc` | 2026-12-22T01:57Z | 2026-12-22T01:57Z | handed off | [qa-002](qa-002.md); identity unchanged before and after | QA-041 to 060 (043 to 060 unused) |
| Build 7 | Developer | Claude Code / role default | none | Fix round: CI-005 | `0f1ea36`, `files=18 diff=6c280f42f501` | 2026-12-22T02:47Z | 2026-12-22T02:58Z | handed off | inline handoff; target `files=19 diff=5bf406f99da4` | none |
| QA 3 | QA | Claude Code / role default | none | Recheck of CI-005 | `456e06c`, `files=19 diff=5bf406f99da4 untracked=0/e3b0c44298fc` | 2026-12-22T03:05Z | 2026-12-22T03:05Z | handed off | [qa-003](qa-003.md); identity unchanged before and after | QA-061 to 080 (all unused) |
| Build 8 | Developer | Claude Code / role default | none | Fix round: CI-006 | `572a030`, `files=19 diff=5bf406f99da4` | 2026-12-22T04:19Z | 2026-12-22T04:30Z | handed off | inline handoff; target `files=20 diff=714aa1808236` | none |
| QA 4 | QA | Claude Code / role default | none | Recheck of CI-006 | `d78adaa`, `files=20 diff=714aa1808236 untracked=0/e3b0c44298fc` | 2026-12-22T04:39Z | 2026-12-22T04:39Z | handed off | [qa-004](qa-004.md); identity unchanged before and after | QA-081 to 100 (all unused) |
| Build 9 | Developer | Claude Code / role default | none | Fix round: CI-007 | `3bab161`, `files=20 diff=714aa1808236` | 2026-12-22T05:49Z | 2026-12-22T05:54Z | handed off | inline handoff; target `files=20 diff=dbb54b1d9219` | none |
| QA 5 | QA | Claude Code / role default | none | Recheck of CI-007 | `c97f060`, `files=20 diff=dbb54b1d9219 untracked=0/e3b0c44298fc` | 2026-12-22T05:58Z | 2026-12-22T05:58Z | handed off | [qa-005](qa-005.md); identity unchanged before and after | QA-101 to 120 (all unused) |

## Findings

Open 0 · deferred 6 · verified 10 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 3.1 | warning | yes: `expectAligned` fails on an edge up to 0.5 px left (`Math.round` gives -0, which `toEqual` tells from 0), so the spec can flake, against task 4.2's "no flaky Mac spec" | verified | Build 5 | [qa-001](qa-001.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.2 | warning | yes: the test cannot tell a prompt cancel from an operation that outlives the stop, and its comment claims it can | verified | Build 5 | [qa-001](qa-001.md) |
| CI-001 | Validate run 50923241241, Windows | test helpers of step 8a, not this change | critical for a green Validate | yes: `VersionLauncherTests.A_pending_version_that_does_not_start_in_the_limit_is_stopped_and_undone` read the fake's `record.txt` while the fake process held it (IOException, file in use); a race in `FakeInstallation.Started()` | verified | Build 5 | [qa-001](qa-001.md) |
| CI-002 | Validate run 50928288425, macOS | 3.1 | warning | yes: task 4.2 needs no flaky Mac spec; `code-diff-view.spec.ts:988` (unified) first attempt: the first ArrowDown scrolled 40 px, the second did not scroll (`Expected: > 40, Received: 40`) | verified | Build 6 | [qa-002](qa-002.md); Validate runs 50985200244 and 50990476111 on the Mac |
| CI-003 | Validate run 50928288425, macOS | 3.1 | warning | yes: task 4.2; `branches.spec.ts:304` first attempt: after Apply on `stash@{1}`, `git status --porcelain` stayed empty for 15 s | verified | Build 6 | [qa-002](qa-002.md); Validate runs 50985200244 and 50990476111 on the Mac |
| CI-004 | Validate run 50928288425, macOS | 3.1 | warning | yes: task 4.2; `commit-message-drafts.spec.ts:382` first attempt: `working-tree-summary` not shown 15 s after a click on the working-tree row (`writing.ts:27`) | verified | Build 6 | [qa-002](qa-002.md); Validate runs 50985200244 and 50990476111 on the Mac |
| QA-041 | [qa-002](qa-002.md) | 3.1 | suggestion | no: after the window loses the focus, the diff body falls back to the engine's own key scrolling, as before this change | deferred | unassigned | n/a |
| QA-042 | [qa-002](qa-002.md) | n/a | suggestion | no: the app's own `git status` (`GitClient.cs:252`) does not pass `--no-optional-locks`; for step 8d | deferred | unassigned | n/a |
| CI-005 | Validate run 50953464936, macOS | not this change's code (avatar service) | critical for a green Validate | yes: `AvatarEndpointTests.Many_asks_for_one_person_make_one_request` recorded two identical Gravatar requests for one person on the hosted Mac (`Assert.Single`, AvatarEndpointTests.cs:269); a race in the service or the test | verified | Build 7 | [qa-003](qa-003.md); Validate runs 50985200244 and 50990476111 on the Mac |
| CI-006 | Validate run 50965018398, macOS | 3.1 | warning | yes: task 4.2 needs no flaky Mac spec; `markdown-diff-view.spec.ts:78` first attempt: after Rendered was clicked, the diff closed and the page reloaded, the file opened in Source (`aria-pressed` false at line 114) | verified | Build 8 | [qa-004](qa-004.md); Validate runs 50985200244 and 50990476111 on the Mac |
| CI-007 | Validate run 50978007483, macOS | 3.1 | warning | yes: task 4.2; `all-files.spec.ts:175` (the junction spec changed by this change) first attempt: the test ran out of its 60 s while waiting to click `mode-all` | verified | Build 9 | [qa-005](qa-005.md); Validate runs 50985200244 and 50990476111 on the Mac |
| CI-008 | Validate run 50978007483, Windows | not this change | suggestion | no: `changed-files.spec.ts:333` first attempt on Windows: the working-tree row did not show in 15 s; flaky on Windows, which the one retry kept until step 8d covers | deferred | step 8d | n/a |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 5.2 | suggestion, PM-owned | no | verified | PM | PM: checklist section "Mac fixes found by the browser tests (step 8b)" added |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 3.2 | suggestion | no | deferred | unassigned | n/a |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 3.1 | suggestion | no: the two Tab presses passed on the hosted Mac in probes 1 and 2 | deferred | unassigned | n/a |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no | deferred | unassigned | n/a |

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

### 2026-12-21T23:26Z · Analysis 1 triaged

- ANALYSIS-002, PM choice A: in `SyncManager.RunAsync`, write the "ended" line before the operation leaves the running list, so that a stop that waits for the operation returns after the line; the test keeps its hang-limited wait for the line, which stays robust if the kill takes longer than the host's 3 s under load, and its comment says only what it proves (the stop cancelled the fetch: a fetch that was not cancelled would end after 60 s with another outcome). Option B (a wait shorter than the sleep) would be a wall-clock budget, which the profile forbids.
- Suggestions 003 to 005 deferred by the severity gate; 006 done by the PM.

### 2026-12-21T23:31Z · CI: Validate run 50923241241 (`222f5d3`) and Mac probe run 50922993225

- Validate, Windows: .NET tests 990 passed, 1 failed (CI-001, a file race in the launcher tests' helper of step 8a); the sync stop test passed on the hosted runner. Fixed within this change (workflow rule: a red run is a finding of the change). macOS job: waiting for a runner at the time of writing.
- Mac probe 3 (the diff key fix): the job never got a machine ("not acquired by Runner of type hosted", GitHub's macOS arm64 capacity notice). Re-run with `gh run rerun`.

### 2026-12-21T23:45Z · Build 5 received (Windows)

- ANALYSIS-001: `Math.round(...) || 0` in `expectAligned`; the spec once in Edge and once in WebKit for Windows (31 passed each).
- ANALYSIS-002 (choice A): `SyncManager.RunAsync` logs the end before it removes the operation; the test's comment says what it proves. The break that fails the test needs all three cancels removed (`ApplicationStopping`, `StopAsync`, `Dispose`); with only one removed the others still cancel.
- CI-001: the fake's `File.AppendAllText` holds the file with `FileShare.Read`, and `File.ReadAllLines` asked for exclusive read; `Started()` now opens with `FileShare.ReadWrite | FileShare.Delete` and counts only complete lines. Reproduced with a small script holding the file the same way; not reproduced inside the real test.
- The sync stop test and `VersionLauncherTests` (21 tests) 20 times under a CPU-only load: no failure. Full .NET tests: first run 990 passed and 1 failed (`RepositoryRefreshTests.A_burst_of_events_gives_one_check_and_one_notice`, not investigated, not touched by this change), second run 991/991. Recorded as an observation for step 8d; if it fails on GitHub it becomes a finding of this change.

### 2026-12-21T23:47Z · Mac runner shortage

- The re-run of Mac probe 3 (run 50922993225) again got no machine ("not acquired by Runner of type hosted"). The macOS job of Validate run 50923241241 was cancelled the same way. PM decision: no further probe for now, so that Validate's macOS job does not compete with it for the scarce runners; Validate's macOS job runs the whole Mac browser suite, `code-diff-view.spec.ts:988` included, which is what probe 3 was for.

### 2026-12-22T00:12Z · QA 1 received (Windows)

- Passed: Release build 0 warnings; .NET 991/991; format; `npm test` 924; full browser suite in Edge 578 passed, 94 skipped, 0 failed, 0 flaky; WebKit for Windows on the 7 changed specs 154 passed, 9 skipped; the sync stop test and `VersionLauncherTests` 10 times each; hygiene over 28 committable files clean.
- Manual trial in the real window (Windows, WebView2): a real right click on a tab name opened the tab menu with an empty selection; only the QA's own process stopped.
- ANALYSIS-001, ANALYSIS-002 and CI-001 verified. No new findings.
- Not verified on a Mac: the diff-key handler (Build 3), the stop reorder and `010efd4` as a whole; Validate's macOS job is the check (task 4.2). The tester's checklist keeps the real WKWebView items. QA's temporary trial folder under the system temp folder could not be deleted (refused by the safety check); left for the user.

### 2026-12-22T00:14Z · CI: Validate run 50928288425 (`010efd4`)

- Windows: passed in full: .NET 991/991, browser suite 578 passed, 94 skipped, no flaky spec (19.9 min), package and smoke steps.
- macOS: cancelled without a machine (GitHub's macOS arm64 capacity). The PM re-runs only the macOS job while GitHub gives it no machine (every 10 minutes, at most 10 times), and stops as soon as the job runs.

### 2026-12-22T01:29Z · CI: Validate run 50928288425 (`010efd4`), macOS job on its third attempt

- After two attempts without a machine, the macOS job ran: Release build, .NET tests, interface tests, the browser suite in WebKit (575 passed, 94 skipped, 0 failed, 3 flaky, 24.2 min), the window and smoke checks: passed. The run is green on both systems.
- Not enough for task 4.2 (two green runs with no flaky Mac spec): CI-002 (`code-diff-view.spec.ts:988` unified, the second ArrowDown after the first one moved the focus), CI-003 (`branches.spec.ts:304`, stash apply), CI-004 (`commit-message-drafts.spec.ts:382`, the working tree did not open). The Mac logs artifact holds the traces of the first attempts.

### 2026-12-22T01:48Z · Build 6 received (Windows)

- CI-002, product (`diff-view.ts`): from the Mac trace, the first ArrowDown went through the row's handler, which moved the focus to the diff body; the second relied on WebKit's own key scrolling of a focused container, which the hosted Mac did not do. The diff body now keeps the same handler until it loses the focus; keys on other elements inside it are left alone.
- CI-003, spec (`branches.spec.ts:314`): from the trace, Apply was sent and answered 409 "Unable to create .git/index.lock": the spec's own `git status` poll took the index lock during the apply. The poll now runs `git --no-optional-locks status`. Not a product bug.
- CI-004, spec helper (`writing.ts`): from the trace, the history arrived during the click and the row was redrawn between press and release, so the selection never happened. The helper waits for the history before the click. Probable cause, not proven. About 85 other specs click the working-tree row directly; left as they are (observation for step 8d).
- Windows: `npm test` 924; the three specs ten times each in Edge and WebKit for Windows, no failure; their full files once in both. None of the three failed on Windows before the fix, so the Mac run is the proof.

### 2026-12-22T01:57Z · QA 2 received (Windows)

- Causes of CI-002, CI-003 and CI-004 supported by the Mac traces (CI-002 and CI-004 probable, CI-003 shown by the 409 text); fixes sound, nothing hidden. Windows: `npm test` 924; the three spec files in Edge and in WebKit for Windows, 80 passed, 3 skipped each; a key trial outside the repository, 3 runs per engine.
- The three stay awaiting verification until Validate's macOS job runs them (task 4.2). QA-041 and QA-042 deferred.

### 2026-12-22T02:23Z · CI: Validate run 50947921663 (`c616225`), first clean run for task 4.2

- macOS (first attempt got a machine): .NET 991/991; browser suite in WebKit 578 passed, 94 skipped, 0 failed, 0 flaky (22.7 min); window and smoke checks passed. Windows: .NET 991/991; browser suite 578 passed, 94 skipped, 0 flaky (25.0 min).
- CI-002, CI-003 and CI-004 passed on the hosted Mac without a retry (run 1 of 2). They stay awaiting verification until run 2.

### 2026-12-22T02:47Z · CI: Validate run 50953464936 (`0f1ea36`), second run for task 4.2

- Windows: passed in full (.NET 991/991, browser suite 578 passed, 94 skipped, 0 flaky). macOS: .NET tests 990 passed, 1 failed (CI-005), so the browser steps did not run. The count of clean runs for task 4.2 starts again after the fix.

### 2026-12-22T02:58Z · Build 7 received (Windows)

- CI-005 is a product bug: `AvatarService.LookupAsync` read the cache, found nothing, and then asked for a fetch; an earlier fetch for the same person could store its answer and leave the in-flight list in between, so the late lookup started a second outside request. A lookup for a missing entry now reads the cache and the back-off again inside the one fetch per person, before it asks the network. Proven with a temporary delay after the cache read: the old code made 3 requests, the new one 1 (all 44 avatar tests passed); the file restored byte for byte.
- Windows: Release build; `AvatarEndpointTests` 30 times under a CPU load, no failure; .NET 991/991; format. The refresh of a stale entry keeps the same kind of gap; outside the one-request rule for a first lookup, noted for step 8d.

### 2026-12-22T03:05Z · QA 3 received (Windows)

- CI-005: cause confirmed and fix correct; no requirement of the avatar spec made worse (stale refresh, cancellation, the preference and the back-off unchanged). Avatar tests (44) ten times; a race probe (a delay after the cache read for all calls but the first): 44/44 with the fix, two tests fail without it; file restored, `cmp` equal; .NET 991/991. No new findings.

### 2026-12-22T03:39Z · CI: Validate run 50958740635 (`456e06c`), clean run 1 of 2 for task 4.2

- macOS: .NET 991/991; browser suite in WebKit 578 passed, 94 skipped, 0 failed, 0 flaky (23.9 min); window and smoke checks passed. Windows: .NET 991/991; browser suite 578 passed, 94 skipped, 0 flaky (26.9 min).

### 2026-12-22T04:19Z · CI: Validate run 50965018398 (`572a030`), would-be clean run 2

- Green on both systems. macOS: .NET 991/991; browser suite 577 passed, 94 skipped, 0 failed, 1 flaky (CI-006, `markdown-diff-view.spec.ts:78`, not seen before). Windows: .NET 991/991; 578 passed, 0 flaky. CI-002 to CI-005 passed on the Mac again (2 runs). Not a clean run for task 4.2; the count starts again after CI-006.

### 2026-12-22T04:30Z · Build 8 received (Windows)

- CI-006, spec only: from the Mac trace, the save of the Rendered choice (`PUT /api/preferences`, after the store's 300 ms debounce) was cut off by `page.reload()` and the reloaded page read the old choice. In the app, a closing window flushes the save on `pagehide` with a keepalive request, and nothing reads the choice before the next start, so a user does not lose it. The spec now waits for the save of each choice before it reloads (both reloads). Windows: the test ten times in Edge and in WebKit for Windows, the whole file once in both.

### 2026-12-22T04:39Z · QA 4 received (Windows)

- CI-006: cause confirmed in the trace (the Rendered save aborted by the reload, which read the old value); the wait proves the save, because the store sends only the changed keys and no earlier save carries them; a closing window keeps the choice (`pagehide` flush, keepalive). The test ten times in Edge and in WebKit for Windows, the whole file once in Edge. No new findings.

### 2026-12-22T05:07Z · CI: Validate run 50972481393 (`d78adaa`), clean run 1 of 2 for task 4.2

- macOS: .NET 991/991; browser suite in WebKit 578 passed, 94 skipped, 0 failed, 0 flaky (21.4 min); window and smoke checks passed. Windows: .NET 991/991; 578 passed, 94 skipped, 0 flaky (20.3 min).

### 2026-12-22T05:49Z · CI: Validate run 50978007483 (`3bab161`), would-be clean run 2

- Green on both systems. macOS: .NET 991/991; browser suite 577 passed, 94 skipped, 1 flaky (CI-007, `all-files.spec.ts:175`). Windows: .NET 991/991; 577 passed, 1 flaky (CI-008, `changed-files.spec.ts:333`, not this change, deferred to step 8d). CI-002 to CI-006 passed on the Mac (CI-006 in two runs).
- Since run 50947921663, every second run has shown one new Mac spec that fails once in about 670 (CI-003, 004, 006, 007), most of them races older than this change. Task 4.2 asks for two runs with none. PM: a fix round for CI-007, which is in a spec this change edited, and a question to the user whether task 4.2 may count a run whose only Mac retries have a finding fixed or passed to step 8d (which owns flaky specs and the one retry).

### 2026-12-22T05:54Z · Build 9 received (Windows)

- CI-007, spec only: from the Mac trace, the click on the working-tree row was lost (the same race as CI-004: the history was drawn between press and release); the screenshot shows "Nothing selected", the server answered in under a second, no link loop and no read outside. The spec's four clicks on the working-tree row now go through a helper that waits for the history and checks the row is selected; `selectCommit` also waits for the history. Windows: the test ten times in Edge and WebKit for Windows, the whole file once in both.

### 2026-12-22T05:58Z · QA 5 received (Windows)

- CI-007: cause supported by the Mac screenshot and trace (no hang, no read outside the folder; the lost click probable), the helper matches `openWorkingTree` and checks the row's real `aria-selected`; the junction test still proves what it claims. The test ten times in Edge and WebKit for Windows; the whole file once in Edge. No new findings.

### 2026-12-22T06:28Z · CI: Validate run 50985200244 (`c97f060`), clean run 1 of 2 for task 4.2

- macOS: .NET 991/991; browser suite in WebKit 578 passed, 94 skipped, 0 failed, 0 flaky (22.3 min); window and smoke checks passed. Windows: .NET 991/991; 578 passed, 94 skipped, 0 flaky (22.0 min).

### 2026-12-22T07:11Z · CI: Validate run 50990476111 (`739dc11`), clean run 2 of 2; task 4.2 done

- macOS: .NET 991/991; browser suite in WebKit 578 passed, 94 skipped, 0 failed, 0 flaky (23.3 min); window and smoke checks passed. Windows: .NET 991/991; 578 passed, 94 skipped, 0 flaky (20.4 min).
- Task 4.2: runs 50985200244 and 50990476111, in a row, green on both systems, flaky-spec lists empty on the Mac; the Windows runs include the sync stop test. Task 3.4: both runs ran every spec of the earlier probe lists on the hosted Mac, and none needed its retry.
- CI-002 to CI-007 verified by these runs. No finding open.
- PM: no question to the user is needed any more; task 4.2 met as written. Gate B given in advance (merge and release 0.1.2).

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
