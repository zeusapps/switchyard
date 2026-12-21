# Tasks

## 1. License and package

- [x] 1.1 Add `LICENSE` (PolyForm Noncommercial 1.0.0 with the required notice) and the license and commercial-license section of the README; verify that the text equals the published PolyForm Noncommercial 1.0.0 text apart from the notice line (GitHub's license detection does not know PolyForm).
- [x] 1.2 Add the `Distribution` part of Core (release description, file list with sizes and SHA-256, version parsing, installation and selection files, atomic selection writes) adapted from Bell Tower; verify with .NET tests for a valid description, a bad version, a wrong hash, a missing file and an interrupted selection write.
- [x] 1.3 Add `scripts/package.ps1` that builds `versions/<version>/`, the launcher at the root, `release.json`, the ZIP, its `.sha256` and the description, refusing a dirty tree and a version that differs from `Directory.Build.props`; verify by packaging on Windows and checking every listed hash in the ZIP.
- [x] 1.4 Collect the third-party license texts into `licenses/` (NuGet and runtime, `3rdpartylicenses.txt`, Material Icon Theme, WebView2 loader, SPDX texts for expressions without a file) and fail on a package without one; verify with a packaging run and a test that a package without a license text fails with its name.

## 2. Launcher and installed layout

- [x] 2.1 Add `src/ZeusApps.Git.Launcher` (windowed, self-contained single file) that starts the selected version with its arguments and waits for it; verify with .NET tests over a fake version executable, and by hand on Windows that the installed ZIP starts, passes a folder on, and the second start hands over to the running window.
- [x] 2.2 Add readiness and fallback: the `.started` marker after the page loads, `pending` handling, the 60-second limit, `outcome.json`, and selecting `previous` again; verify with .NET tests for a version that starts, one that exits early and one that times out (injected clock), and check that the previous version shows the failure once.
- [x] 2.3 Add cleanup that keeps the selected and previous versions and removes others that do not run; verify with .NET tests including a running version that is kept and removed on a later start.
- [x] 2.4 Detect the installed layout versus a development build, show "development build" in the status bar for the latter, and add the Start menu shortcut on the first start of an installed release only, leaving another program's shortcut alone; verify with .NET tests for the detection and the shortcut rules, a browser spec for the status bar, and by hand on Windows that the shortcut appears with the icon and starts the launcher.

## 3. Updates in the app

- [x] 3.1 Add the release check in the server: feed request with its limits, signature check against the embedded public key, stable and newer offers only, official addresses, `Retry-After` and rate-limit handling, once a day, and the "check automatically" preference; verify with .NET tests against a fake feed for a valid offer, no newer version, a bad or missing signature, a prerelease, a foreign address, no connection and checks turned off.
- [x] 3.2 Add Install update: download into `installation/updates/`, hash check, safe extraction of `versions/<version>/` only, per-file checks, move into `versions/`, select with `pending`, cancel and failure leaving everything unchanged; verify with .NET tests over fake packages, including a damaged file and a path that tries to leave the folder.
- [x] 3.3 Add Restart now (`--after <pid>`, refused while a write runs) and the server endpoints for check, install, restart and the last outcome behind the existing access rules; verify with .NET tests for refusal during a write and for the endpoints' access rules.
- [x] 3.4 Add the interface: the status bar notice, the update panel with version, release notes link, Install update with progress, Restart now and "at next start", the typed-message question, the failure notice, Check for updates and the automatic-check setting in the command panel; verify with unit tests and browser specs with the server stubbed, in both themes, and take screenshots.
- [x] 3.5 Write `docs/releases.md` (signing key, its fingerprint and key change, the manual signature check, the maintainer's release checklist) and `docs/installation.md` (install, SmartScreen, the shortcut, updates, falling back, moving from a development folder, the trial-package limitation), and update `docs/architecture.md` and `docs/development.md`; verify the documented commands against the scripts.

## 4. Workflows and key

- [x] 4.1 Add `scripts/new-release-key.ps1` and the build step that embeds `docs/release-signing-key.pub.pem` (a test key until the user makes the real one); verify that a description signed with the test key's private half passes the check and one signed with another key fails.
- [x] 4.2 Give `validate.yml` `workflow_call`, packaging, a launcher smoke test and the package upload, and add `release.yml` adapted from Bell Tower (tag format, version and hash agreement, signing, verification, no second release for a version); verify with `actionlint` where available and by reading both files against Bell Tower's, since they cannot run before the repository is public.

- [x] 4.3 Make the macOS browser test step report without blocking (design decision 10): `continue-on-error` with a comment naming step 8b, its Playwright report and results uploaded whenever it fails, and `docs/releases.md` updated; verify with `actionlint` where available and by a Validate run in which the macOS job passes while its browser step shows its result.
- [x] 4.4 Give the browser tests one retry in Validate only (design decision 11), list the specs that passed on their retry in the job summary and keep their report; verify locally that a spec failing once is retried and reported as flaky only when the workflow's setting is present, and by a Validate run.

## 5. Acceptance on Windows

- [x] 5.1 Run the release build, format verification, the .NET and interface suites and the full browser suite on Windows.
- [x] 5.2 End-to-end update on Windows with the trial feed from docs/development.md ("Trying updates"): install 0.1.0 from its ZIP into a disposable folder with a disposable data folder, offer 0.1.1, install it, Restart now, then a broken 0.1.2 that falls back to 0.1.1; record screenshots of each state and look at them.
- [x] 5.3 Add the Mac items (the launcher project and Windows-only code must not break the macOS build and tests) to `docs/roadmaps/macos-checklist.md`; verify that the macOS build compiles in CI once Validate runs.

## 6. Going public and the first release (PM and user)

- [x] 6.1 The user confirms the tester's consent to his e-mail address in the history and to the license; record it in the roadmap.
- [x] 6.2 Scan every commit's files and metadata again for secrets, home paths, host names and personal addresses; record the result without values.
- [x] 6.3 With the user's word: push `main` and the change branch, make the repository public, and turn Validate on again; verify that Validate passes on Windows and macOS (the macOS browser tests reported, not blocking, per design decision 10).
- [x] 6.4 The user runs `scripts/new-release-key.ps1`, creates the protected `release` environment and sets `RELEASE_SIGNING_KEY`; the PM commits the real public key and its fingerprint; verify the fingerprint in `docs/releases.md` matches the committed key.
- [x] 6.5 With the user's word: merge into `main` after a green Validate, tag `v0.1.0`, paste the release notes; verify by downloading the four public files, checking the hash and the signature with the documented command, and checking the update feed against isolated data.
- [x] 6.6 The user installs 0.1.0 from GitHub on their machine. Amended 2026-12-21 by the user: no separate 0.1.1; the user checks the update with the next real releases and reports if one is not offered or does not install.
- [x] 6.7 Update step 8a's status and the GitHub builds section in `docs/roadmaps/v1.md` (Validate on, gate B waits for it again) with the result.

## Workflow follow-up

- Archive the change after the user approves at gate B and step 6 is done.
