# Design

## Context

- `scripts/build.ps1` publishes `src/ZeusApps.Git.Desktop` self-contained for win-x64 into one folder and zips it. The version is `Version` in `Directory.Build.props` (0.1.0) plus the commit and "modified". The status bar shows it.
- Preferences, open tabs, logs and the WebView2 data already live in the data folder (`%LOCALAPPDATA%\ZeusApps.Git`), not beside the executable, so a new version folder starts with the user's state.
- A second start hands its folder to the running window over a pipe named after the data folder.
- Validate (`.github/workflows/validate.yml`) runs on every push on Windows and macOS. It has been turned off on GitHub since 2026-12-16 because the private repository's minutes ran out.
- Bell Tower already does all of this for a tray app: a root launcher, `versions/<version>/`, a `current.json` selection, a signed `release.json`, a daily check against GitHub's `releases/latest`, and a transaction that falls back to the previous version. Its update code is about 1,000 lines, and much of it serves its hook ingress, its VS Code bridge and its CLI, which Switchyard does not have.

## Goals / Non-Goals

**Goals:**

- Adapt Bell Tower's distribution by copying (shared decision 10), keeping its file names, formats and checks wherever they fit, so that both apps release the same way.
- Keep the update path small enough to test fully with a fake feed and fake packages.

**Non-Goals:**

- Bell Tower's CLI (`update --from`, `use`), development version numbers and installed dev builds, and per-process leases beyond what cleanup needs.
- Any change to the data folder or its formats.

## Decisions

### 1. Layout: Bell Tower's, with a GUI launcher

The install folder holds `switchyard.exe` (launcher), `installation.json` (layout 1), `current.json` (`version`, `previous`, `pending`), `versions/<version>/` and `licenses/`. The launcher is a new project, `ZeusApps.Git.Launcher`, published as a self-contained single file. It is a windowed program (`WinExe`), so no console flashes. It references only a small `Distribution` part of Core: selection, release description, hashes. It must not load the window library or the server.

The launcher starts `versions/<version>/switchyard.exe` with the same arguments and waits for it, so that cleanup can see which versions run. The second-start hand-over is unchanged, because the version's executable does it.

*Alternative:* MSIX or Squirrel/Velopack. These were rejected: the user asked for Bell Tower's flow, MSIX needs a signing certificate, and Velopack adds a dependency and its own update feed format.

### 2. Readiness and fallback

`current.json` gets `pending` when a new version is selected. A version whose page has loaded writes `versions/<version>/.started`. When the launcher starts a pending version, it waits up to 60 seconds for that marker or for the process to exit:

- **Marker seen:** it clears `pending`.
- **Exit or timeout first:** it selects `previous` again, records the failed version in `installation/updates/outcome.json`, and starts the previous version. The previous version shows the failure once in the status bar.

The launcher writes every selection by writing a temporary file and renaming it over `current.json`.

*Alternative:* a separate coordinator process, as in Bell Tower. Not needed: Switchyard has one window and nothing that must keep running across the switch.

### 3. Restart now

The running app stages the new version and selects it with `pending`. For Restart now, it starts the launcher with `--after <pid>`, then closes its window the normal way, so preferences and tabs are saved. The launcher waits for that process to end (at most 30 seconds) and starts the selected version. Restart now is refused while the repository write queue is busy. The interface asks first when a commit box has typed text, as the spec says.

### 4. Feed, trust and download

The app copies Bell Tower's checks:

- `GET https://api.github.com/repos/zeusapps/switchyard/releases/latest` with an 8-second limit, ignoring drafts and prereleases.
- The four files must be at the official download address.
- The description must have a valid ECDSA P-256/SHA-256 signature from the public key built into the running version.
- The version must be stable and newer.

The download goes to `installation/updates/<version>/`. The app checks the ZIP hash against the description, extracts only `versions/<version>/` entries (no absolute paths or `..`), checks every file's size and hash against the description, and then moves the folder into `versions/`.

The check runs in the server, behind the existing local access rules, with one HTTP client that names the app and its version. It runs at most once a day, and the time of the last check is stored in the data folder. "Check automatically" is a preference that is on by default.

The server reports whether it runs from an installed layout. It checks this by looking for `installation.json` two folders up, with its own folder named after its version. Everything else is a development build: no checks, no shortcut, and "development build" in the status bar.

### 5. Signing key

A new key pair belongs to Switchyard; Bell Tower's key is not reused. `scripts/new-release-key.ps1` makes a P-256 key pair. It writes the public key to `docs/release-signing-key.pub.pem`, writes the private key only to a file the user names outside the repository, and prints the `gh secret set RELEASE_SIGNING_KEY --env release` command for the user to run. The build embeds the public key file in Core.

*Key change* follows Bell Tower's procedure with a bridging release, documented in `docs/releases.md`.

### 6. Packaging and workflows

`scripts/package.ps1 -Version x.y.z` does the following:

- It refuses a dirty tree and a version that differs from `Directory.Build.props`.
- It publishes the desktop app into `versions/<version>/` and the launcher into the root.
- It writes `release.json` (version, commit, file list with sizes and SHA-256) inside the version folder and as the description beside the ZIP.
- It collects license texts into `licenses/`.
- It produces `switchyard-<version>-win-x64.zip`, `.zip.sha256` and `.release.json`.

`validate.yml` gains `workflow_call`, and its Windows job runs `package.ps1` for the tag's version (for an ordinary push, for `Directory.Build.props`), smoke-tests the launcher, and uploads the package. `release.yml` is Bell Tower's: on `v*` tags it calls Validate, then a `publish` job in the protected `release` environment checks, signs, verifies and creates the release with `--verify-tag`. Release notes are written by the PM and pasted, as in Bell Tower.

### 7. License texts

The license texts come from these sources:

- NuGet packages and the .NET runtime: the restored packages' license files, plus the runtime pack's `THIRD-PARTY-NOTICES.TXT` and `LICENSE.TXT`.
- npm: Angular's `extractLicenses` output (`3rdpartylicenses.txt`), already produced by the build.
- The Material Icon Theme: its `LICENSE`, already copied.
- The WebView2 loader: the license file in its NuGet package.

A NuGet package that ships a license expression without a file gets the SPDX text from a small checked-in folder, for the expressions actually used. Packaging fails when a shipped package has neither.

### 8. Start menu shortcut

On start, an installed release creates `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Switchyard.lnk` pointing at the launcher, through the Windows shell link COM interface, only when no file of that name exists. The code lives in the desktop project's Windows adapter. macOS does nothing.

### 9. Going public

These are the PM's and the user's steps, in this order, outside the code:

1. The user gets the tester's consent.
2. The PM scans the history again for secrets and personal details.
3. The PM pushes `main` with the user's word, and the user makes the repository public, or the PM does it with the user's word.
4. Validate is turned on again, and gate B waits for it again.
5. The user creates the `release` environment and its secret.
6. The PM tags `v0.1.0` with the user's word.

The code can be built and reviewed before step 1, because nothing in it needs the repository to be public. Only the end-to-end release and the update against the real feed do.

### 10. macOS browser tests do not block until step 8b

Decided by the user on 2026-12-21. The first Validate run after the switch to public failed 9 macOS WebKit browser specs from steps 5a to 10, while Windows and every other macOS check passed. The macOS `Browser tests` step gets `continue-on-error: true` with a comment naming step 8b, so the job and Validate pass while the step's failure stays visible in the run, and the Playwright report and results are uploaded whenever that step fails. The macOS build, .NET and interface tests and the real-window checks still fail the job. `docs/releases.md` says that the release waits for Validate, which until step 8b does not include the macOS browser tests. Step 8b removes the exception. Rejected: removing the step (the failures would no longer be seen) and a separate non-blocking job (a second build of the same commit).

### 11. One retry for browser tests on GitHub until step 8d

Decided by the user on 2026-12-21. After CI-008 to CI-011 (a different speed-dependent spec from earlier steps failing in each run on the 4-core hosted Windows machine), Playwright gets one retry when it runs in Validate, set by the workflow, never locally or in QA. A spec that passes on its retry is listed as flaky where the PM sees it without opening logs (the job summary), with its report uploaded, and becomes a finding for roadmap step 8d. A spec that fails twice fails Validate. Step 8d sets the retry back to 0. Rejected: more runs with one fix each (an unknown number of hour-long rounds before the user's beta), and retries everywhere (hides speed-dependent waits from the developer and QA).

## Risks / Trade-offs

- [SmartScreen and company policy block an unsigned download] → The install guide says how to allow it once. Updates downloaded by the app carry no download mark, so they do not ask again. The work machine stays unverified until the user tries it.
- [A broken launcher can only be fixed by hand] → The launcher stays small and never updates itself. A release that needs a new launcher says so in its notes, and the user extracts that ZIP over the install folder.
- [The single-instance pipe means a trial package started while the installed release runs hands its folder to the installed window] → Known limitation: close the installed app before starting a trial package. Both use the same data folder on purpose.
- [The 60-second readiness limit is too short on a slow first WebView2 start] → The marker is written when the page loads, which normally takes a few seconds. The limit is one constant, and the outcome file records a timeout.
- [Losing the signing key] → The user keeps the private key file outside the repository. A lost key needs a hand install of a release with the new key, as documented.
- [GitHub API rate limit of 60 requests an hour without a sign-in] → One check a day is far below it. The check obeys `Retry-After` and the rate-limit headers, as Bell Tower's does.

## Migration Plan

The user's current development folder keeps working. To move to the release, the user closes the development build, extracts the 0.1.0 ZIP into the install folder and starts it. The data folder is shared, so tabs and preferences carry over. Rollback means starting the old development folder again. To test the update path before a second real release exists, the PM publishes 0.1.1 with only the release notes changed, after the user has installed 0.1.0.
