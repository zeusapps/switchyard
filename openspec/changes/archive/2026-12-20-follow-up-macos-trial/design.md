# Design

## Context

Pull request #1 was built and tried on a Mac (macOS 26, Apple silicon) and reviewed only by QA, on the Mac. Its open findings, numbered in its own ledger, are PR1 QA-001 to QA-006 here. The trial's open items are in the [macOS checklist](../../../../docs/roadmaps/macos-checklist.md). No Mac is available to the PM or the specialists: everything that only a Mac shows goes to the tester's checklist and stays unverified until the tester reports it.

## Decisions

1. **Look at the clients again when the user returns to the window.** While the loaded client status leaves Draft unavailable for a client reason (none installed, or the chosen one signed out), the interface asks the server for a fresh look when the window gains focus or becomes visible again, at most once every 10 seconds, and not while a look is running. The usual path is: the user reads "Sign in to Claude Code by running claude in a terminal", goes to the terminal, signs in and comes back. A look starts each client's own check, so the app does not look on a timer or while Draft is already available. The server already looks again when a draft starts; that stays. The rule is shared by both clients. Alternative rejected: a Check again button, which asks the user to do what the app can see.
2. **macOS menu through the Objective-C runtime, in the window host.** The developer first reads Photino.NET 4.0.16's native macOS code to find where the app menu and its title come from. The fix lives in the Desktop project, next to `WindowActivation`, behind `[SupportedOSPlatform("macos")]`, and runs once the window exists. The app menu's items read Switchyard (About, Hide, Quit), and an Edit menu holds Undo, Redo, Cut, Copy, Paste and Select All with their usual keys, so that copying and pasting in text boxes keep working. If the cause turns out to be the process name and the bundle's `CFBundleName` already fixes it for the installed app, the script is the fix and no code is added. Verified only by the tester on a Mac.
3. **Lock file for every platform.** The lock file gains the optional packages for macOS that npm left out when it was written on Windows, without changing the version of any direct dependency. Checked on Windows by resolving the install for `darwin` and `arm64` from the lock file alone, and by a normal `npm ci` on Windows. If npm cannot do that without moving other versions, the developer stops and reports the choice.
4. **Build script.** With `--install`, the running check comes first, before any build step. The new bundle is copied next to the installed one under a temporary name and then put in its place, so a failed copy leaves the old app. On a Mac that is not Apple silicon the script stops with one line saying that only Apple silicon is built until step 13 (the project restores only `win-x64` and `osx-arm64`). `LSMinimumSystemVersion` is the oldest macOS that .NET 10 supports, from Microsoft's current supported-OS list.
5. **Dock icon.** The UTF-8 string passed to the Objective-C runtime is freed. Setting the icon is caught and logged, so that window placement always runs.
6. **Test path on macOS.** The test compares paths after resolving links on both sides, which leaves Windows unchanged.

## Risks

- The window focus event in the desktop window. The window host may not deliver `focus` to the page in the same way on both systems; `visibilitychange` covers a minimized window. The developer checks it in the real window on Windows; on a Mac it is a checklist item.
- A native menu change could break the edit keys on a Mac. The Edit menu is built with the standard selectors so that the first responder handles them; the tester checks Cmd+C, Cmd+V and Cmd+Z in the commit message box.

## Testing

- Unit tests for the re-check rule (focus while unavailable, no look while available or running, at most once in 10 seconds) and a browser test where a fake client signs in while the app runs and Draft turns on after the window regains focus, for Claude Code and Codex.
- On Windows in a real window (QA): Release build, smoke test, a second start brings the window forward and hands over a folder, the taskbar and title bar show the raccoon.
- `npm ci` on Windows and the macOS resolution of decision 3.
- `bash -n` on the script, and `shellcheck` where it is available.
- Not verifiable here: the menu, the Dock icon, the script's run, and the focus event on a Mac. They go to the tester's checklist.
