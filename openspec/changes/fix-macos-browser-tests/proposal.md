# Proposal

Roadmap step 8b, `fix-macos-browser-tests`, in [docs/roadmaps/v1.md](../../../docs/roadmaps/v1.md).

## Why

Since Validate came back on (2026-12-21), the browser tests of steps 5a to 10 fail in WebKit on GitHub's hosted Mac: 9 in the first run, and 7 failed plus 3 flaky in the last complete one. By the user's decision of 2026-12-21, the macOS browser tests report without blocking, so a merge or a release can go out with a red Mac. The user wants it resolved for good: the Mac must block again, the same way Windows does. Also, `main` is red on Windows after step 8g, from one .NET test that depends on timing. This step's own merge needs a green Validate, so it fixes that test too (user decision of 2026-12-21).

## What Changes

- Diagnose each failing or flaky macOS browser spec from the run's evidence (traces, screenshots, logs). Classify it as a product bug in WebKit, a test that assumes Windows or Edge, or a timing problem.
- Fix the product bugs in the interface. Make the tests work on both systems. Make timing-dependent specs wait for the real condition. A spec may be skipped on macOS only when it tests something that cannot happen on a Mac (such as directory junctions). The skip carries a written reason and a checklist item.
- Fix the Windows .NET test `SyncEndpointTests.Stopping_the_app_cancels_a_slow_fetch_and_ends_it_promptly_with_cancelled` so that it no longer depends on timing.
- Add a probe workflow that runs only named browser specs on the hosted Mac, for diagnosis without a full Validate.
- Make the macOS browser step of Validate blocking again. **BREAKING** for merges and releases: a red Mac now stops them.
- Profile: the macOS check names map to real checks, and the profile says that macOS evidence comes from Validate (ANALYSIS-002 of step 8f).
- macOS checklist: the open items of steps 8, 10 and 8g, so that the tester can run one round.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-publishing`: "Validate on every push" is replaced by "Validate on both systems". In it, a failing macOS browser test fails Validate, a Mac-only skip states its reason, and Mac probe branches run only the probe. "Publishing from a tag" drops its note about the reporting-only exception.

- `context-menus`: "No generic browser menu" gains a scenario. On a Mac, a right click that selects the word under the pointer still opens the item's own menu (found by the diagnosis: tab names).

Product fixes found during diagnosis may change the behavior of an interface capability. Each one is added to this change as a delta of that capability before it is built.

## Impact

- `ui/e2e/*.spec.ts` and their helpers; `ui/src` where a spec shows a real WebKit bug.
- `tests/ZeusApps.Git.Tests/SyncEndpointTests.cs`, and the sync code only if the test shows a real fault.
- `.github/workflows/validate.yml`, a new probe workflow, `docs/releases.md`, `docs/development.md`.
- `.agents/profile.md`, `docs/roadmaps/macos-checklist.md`, `docs/roadmaps/v1.md`.

## Non-goals

- Browser tests that pass on a loaded 4-core Windows machine without the GitHub retry, and dropping that retry: step 8d `reliable-browser-tests`. Deferred findings QA-121 and QA-162 move there (user decision of 2026-12-21).
- The macOS app bundle and its updates: step 13 `package-and-update`.
- A trial on a real Mac: milestone C. The tester's checklist round is prepared here but does not hold the step.
- README pictures (step 8c) and separate development builds (step 8e).
