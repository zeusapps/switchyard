# Tasks

## 1. Mac probe and the sync stop test

- [x] 1.1 Add the Mac probe workflow (design decision 2). On a push to `mac-probe/**` it runs only the specs listed in `ui/e2e/mac-probe.txt` on the hosted Mac, with the build and WebKit install of Validate's macOS job, `SWITCHYARD_E2E_RETRIES` unset, and the same log upload. Validate does not run for `mac-probe/**`. A file that is missing or empty fails the probe with a clear message. Document it in `docs/development.md`. Verify: actionlint, or a reading against GitHub's current workflow-syntax documentation for the branch filters, recorded. The first probe run on GitHub, started by the PM, runs exactly the listed specs.
- [x] 1.2 Make `SyncEndpointTests.Stopping_the_app_cancels_a_slow_fetch_and_ends_it_promptly_with_cancelled` independent of timing (design decision 6). If the operation can still run after the app has stopped, fix the sync code instead. Verify: the test passes 20 times in a row while the machine is loaded with another test run, and it still fails when the product's cancel on stop is removed in a temporary copy.

## 2. Diagnosis of the macOS failures

- [x] 2.1 From the `macos-logs` artifact of the newest complete Mac run, which the PM downloads and names, record for each failing or flaky spec: the cause seen in the trace, screenshot or log; the class (product bug in WebKit, test that assumes Windows or Edge, or timing); and the proposed fix. Also check the earlier lists in design.md "Context" for specs that no longer fail. Verify: the handoff has one entry for every spec on both lists, each with its evidence file, or "cause not found" with what was looked at.
- [x] 2.2 Look at the two macOS jobs that were cancelled after 15 minutes without a step (runs 50863314610 and 50900193335). Report whether the workflow caused it. Verify: the handoff names the cause, or says that the run data does not show one.

## 3. Fixes

- [x] 3.1 Fix each spec whose class is "test" or "timing": make it hold on both systems, or wait for the real condition (design decisions 1 and 5). Verify: each changed spec passes in Edge and in WebKit for Windows with `--repeat-each 5`. A temporary break of the behavior it guards still fails it. The probe on the hosted Mac passes it with no retry.
- [x] 3.2 Fix each product bug in WebKit in `ui/src` (design decision 4), after the PM has added the affected capability's delta to this change. Verify: the spec that showed it passes in Edge and in WebKit for Windows, the specs of the changed views pass in both, and the probe on the hosted Mac passes them with no retry.
- [x] 3.3 Skip on macOS only the specs that test something that cannot happen on a Mac (design decision 3), each with `test.skip` and its reason. Cover the Mac counterpart where one exists. Verify: the probe's report shows the skip with its reason. Each skip is listed in the handoff.
- [x] 3.4 Probe all specs of the earlier lists together on the hosted Mac with no retry. Verify: the probe run is green with no failed spec. The PM records the run ID.

## 4. Blocking again

- [x] 4.1 Remove `continue-on-error` from the macOS browser step of `.github/workflows/validate.yml`. Drop the comment about step 8b, and set the upload condition so that it still uploads on failure and when there are flaky specs (design decision 7). Update `docs/releases.md` and `docs/development.md` where they say that the Mac browser tests do not block. Verify: actionlint, or a reading against GitHub's current documentation; no text in `docs/` or `.github/` still says that the Mac browser tests do not block.
- [x] 4.2 Two full Validate runs in a row on the change branch are green on Windows and macOS, with the blocking Mac step and no flaky Mac spec. The Windows run includes the sync stop test of task 1.2. Verify: the PM records both run IDs and their flaky-spec lists, which are empty on the Mac.

## 5. Records

- [x] 5.1 Profile (ANALYSIS-002 of step 8f, design decision 8): the macOS checks in `.agents/profile.md` name the checks that really run, and the profile says that their evidence comes from Validate on a hosted Mac. Verify: each named macOS check matches a step of Validate's macOS job.
- [x] 5.2 macOS checklist: add the open Mac items of steps 8, 10 and 8g that are not on it yet, and each Mac-only skip from task 3.3. Change the step 8a note that the browser tests report without blocking. Verify: every step whose completion note says "The macOS check is open" has its items on the checklist.
- [x] 5.3 Roadmap: mark the user's decision of 2026-12-21 (Mac browser tests report without blocking) as ended by step 8b. Name QA-121 and QA-162 under step 8d, and set step 8b's status in `docs/roadmaps/v1.md`. Verify: `docs/roadmaps/v1.md` shows step 8b done with the date, and step 8d names both findings.

## Workflow follow-up

- Delete the `mac-probe/fix-macos-browser-tests` branch on GitHub when the change closes.
- Archive the change after the merge, with its specs synced.
