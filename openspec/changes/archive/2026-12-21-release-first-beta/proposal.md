# Proposal

## Why

The user cancelled the GitKraken subscription on 2026-12-20, so Switchyard is now their daily git client. Today it reaches them only as a development folder that the PM builds by hand, and a newer build means copying a folder again. The user needs a release they install once and that then updates itself, as Bell Tower does. GitHub builds the releases, which costs nothing only when the repository is public, and the update check reads GitHub's public release feed. So the repository goes public in the same change, under the license the user chose.

This change delivers step 8a of [the roadmap](../../../docs/roadmaps/v1.md) ("First beta release moved forward"). It takes the Windows release, the updates and the license texts out of step 13 and comes before step 9.

## What Changes

- **Public repository.** The repository is released under PolyForm Noncommercial 1.0.0, with the README saying how to ask for a commercial license. The history is scanned again for secrets and personal details, and the switch waits for the macOS tester's consent (his e-mail address in the history, and his code under the license). Then `main` is pushed, the repository is made public, and Validate runs again on Windows and macOS for every push.
- **Versioned releases.** A version tag `vMAJOR.MINOR.PATCH` runs Validate and publishes the exact package it checked on GitHub Releases: a ZIP, its SHA-256 file, a release description listing every file with its hash, and the description's signature. The signing key lives only in a protected GitHub environment. The first release is 0.1.0, called a beta in its notes.
- **Licenses in the package.** The package carries the app's license and the license texts of everything it ships: the .NET runtime and NuGet packages, the interface's npm packages, the Material Icon Theme and the WebView2 loader. Packaging fails if one is missing.
- **Install once.** The user extracts the ZIP into a folder they can write to, for example `%LOCALAPPDATA%\Programs\Switchyard`, and starts `switchyard.exe` there. It is a small launcher that starts the selected version from `versions\<version>\`. The first start adds a Start menu shortcut. Preferences, open tabs and the window position stay in the existing data folder, so they carry over from the development builds.
- **Updates as in Bell Tower.** An installed release checks the official release feed at most once a day and when the user chooses Check for updates. It trusts only a description signed with the key built into the running version. When a newer version exists, the status bar says so. Install update downloads it, verifies the hash, the signature and every file, unpacks it beside the running version, and offers Restart now or "at the next start". Nothing installs without the user's word. Automatic checks can be turned off.
- **Fallback.** If a new version does not start, the launcher starts the previous one again and the app says that the update failed. The installation keeps the selected version and the one before it, and removes older ones.
- **Development builds stay as they are.** `build.ps1` folders and trial packages never check for updates and say that they are development builds.

## Capabilities

### New Capabilities

- `release-publishing`: the license, the release package and its contents, the tag-to-release workflow, the signature, and Validate on a public repository.
- `app-updates`: the installed layout and launcher, the Start menu shortcut, checking for, installing and switching to a newer version, falling back to the previous one, and the settings and notices the user sees.

### Modified Capabilities

- `development-builds`: a development build or trial package says that it is one, and never checks for updates or adds a shortcut.

## Non-goals

- The macOS app bundle, its notarization and its updates stay in step 13. The tester keeps building from source.
- An installer (MSI or MSIX), code signing of the executables, and an uninstaller. Windows SmartScreen asks once about the unsigned download, and the install guide says so.
- Prerelease or beta channels beside the stable feed, downgrades from the interface, and installing a package from a file.
- Worktrees (step 9), the keyboard key map (step 10a), the conflict view (step 11), comments (step 12) and the rest of step 13.

## Impact

- New: a launcher project (`src/ZeusApps.Git.Launcher`), installation and update code in Core, update endpoints in the server, an update notice and settings in the interface, `scripts/package.ps1`, `scripts/new-release-key.ps1`, `.github/workflows/release.yml`, `LICENSE`, `docs/releases.md` and an install guide.
- Changed: `validate.yml` (called by the release workflow, builds and uploads the package), `build.ps1` (marks development builds), the status bar, the command panel, the README.
- Outside the code, done by the user or by the PM with the user's word: the tester's consent, the push of `main`, the visibility switch, turning Validate on again, the `release` environment and its signing-key secret, and the `v0.1.0` tag.
- The working rules of 2026-12-16 end: gate B waits for a green Validate on Windows and macOS again.
