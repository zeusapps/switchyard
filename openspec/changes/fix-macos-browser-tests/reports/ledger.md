Ledger format: 1

# Ledger: fix-macos-browser-tests

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-21T22:04Z
- Stage: Gate A: planning files complete and valid (`openspec validate --strict`), brief written
- Target: none yet (base `e803b47`)
- Waiting for the user: approval of the change, and whether the push permission for diagnosis (decision A) also covers the probe branch `mac-probe/fix-macos-browser-tests`
- Next: group 1 (Mac probe and the sync stop test) with the developer

## Current orchestrator

- Client / version: Claude Code 2.1.354
- Session identity: Claude Code main session of 2026-12-21 (PM)
- Since (UTC): 2026-12-21T21:55Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-21T22:00Z | Approved the draft plan for step 8b ("Start the plan") with the recommended answers: A, the PM may push `change/fix-macos-browser-tests` as often as the Mac runs need, without asking each time (merge still waits for gate B); B, Mac-only skips only for what cannot happen on a Mac, with a reason; C, the Windows sync stop test that turned `main` red is fixed in this step; D, QA-121 and QA-162 move to step 8d | Planning of the OpenSpec change |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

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
