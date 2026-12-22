# Proposal

## Why

An installed Switchyard and a development build share one data folder, so they share tabs and settings, and only one of them can have a window. Starting the installed app while a development build runs only brings the development build forward, which never offers updates. Nothing in the title or the taskbar tells the two apart. The user met this in daily use on 2026-12-22.

This is step 8e of the [roadmap](../../../../docs/roadmaps/v1.md).

## What Changes

- Only a build made as a release, running from an installation, counts as a release. Every other build is a development build: a build or source folder, the development build command, a package made with `-AllowDirty`, a trial-feed package, and the Mac app built from source.
- A development build uses its own data folder by default, `ZeusApps.Git.Development` beside the installed app's folder. It starts empty. `--data-dir` still chooses another folder.
- Because the app allows one window per data folder, the installed app and a development build run side by side.
- A development build's window title is "Switchyard (development build)", and its icon is the raccoon with a colored badge, in the window, the taskbar, the program file and the Dock.
- The status bar says "development build" for all of them, packages included.
- A package made with `-AllowDirty` no longer checks for updates or adds a shortcut to the user's Start menu. A trial-feed package still tries updates from its own feed.
- The installed app keeps its folder, tabs, settings, title and icon.

## Non-goals

- Copying tabs or settings from the installed app to a development build.
- A separate folder for each development build: they share one, and one window. Trials keep using `--data-dir`.
- Changing or removing the user's existing Start menu shortcuts.
- A different icon inside the page (the top bar); the status bar already names a development build.
- Reliable browser tests (step 8d), worktrees (step 9), and a packaged and self-updating Mac app (step 13).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `development-builds`: which builds count as development builds, their own data folder and window, their marker, and the updates and shortcut rule for packages.

## Impact

- `src/ZeusApps.Git.Core` (build identity, data folder), `src/ZeusApps.Git.Desktop` (startup, title, icons), `src/ZeusApps.Git.Launcher` (icon), `src/ZeusApps.Git.Server` (app information), `Directory.Build.props`.
- `ui/`: the page title and the status bar's hover text.
- `scripts/package.ps1`, `scripts/smoke-package.ps1`, `scripts/build-macos-app.sh`.
- `docs/installation.md`, `docs/development.md`, `docs/architecture.md`, the macOS checklist.
- No new dependency. Released versions and their update path do not change.
