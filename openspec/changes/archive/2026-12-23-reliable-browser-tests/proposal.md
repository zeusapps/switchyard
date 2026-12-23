# Proposal

## Why

Some browser tests wait for a moment instead of for a result. They pass on a fast, idle computer and fail on a slow or busy one, so GitHub gives each failed spec a second try, which can hide a real fault. Full local runs also take so much of the user's computer that it is hard to work beside them.

This is step 8d of the [roadmap](../../../../docs/roadmaps/v1.md). The user asked for reliable tests on 2026-12-21, and for quiet local runs on 2026-12-22.

## What Changes

- A new script, `scripts/quiet.ps1`, runs a build or test command at low priority, on at most half of the processors, and one heavy run at a time. The project profile makes it the default for agents.
- Browser specs that depend on speed wait for the result they need. One shared helper opens the working tree. Fixed pauses that guess at speed are replaced.
- The .NET test `A_burst_of_events_gives_one_check_and_one_notice`, which failed once on Windows, is investigated, and fixed if a cause is found.
- A sidebar section or folder that the user collapsed right before a reload or close stays collapsed (CI-012).
- A test shows that the app's own `git status` does not take git's optional lock (QA-042). Reading the code says that it does not already.
- The browser test retry on GitHub and the reporter of flaky specs are removed.

## Non-goals

- No new feature of the app, and no work on the time that the full suite takes.
- Later work that stays out: a clearer display of moved files, the Start menu shortcut that comes back after it was deleted, and the open macOS checklist.
- No change to how tests that open a real window take the focus.

## Capabilities

### New Capabilities
- `local-checks`: how builds and tests run on a computer that a person is using.

### Modified Capabilities
- `repository-sidebar`: a collapse is kept also when the page reloads or the window closes right after it.
- `release-publishing`: Validate runs each browser spec once, with no retry.

## Impact

- `scripts/`, `docs/development.md`, `.agents/profile.md`
- `ui/e2e/`, `ui/playwright.config.ts`
- `ui/src/app/state/with-references.ts`, `ui/src/app/core/repository-service.ts`, `ui/src/app/state/app.store.ts`
- `tests/ZeusApps.Git.Tests/`
- `.github/workflows/validate.yml`
- No new dependency.
