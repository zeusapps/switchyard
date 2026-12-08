# Proposal

## Why

Every later step of the [version 1 roadmap](../../../docs/roadmaps/v1.md) needs a window, a backend that can run git, and a safe connection between them. This change delivers step 1. It settles the riskiest technical choice, a window that works on both Windows and macOS, before any feature depends on it.

## What Changes

- A desktop app, Switchyard, that opens a native window with an Angular interface served by its own C# backend.
- A layout with places for repository tabs, sidebar, main view and details panel. They are empty until step 2.
- Light, dark and system themes. The theme, window size and window position are remembered.
- The app finds the installed git and shows its version, or explains what to do when git is missing.
- A local server that only the app's own window can use.
- A build script that produces a self-contained folder to copy to another Windows machine.
- Automatic builds and tests on Windows and macOS, including opening the real window on both.
- The agent roles and OpenSpec delegation workflow from Bell Tower, adapted to this repository, plus a PM role and a delivery loop that follows the roadmap.

## Non-goals

- Opening a repository, the commit graph and refreshing on changes (step 2).
- Any git command other than reading its version (steps 2-9).
- Finding or running Claude Code and Codex (step 6).
- Installer, updates, release signing, and a macOS app bundle (step 12).
- Focusing the running window on a second launch. Step 2 decides this together with opening repositories.

## Capabilities

### New Capabilities

- `app-shell`: the window and its lifetime, layout, theme, remembered preferences and git detection
- `local-server-access`: who may talk to the app's local server
- `development-builds`: producing and running a self-contained build without installing anything

### Modified Capabilities

None.

## Impact

- New .NET solution, Angular project, tests, scripts and CI workflow. There is no existing code to change.
- New dependencies: InfiniFrame 0.62.1 (window), Angular 21, SignalR client, Playwright (tests only).
- Windows needs the WebView2 runtime, which is part of Windows 11.
- CI needs a GitHub repository, which does not exist yet. Creating it needs the user's approval.
