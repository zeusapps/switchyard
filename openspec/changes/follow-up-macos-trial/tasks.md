# Tasks

## 1. Records (PM)

- [x] 1.1 Move the folder of pull request #1 to `openspec/changes/archive/2026-12-19-run-on-macos/` with a proposal recorded afterwards; carry its open findings into this change's ledger as PR1 QA-001 to QA-006.
- [x] 1.2 Add step 7b to `docs/roadmaps/v1.md`; record the user's decision of 2026-12-19 to merge PR #1 as is and follow up.
- [x] 1.3 Update the macOS checklist: fix the links to the PR's reports, and add the items of this change that need a Mac (menu, edit keys, Draft after signing in, script install, fresh restore, the test that failed on macOS).

## 2. Fixes without a behavior choice (developer)

- [x] 2.1 README Status: where the project stands (steps done, Windows daily, macOS tried on a real Mac with Claude Code on 2026-12-19). Remove the `npm ci` workaround once 2.2 holds. Closes PR1 QA-006.
- [x] 2.2 `ui/package-lock.json` covers macOS on Apple silicon without moving any direct dependency's version (design decision 3).
- [x] 2.3 `scripts/build-macos-app.sh`: running check first, copy then replace, Apple silicon only with a clear message, `LSMinimumSystemVersion` from the current .NET 10 supported-OS list (design decision 4). Closes PR1 QA-001, QA-002, QA-003.
- [x] 2.4 Dock icon: free the native string, catch and log a failure so placement always runs (design decision 5). Closes PR1 QA-005.
- [x] 2.5 `DraftRunnerTests`: compare resolved paths (design decision 6). Closes PR1 QA-004.

## 3. Draft after signing in (developer)

- [x] 3.1 Look at the clients again on window focus or visibility while Draft is unavailable for a client reason, at most once in 10 seconds and not during a look (design decision 1). Unit tests.
- [x] 3.2 Browser test with fake clients: sign in while the app runs, the window regains focus, Draft turns on; for Claude Code and for Codex. Edge and WebKit for Windows.
- [x] 3.3 Check in the real window on Windows that the page sees the window regain focus.

## 4. macOS menu (developer)

- [x] 4.1 Find where Photino's macOS app menu and its title come from, and make the app menu read Switchyard with an Edit menu (design decision 2). Build for macOS without warnings. Verified only on a Mac by the tester (built without warnings on Windows; the Mac trial is open on the checklist).

## 5. Acceptance

- [x] 5.1 Release build with 0 warnings, format, .NET and interface suites, the affected browser specs (developer); the full browser suite once, in QA. Map every scenario to evidence, and mark the Mac-only scenarios unverified.
- [x] 5.2 Real window on Windows (QA): smoke test, second start with and without a folder, the raccoon in the title bar and taskbar, Draft after signing in.
- [x] 5.3 Code analysis of the Desktop changes of PR #1 and this change, and of the script.
- [ ] 5.4 Trial package and a short trial script for the user; the Mac items go to the tester.
- [ ] 5.5 After the user's approval, merge into the local `main`. Update step 7b's status in `docs/roadmaps/v1.md` and verify its links.
