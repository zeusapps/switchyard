# Proposal

## Why

The macOS tester ran the first trial on a real Mac on 2026-12-19 and sent pull request #1, which fixed a crash on a second start, set the Dock icon and added a script that builds the app on a Mac. The user merged it as is and asked the PM on 2026-12-19 to correct everything it left open as a follow-up: what did not meet the project's standards, the findings of its own QA review, and the problems the trial found. This is step 7b of the [roadmap](../../../docs/roadmaps/v1.md). The merged work is recorded in [`2026-12-19-run-on-macos`](../archive/2026-12-19-run-on-macos/proposal.md).

## What Changes

- **Windows after PR #1.** The PR moved how the Windows icon is set and how the window comes to the front, and was not run on Windows. Both are checked here in a real window.
- **Draft turns on after signing in.** Today a client that was signed out when the app looked stays unavailable until the app restarts. The app looks again when the user comes back to the window.
- **macOS app menu.** The app menu reads "Quit switchyard" in lower case and the edit items sit in it, with no Edit menu. The menu names Switchyard and has an Edit menu, as Mac apps do.
- **Restore on a Mac.** `npm ci` fails on a Mac because `ui/package-lock.json` lacks packages for macOS. The lock file covers macOS, and the README's workaround goes.
- **macOS build script.** It refuses `--install` while the app runs before it builds, keeps the installed app when the copy fails, refuses an Intel Mac with a clear message, and names the oldest macOS that .NET 10 supports.
- **Dock icon call.** It frees its native string, and a failure to set the icon never stops the window from being placed.
- **A .NET test fails on macOS** because `/var` is a link to `/private/var`; it compares resolved paths.
- **README Status** says where the project stands: steps done, Windows daily, macOS tried on a real Mac.
- **Records.** The PR's folder moves to the archive, the macOS checklist gets the items this change needs a Mac for, and the PR's open findings continue in this change's ledger.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `commit-message-drafts`: Finding the clients gains a new look when the user returns to the window.
- `app-shell`: App icon gains the Dock on macOS; a new requirement for the macOS menu bar.
- `development-builds`: a new requirement for the local macOS app and for restoring on a Mac.

## Non-goals

- Packaging, notarization, updates and a universal or Intel build: step 13.
- An icon drawn at 512 and 1024 pixels for Retina screens.
- Codex, nvm and fish on a Mac: they need a Mac where they are installed, and stay on the checklist.
- Branches, remotes and stashes (step 8).
- Turning GitHub builds back on.

## Impact

- `src/ZeusApps.Git.Desktop` (`PhotinoWindowHost.cs`, `WindowActivation.cs`, possibly a small macOS menu adapter).
- `ui/src/app/state/with-drafts.ts` and the commit box, with unit and browser tests.
- `ui/package-lock.json`.
- `scripts/build-macos-app.sh`, `README.md`, `docs/development.md`.
- `tests/ZeusApps.Git.Tests/DraftRunnerTests.cs`.
- `docs/roadmaps/v1.md`, `docs/roadmaps/macos-checklist.md` (PM).
