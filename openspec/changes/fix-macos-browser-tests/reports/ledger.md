Ledger format: 1

# Ledger: fix-macos-browser-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-21T22:08Z
- Stage: 2. Build: group 1 handed off; first probe and Validate on GitHub; group 2 (diagnosis) running
- Target: base `e803b47`, `head=a510a9e files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc`
- Waiting for the user: nothing
- Next: group 2 (diagnosis, read-only) runs beside group 1; then group 3 (fixes)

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

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code 2.1.354 / claude-sonnet-5-5 | none | Tasks 1.1-1.2 | `e803b47`, `files=0 diff=e3b0c44298fc` | 2026-12-21T22:08Z | 2026-12-21T22:31Z | handed off | inline handoff; target `head=a510a9e files=5 diff=587d1892f5fc untracked=2/ac03e9833c42` (PM re-ran it, matches) | none |
| Diagnosis 1 | Developer | Claude Code 2.1.354 / role default | none | Tasks 2.1-2.2, read-only (no file writes, no test runs, beside Build 1) | `e803b47`, `macos-logs` of run 50905121727 | 2026-12-21T22:20Z | | running | inline handoff | none |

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
