# Analysis report: release-first-beta / Build 1 milestone (analysis-001)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, Agent SDK subagent, auto mode / claude-opus-5-5
- Date: 2026-12-20T19:53Z
- Change root / assignment: `openspec/changes/release-first-beta`, milestone analysis of Build 1 (task groups 1 and 2)
- Task and requirement references: tasks 1.1–1.4 and 2.1–2.4; [app-updates](../specs/app-updates/spec.md) (Installed layout, Start menu shortcut, Falling back, Switching to the new version), [development-builds](../specs/development-builds/spec.md), [release-publishing](../specs/release-publishing/spec.md) (License, Release package, Third-party license texts); [design](../design.md) decisions 1, 2, 6, 7 and 8
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Distribution/`, `src/ZeusApps.Git.Core/AppInfo.cs`, `src/ZeusApps.Git.Launcher/`, `src/ZeusApps.Git.Desktop/{Program,StartupOptions,StartMenuShortcut,WindowsShellLink}.cs`, `src/ZeusApps.Git.Server/LocalServer.cs`, `scripts/package.ps1`, `scripts/collect-licenses.ps1`, `third-party-licenses/`, `LICENSE`, `README.md`, `ZeusApps.Git.slnx`, the new tests and `tests/ZeusApps.Git.Tests.Helper/Program.cs`, the UI status-bar and app-info changes and `ui/e2e/release-status.spec.ts`. Neighbors read: `Directory.Build.props`, `Directory.Build.targets`, `.github/workflows/validate.yml`, `tests/ZeusApps.Git.Tests/TempFolder.cs`, the Desktop hand-over path (`ConnectToOwner`). Reference model read: Bell Tower's `src/BellTower.Launcher` and `src/BellTower.Distribution` (project files and file list).
- Baseline commit: d144203 (branch change/release-first-beta), dirty tree
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline d144203 -Paths .` gave `head=d144203 baseline=d144203 files=36 diff=c1c20e8a21a3 untracked=23/0a44714a65cb`. The tracked diff hash matches the assignment's. The untracked hash differs from the assignment's `56332afdf23b`, because the PM's `reports/findings.md` changed in between, which the assignment allows. Implementation-only scope (`-Paths src tests ui scripts third-party-licenses LICENSE README.md ZeusApps.Git.slnx`): `head=d144203 baseline=d144203 files=35 diff=c1c20e8a21a3 untracked=22/cca1b0a42728`.
- Before/after identity: after the analysis, both commands gave the same summary lines (`...untracked=23/0a44714a65cb` and `...files=35 ... untracked=22/cca1b0a42728`). The implementation did not change during the review. My only writes are this report and [analysis-001-launcher-tests.txt](analysis-001-launcher-tests.txt).
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Selection, readiness and fallback concurrency (PM point c) | Read `VersionLauncher`, `Installation`, `InstallationGate`, `DistributionJson`, and the Desktop hand-over path, and traced second-start, double-start and cleanup interleavings | `VersionLauncher.cs` 18–51, 53–79, 90–115, 118–146; `Program.cs` (Desktop) 66–97 | Gate use, compare-and-set and leases are sound for a single start. Two interleavings are wrong: ANALYSIS-001 and ANALYSIS-004 |
| Targeted tests (Windows) | `dotnet test ... --no-build --filter` on the five new classes once, then `VersionLauncherTests` 7 more times, under QA's concurrent browser-suite load | [analysis-001-launcher-tests.txt](analysis-001-launcher-tests.txt) | 40/41, then 5 of 8 runs failed on one test: ANALYSIS-002 |
| macOS build and tests (PM point b) | Read the Launcher csproj, lock file, solution, test project references, `TempFolder`, `EnsurePlainPath` and `validate.yml` | Launcher is not referenced by tests. Its lock file has an `osx-arm64` section. P/Invoke and COM are guarded and compile anywhere. `EnsurePlainPath` rejects any symlinked ancestor | The build should pass on macOS (not run). The tests are likely to fail on macOS: ANALYSIS-003 |
| Packaging safety (PM point d) | Read `package.ps1` and `collect-licenses.ps1` | Dirty-tree and version checks come before any build. Deletes are limited to `<output>/switchyard-<v>-win-x64*`. Staging is in temp and removed in `finally`. Licenses are written only to the output folder. The ZIP is re-verified against the listed hashes | Safe. One convention gap: ANALYSIS-005 |
| Launcher size (PM point a) | Compared Bell Tower's launcher project, the size of the existing development ZIPs in `artifacts/` (about 52 MB each) and the PM's 81 MB release ZIP | The launcher adds about 29 MB compressed per ZIP (81 − 52). This is an estimate from those two sizes. I did not measure the release ZIP itself | No change recommended for the beta; see Assessment |
| Simplification | Searched for safeguards for unsupported paths, duplicate rules and duplicate tests | `EnsurePlainPath` (same-user attacker, out of scope); outcome "once" tested in two layers | ANALYSIS-003, ANALYSIS-007 |
| Start menu shortcut | Read `StartMenuShortcut.cs` against task 2.4 and the spec | `Ensure` runs on every start and recreates a missing shortcut | ANALYSIS-006 |
| License detection (task 1.1) | Fetched choosealicense.com/appendix, the list behind GitHub's license detection (Licensee) | No PolyForm license is in the list | ANALYSIS-008 |
| Fit for groups 3–6 | Checked what install, Restart now and the update check will need from Build 1 | `Installation.Select` validates the payload; `VersionLauncher.RunAsync` passes arguments through; `InstalledRelease` reaches the server; `ReleaseContract.Parse` gives `System.Version` | Carries without rework, except for the contracts in ANALYSIS-001 and ANALYSIS-004 |
| Architecture | Compared with design decision 1 and `docs/development.md` layering | The launcher references all of Core (about 0.5 MB) rather than a separate Distribution project as in Bell Tower. The PM accepted this. Core keeps no ASP.NET or window dependency | No finding |
| Format verification, full suites, browser suite | Not run | The assignment forbids the full suites because QA runs them at the same time | Not performed |

## Findings

### ANALYSIS-001: A second start that hands over to a running window is taken as a failed update start, so the update is undone, and a double start can kill a healthy window

- Severity: warning
- Related task / requirement: 2.2, and later 3.3; app-updates "Switching to the new version" (scenario Later) and "Falling back"
- Locations: `src/ZeusApps.Git.Core/Distribution/VersionLauncher.cs` 25, 30–45, 96–99, 145; `src/ZeusApps.Git.Desktop/Program.cs` 33–36, 74–77
- Observation:
  - **Hand-over counted as a failure.** A version that finds a running owner of the single-instance pipe hands its folder over and returns 0 before `Run`, so it never writes `.started`. `WaitUntilStartedAsync` treats any exit before the marker as `exited`, and `FallBackAsync` then does four things:
    - it selects `previous`;
    - it writes `outcome.json` ("Update to V failed and was undone");
    - it starts the previous version with the same arguments, which hands the folder over a second time;
    - `RemoveOldVersions` deletes the downloaded V, because V is no longer selected or previous and its lease was released.

    This happens whenever V is pending while an older window still runs and the user opens a folder through a second start (terminal, Explorer, shortcut). That is the spec's "Later" path (install, keep working, restart later). It also happens in Restart now if the old window is still open when the 30-second `--after` wait ends. The user loses the update and sees a false failure notice. The daily check then offers V again, so this can repeat.
  - **Double start.** Two launchers both start a pending V (for example, a double-click on the shortcut during the first start of V):
    - The second launcher's `Start(..., clearMarker: true)` deletes the `.started` marker that the first V may already have written.
    - The second V hands over and exits, so the second launcher falls back.
    - The first launcher never sees a marker. After 60 seconds it runs `Stop()`, which is `Kill(entireProcessTree: true)` on the user's working window, including any git child processes.
- Proposed improvement and benefit:
  1. Let the launcher tell a hand-over from a failed start. Recommended: a dedicated hand-over exit code that the version uses only when the launcher started it, for example through an environment variable that the launcher sets. The launcher maps that code back to 0 and leaves `current.json` unchanged, with `pending` kept. This way `scripts/second-launch-check.ps1` and shells still see 0. A shortcut ("exit 0 before the marker means no verdict") is simpler, but it would leave a version that exits 0 without a window stuck as pending, and every start would then show nothing. I do not recommend it.
  2. Move the marker deletion out of `Start`, into the write that selects a version with `pending` (group 3's install, under the gate). Then the `clearMarker` parameter goes away, and no start can erase another start's evidence.

  This is about 10 lines and 1 test ("a pending version that hands over leaves the selection pending and records no outcome").
- Behavior-preservation risks: the exited, timeout and no-previous outcomes stay as they are. The Validate hand-over check must keep its exit code of 0, which is why the code is used only under the launcher.
- Evidence type: source observation (traced). Not reproduced, because the fake version cannot hand over.
- Verification / measurement plan: a launcher test where the pending fake version exits with the hand-over code; the selection stays `{V, P, V}`, no `outcome.json` exists, and V's folder is kept. By hand at 5.2: with 0.1.0 running and 0.1.1 installed "at next start", run `switchyard.exe <folder>` from a terminal; the folder opens in 0.1.0 and the next start opens 0.1.1.
- Relationship: none

### ANALYSIS-002: The launcher timeout test fails intermittently, because the fake clock advances on a real-time schedule

- Severity: warning
- Related task / requirement: 2.2 (timeout, injected clock); project facts "No wall-clock budgets"
- Locations: `tests/ZeusApps.Git.Tests/VersionLauncherTests.cs` 13–22 (`WithTimePassing`), 91–108 (assertion at 103)
- Observation: `WithTimePassing` advances the clock 10 seconds every 20 ms of real time, so the 60-second limit runs out after about 120 ms of real time. If the fake 0.1.1 has not yet started and written its record line by then, the launcher kills it and `Started()` holds only `"0.1.0|"`. Measured on Windows under QA's concurrent load: 5 of 8 runs failed. Every failure was in this test, at this assertion. This is effectively a 120 ms wall-clock budget for a process start. Hosted CI runners, especially macOS, are likely to hit it too.
- Proposed improvement and benefit: wait until `install.Started()` contains the `0.1.1|` line before advancing the clock, as `An_old_version_that_still_runs...` already does, then advance past the limit. This changes about 3 lines and gives a stable suite before Validate is turned on again.
- Behavior-preservation risks: none. Test only.
- Evidence type: measured result ([analysis-001-launcher-tests.txt](analysis-001-launcher-tests.txt))
- Verification / measurement plan: after the change, run `VersionLauncherTests` 10 times while another build runs; all runs pass.
- Relationship: none

### ANALYSIS-003: The no-links check fails on every macOS temporary path; remove it as a safeguard against an unsupported threat

- Severity: warning
- Related task / requirement: 1.2, 2.3, 2.4, 5.3 (the launcher and Windows-only code must not break macOS tests); project facts "Scope of robustness" (attackers who already run as the user are not supported)
- Locations: `src/ZeusApps.Git.Core/Distribution/Installation.cs` 193–202 (`EnsurePlainPath`); call sites at 25, 27, 37, 64, 66, 87, 90, 135, 217; `tests/ZeusApps.Git.Tests/TempFolder.cs` (uses `Path.GetTempPath()`)
- Observation:
  - `EnsurePlainPath` walks every ancestor of a path and throws when one has `FileAttributes.ReparsePoint`. On macOS, `Path.GetTempPath()` is `$TMPDIR` under `/var/folders/...`, or `/tmp/`. Both `/var` and `/tmp` are symbolic links to `/private/...`, and .NET reports a symbolic link as `ReparsePoint` on Unix.
  - Every `new Installation(root)` in `FakeInstallation`, every `VerifyFiles`, and every positive `Detect` would therefore throw, or return null, on macOS. That covers most of `VersionLauncherTests`, `DistributionTests` and `InstalledReleaseTests`, about 15 tests, and it would block Validate on macOS at 6.3.
  - The check defends against links planted by another program running as the same user, which the project does not support. On Windows it also turns an install under a junction into a startup failure ("Installation paths must not go through links").
- Proposed improvement and benefit: remove `EnsurePlainPath` and its call sites, about 20 lines. `OwnedPath` stays: it is the real guard for group 3's ZIP entries, and .NET's ZIP extraction creates no links. Removing the check is simpler than resolving the real temporary path in the tests, which would keep a production check that no supported case needs.
- Behavior-preservation risks: a planted link inside the install folder is no longer refused. That case is out of scope.
- Evidence type: source observation. The macOS run was not performed, and the CI result is unavailable while Validate is off.
- Verification / measurement plan: the launcher, distribution and installed-release test classes pass on the macOS Validate job once it runs. Until then, a test on Windows that installs into a folder reached through a junction would show the same behavior.
- Relationship: none

### ANALYSIS-004: Cleanup runs outside the installation gate, so it can race an install that moves a version in and selects it

- Severity: suggestion (it becomes reachable with group 3)
- Related task / requirement: 2.3, 3.2; app-updates "Falling back" (old versions removed)
- Locations: `src/ZeusApps.Git.Core/Distribution/VersionLauncher.cs` 48, 76; `src/ZeusApps.Git.Core/Distribution/Installation.cs` 115–149
- Observation:
  - `RemoveOldVersions` reads `current.json` and deletes every version folder that is neither selected nor previous and has no lease, without holding `InstallationGate`. Every launcher start runs it, including the short-lived second-start launchers.
  - Group 3 will move a verified folder into `versions/<v>/` and then select it. A cleanup that runs between those two steps deletes the new folder. If the deletion is still under way while `Select` checks `release.json` and `switchyard.exe` (both may still exist), the new version is selected with missing files.
  - In that case the next launcher start fails in `Payload` with "The version … is incomplete". This happens before any fallback can run, so the user needs to edit `current.json` by hand.
- Proposed improvement and benefit: call `RemoveOldVersions` inside `using (new InstallationGate(...))`, a 2-line change. Record as a group 3 contract that the move into `versions/` and the selection with `pending` happen under the same gate. The gate's 10-second wait covers a delete of a ~100 MB folder.
- Behavior-preservation risks: a start waits while another start cleans up, a few hundred milliseconds at most.
- Evidence type: source observation
- Verification / measurement plan: review group 3's install for the gate. No new test is needed for the 2-line change. The existing cleanup tests cover the behavior.
- Relationship: related to ANALYSIS-001, item 2 (the same gate holds the marker reset)

### ANALYSIS-005: `package.ps1` runs `git status` with optional locks

- Severity: suggestion
- Related task / requirement: 1.3; project facts (other programs using the same repository at the same time)
- Locations: `scripts/package.ps1` 49, 52
- Observation: `git status --porcelain` may refresh and write the index, taking `index.lock`. An agent or terminal that commits in the same repository at that moment can then fail. The version stamp in `Directory.Build.targets` deliberately uses `git --no-optional-locks` for the same query.
- Proposed improvement and benefit: use `git --no-optional-locks status --porcelain` (and the same flag on `rev-parse`, for consistency). One line each, and it matches the existing convention.
- Behavior-preservation risks: none. The output is the same.
- Evidence type: source observation
- Verification / measurement plan: run `package.ps1 -AllowDirty` once; the result is the same.
- Relationship: none

### ANALYSIS-006: The Start menu shortcut is recreated on every start, while the task says first start only

- Severity: suggestion
- Related task / requirement: 2.4 ("on the first start of an installed release only"); app-updates "Start menu shortcut"
- Locations: `src/ZeusApps.Git.Desktop/StartMenuShortcut.cs` 15–31, 43–54; `src/ZeusApps.Git.Desktop/Program.cs` 125–129
- Observation: `EnsureForRelease` runs at every start of an installed release and creates the shortcut whenever no file of that name exists. A user who deletes it gets it back at the next start. The spec scenarios still hold, and "someone else's shortcut" is left alone.
- Proposed improvement and benefit: the PM decides which one is meant. (a) Keep the behavior and reword task 2.4 to "when missing", the simplest option and probably what the single user wants. (b) Create the shortcut only when the running version had no `.started` marker before this start and `current.json` has no `previous`, which is the installation's first start. That is about 5 lines.
- Behavior-preservation risks: (b) never restores a lost shortcut.
- Evidence type: source observation
- Verification / measurement plan: for (a), the wording only. For (b), one rule test in `StartMenuShortcutTests`.
- Relationship: QA may report the same mismatch from the spec side.

### ANALYSIS-007: "Shown once" is tested twice, in two layers

- Severity: suggestion
- Related task / requirement: 2.2 ("the previous version shows the failure once"); project facts "One test per behavior"
- Locations: `tests/ZeusApps.Git.Tests/VersionLauncherTests.cs` 146–158 (`The_outcome_is_shown_once`); `tests/ZeusApps.Git.Tests/InstalledReleaseTests.cs` 73–92 (`An_update_that_was_undone_is_reported_once_per_start`)
- Observation: both tests check that `TakeOutcome` hands an outcome out once. The launcher test also starts two fake processes to set that up. `A_pending_version_that_exits_early...` already checks that the outcome is recorded.
- Proposed improvement and benefit: remove `The_outcome_is_shown_once`, 13 lines and two process starts. The server-level test covers the user-visible policy.
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: none beyond the existing suite
- Relationship: none

### ANALYSIS-008: GitHub cannot name PolyForm Noncommercial, so task 1.1's check cannot pass as written

- Severity: suggestion
- Related task / requirement: 1.1; release-publishing "License"
- Locations: `openspec/changes/release-first-beta/tasks.md` 1.1; `LICENSE`
- Observation: GitHub's license detection (Licensee) recognizes only the licenses listed on choosealicense.com. Its appendix, fetched for this review, lists 47 licenses and no PolyForm license. GitHub will show the file as "Other" or "View license", not as PolyForm Noncommercial. The spec scenario ("GitHub shows the license file, and the README names the license") still holds.
- Proposed improvement and benefit: reword the verification in 1.1 to "LICENSE equals the published PolyForm Noncommercial 1.0.0 text apart from the Required Notice line, and GitHub shows the file". This avoids a check that can never pass at 6.3.
- Behavior-preservation risks: none
- Evidence type: source observation (primary list fetched). Not observed on GitHub, because the repository is private.
- Verification / measurement plan: compare the file with the published text. After 6.3, look at the repository page.
- Relationship: none

## Re-verification

None. This is a first analysis.

## Assessment and limitations

**Scope covered.** Groups 1 and 2 as listed, with the four PM questions:

- **(a) Launcher size.** The untrimmed self-contained single file is about 74 MB on disk. My estimate is about 29 MB compressed per ZIP, from the release ZIP at about 81 MB and the app-only development ZIPs at about 52 MB. The updater downloads it with every update and throws it away. The options compare as follows:
  - **Trimming** (`PublishTrimmed`). A hypothesis, not measured: it would bring the launcher to about 10–18 MB. With `TreatWarningsAsErrors`, it needs a source-generated `JsonSerializerContext` for the four records the launcher reads, about 15 lines. Trimming faults appear only at run time, and the launcher can only be fixed by hand, so it needs the planned published-launcher smoke test (4.2) before it ships.
  - **NativeAOT.** Smallest, about 3–6 MB (hypothesis), and quickest to start. It adds the same JSON work and needs the MSVC linker on every machine that packages, including the user's machine for trial packages. That is a new toolchain dependency for little gain.
  - **Framework-dependent on the version's runtime.** Not workable simply. A self-contained version folder is not a shared-framework layout (`host/fxr`, `shared/Microsoft.NETCore.App/<v>`), so `hostfxr` cannot use it as `DOTNET_ROOT` without restructuring `versions/`.
  - **Recommendation.** Keep the untrimmed launcher for the first beta. It is the zero-risk choice, and about 29 MB more per update is irrelevant to one user on broadband. If size matters later, trimming plus source-generated JSON is the step to take. Measuring it would cost one `dotnet publish -p:PublishTrimmed=true` of the launcher into a scratch folder. I did not run it, to keep the build outputs stable while QA ran.
- **(b) macOS CI.** `dotnet build` should pass:
  - WinExe sets the Windows GUI flag only for Windows apphosts.
  - The lock file has an `osx-arm64` section.
  - `MessageBoxW` and the shell-link COM code are guarded and compile on any platform.
  - The tests do not reference the launcher.

  `dotnet test` is likely to fail because of ANALYSIS-003, and flakiness is likely because of ANALYSIS-002. Neither was run on a Mac.
- **(c) Concurrency.** The gate scope, the compare-and-set on pending-clear and on fallback, and the shared and exclusive leases are correct for a single start. The problems are the hand-over and double-start interleavings (ANALYSIS-001) and cleanup outside the gate (ANALYSIS-004). One more rare path gets a one-line known limitation and no code: if writing the `.started` marker fails (it is only logged), a healthy pending window is killed after 60 seconds.
- **(d) Script safety.** Both scripts are safe:
  - the dirty-tree and version checks come before any build;
  - deletes are limited to the named package paths in the output folder;
  - staging is removed in `finally`;
  - license texts go only to the output folder, and a missing text names the package;
  - the ZIP is re-hashed against the description.

  The one convention gap is ANALYSIS-005.

**Fit for groups 3–6.** The structure carries the later groups, provided that:

- group 3's install moves the folder in, resets the marker and selects with `pending`, all under `InstallationGate` (ANALYSIS-001 item 2, ANALYSIS-004);
- the launcher learns to strip `--after <pid>`.

For 4.2: Validate's current smoke step takes the first `switchyard.exe` under `artifacts/`. Once `package.ps1` writes into `artifacts/releases/`, that can be the launcher, so the step needs a narrower path.

**Not performed:** the full .NET suite, the interface and browser suites, format verification (forbidden, or left to QA), any macOS run, and the trimmed-launcher size measurement.

**Unexpected writes:** none. The implementation identity was unchanged before and after the review.

**Decisions for the PM:** ANALYSIS-006 (a) or (b), and whether the launcher size is acceptable for the beta (my recommendation: yes).
