# Installing Switchyard (Windows)

## Install

1. Download `switchyard-VERSION-win-x64.zip` and its `.sha256` file from the [releases page](https://github.com/zeusapps/switchyard/releases). Optional: compare `Get-FileHash -Algorithm SHA256 <zip>` with the `.sha256` file.
2. Extract the whole ZIP into a folder that you can write to, for example `%LOCALAPPDATA%\Programs\Switchyard`. Keep it there: updates are installed inside it.
3. Start `switchyard.exe` in that folder. Do not start the files under `versions\` directly.

The window needs the WebView2 runtime, which comes with Windows 11. Nothing else is needed on the computer: no .NET, no Node.js, no administrator rights.

The first start adds a "Switchyard" shortcut to your Start menu that points at `switchyard.exe`. It is added once. If you delete it, it stays deleted, and a shortcut of that name that already exists is never replaced.

### Windows may warn once

The release is not signed with a code-signing certificate. Windows SmartScreen may say "Windows protected your PC" for a downloaded file. Choose More info, then Run anyway. To avoid the question, open the ZIP's properties before extracting it and tick Unblock. Updates that Switchyard downloads itself carry no download mark, so they do not ask again. A company policy that blocks unsigned programs also blocks Switchyard; that case is untested.

## Your data

Preferences, open tabs and logs are in `%LOCALAPPDATA%\ZeusApps.Git`, not in the install folder. Every installed release uses this folder, so tabs and settings carry over when you update or extract a release somewhere else.

A development build uses a folder of its own, `%LOCALAPPDATA%\ZeusApps.Git.Development` (on a Mac, `~/Library/Application Support/ZeusApps.Git.Development`), which starts empty. It never reads or changes the installed release's folder. `--data-dir <folder>` chooses another folder for any copy.

## Updates

An installed copy asks the release feed on GitHub for the newest stable release at most once a day, and when you choose Check for updates in the command panel (Ctrl+P). It sends only the name and version of the app: no repository data, paths or preferences. Turn the daily check off with "Check for updates automatically" in the update panel, or with the command "Turn automatic update checks off". Check for updates still works when it is off.

When a trusted newer version exists, the status bar says "Update VERSION available". Choose it to see the release notes and Install update. Nothing is installed without your choice.

- The download is checked against the hash in the signed release description, and every file against the description's list. A damaged download is removed and nothing changes.
- After a verified install you choose Restart now, or leave it: the next start opens the new version.
- Restart now closes the window and opens the new version with the same tabs. It is unavailable while a push, a pull or another write runs, and says to wait. If you have typed a commit message that is not committed, it asks first, names the repository and tells you that the message will be lost.
- Only a release whose description is signed with the key built into the running version, whose files are at the official release address, and that is a stable newer version is offered. Otherwise a check you asked for says why: not trusted, up to date, or the feed could not be reached.

### If a new version does not start

The launcher gives the new version 60 seconds to show its window. If it exits or does not show it, the previous version is selected again and started, and its status bar says "Update to VERSION failed and was undone". The installation keeps the selected version and the one before it.

If the launcher itself cannot start anything, it shows a message and writes `launcher-error.txt` beside `switchyard.exe`. The launcher never updates itself; a release that needs a new launcher says so in its notes, and you then extract that ZIP over the install folder with Switchyard closed.

## Moving from a development folder

If you have been running a folder from `scripts/build.ps1` or the build output:

1. Close that Switchyard.
2. Extract the release ZIP into the install folder and start it.
3. To go back, start the old folder again.

A build folder made before development builds had their own data folder used the installed release's folder, so the tabs and preferences you had are still there for the release. A newer development build starts with its own, empty folder.

## Development builds and trial packages

Only a package made by `scripts/package.ps1` without `-AllowDirty` and `-TrialFeed`, running from its installation, is a release. Every other copy is a development build: a build or source folder, a folder from `scripts/build.ps1`, the Mac app built from source, a package made with `-AllowDirty` and a trial-feed package.

A development build:

- has the window title "Switchyard (development build)" and the icon with a violet badge, and says "development build" in the status bar;
- uses its own data folder (see "Your data"), so it runs beside the installed Switchyard, each with its own window, tabs and settings;
- never checks for updates, and says "Development builds do not update." when you choose Check for updates. The one exception is a trial-feed package, which looks for updates at its own feed only;
- adds no shortcut to your Start menu. A package writes one into the folder given with `--start-menu`.

All development builds share one data folder, and the app allows one running window per data folder: starting a second development build hands its folder to the window that runs. Pass `--data-dir` with a disposable folder to try two at once, or to keep a trial away from your development data.
