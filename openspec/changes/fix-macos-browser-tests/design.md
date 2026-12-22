# Design

## Context

See proposal.md, "Why". The facts that shape the approach:

- The macOS job of Validate runs the full browser suite in WebKit with 2 workers and one retry (about 25 minutes of a 40-minute job). The browser step has `continue-on-error: true`, and the `macos-logs` artifact keeps the Playwright report and `ui/test-results`, so traces are available for each failing spec.
- Failures known so far. Run 50696648110 (CI-007): 9 failed: all-files (junction clean-up), branch-trial-fixes (checkout menu, push dialog height), code-diff-view (hidden-lines buttons), overlays (two menus), stage-and-commit (focus after a refusal, box height), stage-and-commit-lines (reason for untracked files). Run 50776467120: 7 failed: branch-trial-fixes:263, all-files:175, branches:304, code-diff-view:808, overlays:240 and :499, stage-and-commit-commit:251. 3 flaky: code-diff-view:988, commit-message-drafts:396, raster-image-preview:190. The newest Mac run on `main` (50905121727) gives the current list.
- Locally, all of these specs pass in Edge and in WebKit for Windows. WebKit for Windows is a different build from the Mac's, so only the hosted Mac proves a fix.
- Validate runs on a push to any branch. `workflow_dispatch` starts only workflows that exist on the default branch, so it cannot be used to probe from a change branch before the merge.
- In two runs (50863314610, 50900193335) the macOS job was cancelled after 15 minutes without running a step.
- `SyncEndpointTests.Stopping_the_app_cancels_a_slow_fetch_and_ends_it_promptly_with_cancelled` reads the app's log right after `StopAsync` and expects "ended: cancelled". It failed on the hosted Windows runner in run 50905121727, and once under load in step 10's QA.

## Goals / Non-Goals

**Goals:**
- Every macOS browser spec passes on the hosted Mac without its retry, or is skipped there for a stated reason that applies only to a Mac.
- The Mac browser step blocks Validate.
- Each fix is the smallest one that removes the cause found in the evidence.

**Non-Goals:**
- Load-sensitive specs on Windows and the GitHub retry (step 8d). The Mac keeps the same single retry as Windows until step 8d.
- Faster Mac runs, or a different worker count, unless the evidence shows that the count causes failures.

## Decisions

1. **Evidence first, one spec at a time.** For each failing or flaky spec, the developer reads its trace and screenshot from the newest complete Mac run and records three things: the cause, the class (product bug in WebKit, test that assumes Windows or Edge, or timing) and the fix. No fix goes in without a cause. A spec whose cause cannot be found from the evidence is reported, not guessed at.

2. **Mac probe workflow.** A small workflow runs only the specs listed in a file of the branch (`ui/e2e/mac-probe.txt`) on the hosted Mac, with the same build, the same WebKit install and no retry. It starts on a push to a branch named `mac-probe/<change>`, and Validate ignores those branches. A probe run takes about 15 minutes, against 40 for a full Validate, and it shows a timing problem without the retry hiding it. It stays in the repository for later Mac work (steps 8d and 13), documented in `docs/development.md`. Alternative rejected: a manual `workflow_dispatch` input, because it cannot run before the merge. Also rejected: probing through full Validate pushes alone, because they are slow and the retry masks flaky specs.

3. **Skipping on macOS (user decision B).** A spec may be skipped on macOS only when it tests something that cannot happen on a Mac, such as a Windows directory junction. The skip uses Playwright's `test.skip` with the reason, as `measure-graph.spec.ts` already does, and the change lists each skip. If the Mac has a real counterpart (for example a symbolic link), the spec covers that counterpart instead of being skipped. A real WebKit difference is never skipped: the interface is fixed, or the spec is made to accept a platform difference that the user would not notice (such as a sub-pixel height). The design records each such case.

4. **Product fixes.** A spec that shows a real bug in WebKit on a Mac (for example a menu that does not open, a box of the wrong height, or focus lost after a refusal) is fixed in `ui/src`. It is checked in Edge and in WebKit for Windows locally, and on the hosted Mac through the probe. When such a fix changes behavior that a spec describes, the PM adds that capability's delta to this change before the fix is built.

5. **Timing fixes.** A flaky spec waits for the condition that it needs (as the fixes of CI-008 to CI-011 did), never for a fixed time.

6. **The sync stop test.** The test first finds out whether "ended: cancelled" is written after `StopAsync` returns. If so, the test waits for that log line within the test's hang limit, with no wall-clock budget. If the operation can still be running after the app has stopped, that is a product fault, and the fix goes in the sync code.

7. **Blocking again.** Remove `continue-on-error` from the macOS browser step, and simplify the upload condition so that it no longer refers to the step's own outcome (the upload still runs on failure and when there are flaky specs). The Mac keeps `SWITCHYARD_E2E_RETRIES: '1'`, as Windows does, until step 8d.

8. **Profile (ANALYSIS-002).** The macOS platform checks in `.agents/profile.md` name the checks that really run: restore, build, .NET tests, interface unit tests, browser tests in WebKit, smoke test, window check and second launch. The profile says that this evidence comes from Validate on a hosted Mac, and that a real Mac trial comes only from the tester.

## Risks / Trade-offs

- [The hosted Mac's WebKit differs from both WebKit for Windows and the real app's webview] → A green probe and Validate prove the hosted Mac only. The tester's checklist keeps the real-Mac items, as before.
- [A cause cannot be found without a real Mac] → The developer reports it with the evidence. The PM brings it to the user (keep the spec reported-only, or ask the tester), and does not invent a fix.
- [The macOS job is cancelled before it starts, as in two runs] → The developer looks at the runs' data. If the cause is in the workflow (for example `concurrency` cancelling a run when the next push arrives), the developer reports it. A hosted runner shortage is not ours to fix: re-run then, and note it.
- [Blocking on the Mac makes every merge depend on a slower, scarcer runner] → Accepted by the user: this is the goal of the step.
- [Probe branches on GitHub] → The PM deletes each probe branch when the change closes.

## Migration Plan

Merge as usual after two green Validate runs in a row on the change branch, both with the blocking Mac step and no flaky Mac spec. Roll back by adding `continue-on-error` again, which needs a user decision recorded in the roadmap.
