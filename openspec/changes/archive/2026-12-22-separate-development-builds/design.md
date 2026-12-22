# Design

## Context

See proposal.md for the motivation. Today `Installation.Detect` is the only test: a copy in the installation layout is a release, anything else a development build. That is wrong for trial packages, which have the same layout. The version stamp cannot decide it either: `-AllowDirty` on a clean tree leaves no "modified" mark. The program file's icon is fixed at compile time, before any layout exists.

`SingleInstance` names its pipe after the data folder, so a separate folder already gives a separate window.

## Goals / Non-Goals

**Goals:**
- One fact, set at build time, decides what a build is. A build that nobody marked is a development build.
- The update path of released versions stays as it is.

**Non-Goals:**
- A setting of the user, or a command line option, for the kind of build.

## Decisions

### 1. The packaging command marks a release at build time

`scripts/package.ps1` passes the MSBuild property `SwitchyardRelease=true` to both publishes, only without `-AllowDirty`, `-TrialFeed` and `-TrialKey`. `Directory.Build.props` turns it into assembly metadata for every project. `AppInfo`, or a small type beside it in Core, reads it once.

- A copy is a **release** when the mark is present and `Installation.Detect` finds the installation. Otherwise it is a **development build**.
- Alternative: mark development packages instead. A forgotten mark would then let a trial open the user's real data. With the chosen direction a forgotten mark makes a release that uses the wrong folder and never updates, so `smoke-package.ps1` must catch it (decision 5).
- The metadata is on every project because MSBuild does not recompile when only the icon path changes: both icon files are older than the output. The changed assembly information forces it. The build check in the tasks switches the property both ways in one output folder.

### 2. What follows from the kind

| | Release | Development build | Trial-feed package |
| --- | --- | --- | --- |
| Default data folder | `ZeusApps.Git` | `ZeusApps.Git.Development` | `ZeusApps.Git.Development` |
| Title and icon | normal | marked | marked |
| Update checks | official feed | none | its own feed |
| Shortcut in the user's Start menu | first start | none | none |
| Start marker for the launcher | yes | yes, when in an installation | yes |

- The start marker depends on the layout alone, because the launcher needs it from every version it starts.
- `Program` keeps the detected installation for the marker, and gives it to the server (`LocalServerOptions.Release`) only for a release or a trial-feed package. The server then already answers "Development builds do not update".
- `--start-menu <folder>` still writes the shortcut into the given folder for any packaged build, since tests and trials use it. Without it, only a release writes one.
- `DataFolder.DefaultPath` takes the kind. Nothing is copied or moved.

### 3. Title

The title comes from one place in Core: the display name, plus " (development build)". The window host uses it, and `/api/info` returns it for `document.title`, so the two agree. `AppInfo.DisplayName` stays "Switchyard" for messages, menus and the shortcut.

`/api/info` reports `development` by kind, so packages say "development build" in the status bar as well. The hover text changes, because "does not check for updates" is not true of a trial-feed package.

### 4. Icon

- New files `switchyard-dev.ico` (16, 24, 32, 48, 64 and 256 pixels, as today) and `switchyard-dev.png` (256), beside the current ones and made from the same drawing.
- The badge is a filled violet disc (`#7C3AED`) with a white ring in the bottom right corner, about 42% of the icon's width. Violet stands apart from the orange background and the blue cap. From 48 pixels up it holds a white "D"; below that it is the plain disc.
- `ApplicationIcon` of the app and the launcher depends on `SwitchyardRelease`. The window and the Dock icon follow the kind at run time, so both files ship with every build.
- `build-macos-app.sh` makes its bundle icon from the development drawing. The bundle keeps its name and identifier.

### 5. The package smoke test checks the kind

`smoke-package.ps1` takes the kind it expects, release by default, and compares it with the kind that the app writes in its first log line. Validate runs it with the default, so a release without the mark fails before it can be published.

### 6. No toast registration for a development build

The window library registers the app for toast notifications when it creates the window: it sets the process's application user model ID from the title, and creates or changes a shortcut of that name in the user's Start menu. Windows then takes the taskbar icon from that shortcut. Found in the user's trial, where an older shortcut named "Switchyard (development build)" exists.

- The app shows no notifications, so a development build turns this registration off. Without an ID of its own, Windows identifies the window by its program file and shows the window's icon.
- A release keeps the registration unchanged: its ID "Switchyard" connects the window, which runs from `versions/<version>/`, with the shortcut and a pinned button that point at the launcher.

## Risks / Trade-offs

- [A published release without the mark would open an empty folder and never update] → the check in decision 5 blocks it in Validate and in the release job's package.
- [A development build that the user used daily seems to have lost its tabs] → they are still in the installed app's folder; `docs/installation.md` and the trial script say so.
- [Windows may show a cached icon for a rebuilt program file] → the window and taskbar icon come from the running app; the trial script mentions the cache.
- [Two development builds still share one window] → accepted; the assignments and trials already pass `--data-dir`.
- [No trial on a real Mac] → the policy is covered by tests on both systems in Validate, and the Dock and bundle icons go on the macOS checklist.

## Migration Plan

Nothing to migrate. No release is needed for the user to benefit: the installed 0.1.2 already uses `ZeusApps.Git`, and development builds from this change on leave it alone. A build made before this change still uses the shared folder.
