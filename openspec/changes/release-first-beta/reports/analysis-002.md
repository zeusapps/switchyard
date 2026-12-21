# Analysis report: release-first-beta / Builds 2 and 3 milestone (analysis-002)

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, Agent SDK subagent, auto mode / claude-opus-5-5
- Date: 2026-12-20T21:38Z
- Change root / assignment: `openspec/changes/release-first-beta`, Analysis 2: milestone analysis of Builds 2 and 3 (fix round for Analysis 1, task groups 3 and 4, the trial feed) and rechecks of ANALYSIS-001 to ANALYSIS-007
- Task and requirement references: tasks 2.2, 2.3, 2.4, 3.1–3.5, 4.1, 4.2, 5.2; [app-updates](../specs/app-updates/spec.md) (Checking for updates, Trusted offers only, Installing an update, Switching to the new version, Falling back); [release-publishing](../specs/release-publishing/spec.md); [design](../design.md) decisions 2–6; roadmap shared decision 12
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Server/Updates/` (all seven files), `src/ZeusApps.Git.Core/Distribution/` (`Installation`, `VersionLauncher`, `InstallationGate`, `ReleaseContract`, `DistributionJson`), `src/ZeusApps.Git.Launcher/`, `src/ZeusApps.Git.Desktop/{Program,PageLauncher,StartMenuShortcut}.cs`, `src/ZeusApps.Git.Server/{LocalServer.cs,ZeusApps.Git.Server.csproj}`, `Directory.Build.targets`, `.github/workflows/{validate,release}.yml`, `scripts/{package,assert-release-description,new-release-key,serve-trial-feed,sign-trial-release,smoke-package,smoke-test}.ps1`, the interface (`state/with-updates.ts`, `state/update-restart.ts`, `state/app.store.ts`, `state/with-app-info.ts`, `layout/update-panel/`, `layout/status-bar/`, `core/api-client.ts`), the new tests (`UpdateTests`, `TrialFeedTests`, `VersionLauncherTests`, `InstalledReleaseTests`, `DistributionTests`, `FakeInstallation`, `ui/e2e/app-updates.spec.ts`, the update unit specs), `docs/architecture.md` and `docs/development.md` (added parts). Neighbors read: `scripts/build.ps1`, `scripts/second-launch-check.ps1`, `src/ZeusApps.Git.Desktop/EditorLauncher.cs`, `ui/src/app/core/http.ts`, `.gitignore`. Reference model read: Bell Tower `src/BellTower/Updates/{ReleaseClient,ReleasePackage}.cs` and `.github/workflows/release.yml`.
- Baseline commit: d144203 (branch change/release-first-beta), dirty tree
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline d144203 -Paths src tests ui scripts LICENSE README.md third-party-licenses ZeusApps.Git.slnx Directory.Build.props Directory.Build.targets .github docs/releases.md docs/installation.md docs/architecture.md docs/development.md` gave `head=d144203 baseline=d144203 files=78 diff=bb4e800cf73c untracked=50/f3a3b177ddac`, the same as the assignment's line.
- Before/after identity: the same command after the analysis gave `head=d144203 baseline=d144203 files=78 diff=bb4e800cf73c untracked=50/f3a3b177ddac`. No change. My only writes are this report and [analysis-002-tests.txt](analysis-002-tests.txt), both outside the scoped paths.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md), ANALYSIS-001 to ANALYSIS-007; ledger [findings.md](findings.md) Build 2 and Build 3 rows

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Update path security (PM point a) | Read `ReleaseFeed`, `ReleaseSignatureVerifier`, `FeedSettings`, `ReleaseInstaller`, `Installation.OwnedPath`/`VerifyFiles`, `UpdateManager.LoadCache`, and compared them with Bell Tower's `ReleaseClient` and `ReleasePackage` | The signature is checked before the description is parsed (`ReleaseFeed.cs` 128–135). The four assets and `html_url` must be at the official address (106–115). The ZIP hash is checked against the signed `archiveHash` before the ZIP is opened (`ReleaseInstaller.cs` 54). Only `versions/<v>/` entries are extracted, through `OwnedPath` (no `..`, `.`, `\`, `:` or empty parts; a leading `/` never matches the prefix). Link and duplicate entries are refused, every listed file is checked for size and hash, and the package's own `release.json` must equal the signed one. The cache is verified again at load (`UpdateManager.cs` 451). A trial description is refused by an official build (`ReleaseFeed.cs` 137), and the reverse holds too | Sound. One Bell Tower check was dropped (ANALYSIS-043) |
| Release workflow (PM point b) | Read `release.yml` and `validate.yml` against Bell Tower's | The top level is `contents: read`; only `publish` has `contents: write` and `environment: release`. The secret is set only in the publish step's `env`, and Validate is called without `secrets: inherit`. `--verify-tag` is used, and an existing release is refused. The description is checked by `assert-release-description.ps1` in both workflows. The job matches Bell Tower's line for line, apart from the assert script and its sparse checkout | Sound. See Assessment for one optional tightening |
| Selection, gate, `--after`, exit code 75, marker reset (PM point c) | Read `VersionLauncher`, `Installation.Select`/`InstallStaged`/`RemoveOldVersions`, the Desktop hand-over and `UpdateManager.Restart`. Traced these paths: Later with a second start, double start, Restart now, fallback, an install while another version is pending, and an install racing a launcher start | Gate holds are synchronous, so the mutex is released on the thread that took it. The move into `versions/` and the pending selection happen in one hold. Cleanup runs under the gate. ClearPending and fallback use compare-and-set. A hand-over (75) leaves the selection pending. `--after` is taken only as the first two arguments | Correct for the traced paths, except a pending version whose files are gone (ANALYSIS-041) and the variable inherited by children (ANALYSIS-042). The marker reset in `Select` is unreachable in production (ANALYSIS-048) |
| Targeted tests (Windows) | `dotnet test -c Release --no-build --no-restore --filter` on the five new or changed classes once, then `VersionLauncherTests` 8 times, at below-normal priority while QA's suites ran | [analysis-002-tests.txt](analysis-002-tests.txt) | 79/79, then 8 of 8 runs at 18/18 |
| macOS build and tests (PM point d) | Read the new tests and production code for platform assumptions | `EnsurePlainPath` is gone. Named `Mutex` with `Local\` and `FileShare.None` leases are supported on Unix (advisory `flock`). `AddBrokenVersion` fails on macOS with a permission error, which is a `Win32Exception` and is caught. `pwsh` is preinstalled on hosted macOS runners for `TrialFeedTests`. The Windows-only shortcut test is guarded. The launcher (`WinExe`, `.ico`) builds as an ordinary apphost on macOS | Nothing found that breaks `dotnet build` or `dotnet test` on macOS (by reading; not run on a Mac) |
| Validate clean-tree package on CI | Checked that every output of the earlier Validate steps is ignored (`git check-ignore`) | `TestResults/`, `artifacts/`, `ui/dist`, `ui/test-results`, `ui/playwright-report` and `node_modules` are all ignored | `package.ps1` without `-AllowDirty` should find a clean tree. Not run on CI |
| Interface architecture (PM point e) | Compared `withUpdates` and its joining with decision 12 and `docs/development.md` "Shared state" | `withUpdates` is its own `with-*` feature. HTTP stays in `ApiClient` and the live connection. The panel only reads the store. Joining features with `signalStoreFeature` follows the two joins already in `app.store.ts` | Acceptable: the same established answer to the 15-feature limit. Duplicated state fields: ANALYSIS-046 |
| Duplication and simplification | Searched for copies of one rule, unused state, tests of one behavior in two layers, and safeguards for unreachable paths | `WriteRefusal`/`WaitSentence` against `restartBlock`. The trial address rule in three places. `UpdateState.automatic`/`lastChecked`/`installed`. Panel behaviors in unit and browser specs. The marker reset in `Select` | ANALYSIS-044 to ANALYSIS-048 |
| Performance | Inspection | The download streams to a file, unpacking runs off the request thread, and readiness polls a file every 50 ms for at most 60 s | Nothing to report. No measurement needed |
| Format verification, full suites, browser suite, packaging | Not run | The assignment forbids them while QA runs | Not performed |

## Findings

### ANALYSIS-041: A pending version whose program or `release.json` has gone makes every start fail, because the fallback covers only a program that exists but cannot run

- Severity: warning
- Related task / requirement: 2.2, QA-001; app-updates "Falling back" ("If a newly selected version does not open its window, the launcher SHALL select the previous version again")
- Locations: `src/ZeusApps.Git.Core/Distribution/VersionLauncher.cs` 55, 60–64 (the comment says "damaged, or removed by a virus scanner"), 157, 170; `src/ZeusApps.Git.Core/Distribution/Installation.cs` 33–43 (`Selection` validates the selected version's payload), 133–145 (`Payload` throws `InvalidDataException` when `switchyard.exe` or `release.json` is missing)
- Observation:
  - The QA-001 fix catches `Win32Exception`, `IOException` and `InvalidOperationException` from `Start`. That covers a program file that exists but cannot run, such as the emptied exe of task 5.2.
  - When the pending version's `switchyard.exe` (or its `release.json`) is missing, `installation.Selection()` at line 55 already throws `InvalidDataException` ("The version … is incomplete"). This happens before the `try`, so no fallback runs. The launcher shows its message box and exits 1, `pending` stays set, and every later start fails the same way until `current.json` is edited by hand. That is the state QA-001 was about.
  - `FallBackAsync` would hit the same throw, because it calls `installation.Selection()` again at 157.
  - A missing exe is the case the comment names: an antivirus quarantines an unsigned, newly downloaded executable. The installer verified every file at install time, so only something outside the app can remove it.
- Proposed improvement and benefit: in `RunAsync` and `FallBackAsync`, read the selection without validating the payload (`DistributionJson.Read<VersionSelection>(installation.SelectionPath, 4096)`, or a `Selection(validate: false)`). Then add `InvalidDataException or JsonException` to the pending catch filter at line 60. `Start` calls `Payload` and throws those for a missing file. This is about 4 lines and one launcher test: "a pending version without its program is undone like one that cannot start". It reuses `AddBrokenVersion` with the exe deleted. If the PM judges the path too rare for code, correct the comment and add a one-line known limitation to `docs/architecture.md` instead.
- Behavior-preservation risks: a non-pending version with missing files must still fail with the message, as it does now, because no fallback applies to it. The compare-and-set in `FallBackAsync` stays as it is.
- Evidence type: source observation (traced). Not reproduced.
- Verification / measurement plan: the new launcher test. By hand at 5.2: delete `versions/0.1.2/switchyard.exe` in place of emptying it. 0.1.1 should start and say that the update failed.
- Relationship: follows QA-001. The fix there covers only one of the two ways a program can be unusable.

### ANALYSIS-042: `SWITCHYARD_LAUNCHED_BY` is inherited by everything the app starts, so a development build's hand-over from such a terminal exits 75

- Severity: suggestion
- Related task / requirement: 2.2 / ANALYSIS-001 fix; `scripts/second-launch-check.ps1` and the development workflow (Validate's hand-over check expects 0)
- Locations: `src/ZeusApps.Git.Core/Distribution/VersionLauncher.cs` 196; `src/ZeusApps.Git.Desktop/Program.cs` 79; `src/ZeusApps.Git.Desktop/EditorLauncher.cs` 22 (shell start, inherits the environment)
- Observation: the launcher sets the variable in the version's environment, and the version never removes it. Every process the installed app starts inherits it: git, AI clients, and an editor started by "Open in editor" when it was not already running, along with that editor's terminals. Once the user works from the installed release every day, a development build or `second-launch-check.ps1` started from such a terminal hands over with 75 instead of 0. The check then fails for no reason, and agents working in this repository would hit that.
- Proposed improvement and benefit: in `Program.Main`, read the variable once into a local and clear it with `Environment.SetEnvironmentVariable(VersionLauncher.LaunchedVariable, null)` before anything is started. Use the local at line 79. This is 2 lines, and it keeps the code's meaning to "this process was started by the launcher".
- Behavior-preservation risks: none for the launcher. The hand-over code is decided before anything starts.
- Evidence type: source observation
- Verification / measurement plan: none beyond the existing launcher tests. By hand: open a file in an editor from the installed trial app (with the editor closed first), then run a development build's hand-over from its terminal; it exits 0.
- Relationship: ANALYSIS-001 (the fix that introduced the variable)

### ANALYSIS-043: The check no longer requires the signed description's version to equal the release tag, a Bell Tower check that was dropped

- Severity: suggestion
- Related task / requirement: 3.1; design decision 4 ("The app copies Bell Tower's checks"); app-updates "Trusted offers only" (files at the official release address)
- Locations: `src/ZeusApps.Git.Server/Updates/ReleaseFeed.cs` 101–119 (assets checked for the tag's version), 126–157 (`Verify`), 137 (trial marker compared with `FeedSettings.Current`, not the instance's `trialFeed`); `src/ZeusApps.Git.Server/Updates/ReleaseInstaller.cs` 32 (`PackageUrl` built from the description's version); Bell Tower `src/BellTower/Updates/ReleaseClient.cs` 59–60
- Observation:
  - The official-address check covers the assets of tag `vT`. The download address is then built from the signed description's version `D`, whose assets were never checked.
  - A signed description published under another tag is offered as `D`. If `D` is not newer, the check answers "up to date" even though the tag is newer.
  - Bell Tower refuses `offer.Version != version`. Every file is still signed and hashed, so this is no hole in trust. It is a lost consistency check, and it removes the guarantee that the download is one of the assets just checked.
  - Separately, `Verify` compares the description's `trialFeed` with the global `FeedSettings.Current.TrialFeed`, although the feed already holds its own `trialFeed` (constructor parameter, line 32). There are two sources for one setting.
- Proposed improvement and benefit: give `Verify` an optional expected version and refuse a mismatch as "not valid" (3 lines). `LoadCache` passes none, because the cache holds only verified bytes. Compare with the instance's `trialFeed` at line 137 (1 line).
- Behavior-preservation risks: none for real releases. `package.ps1` writes the tag's version into the description, and `release.yml` already refuses a mismatch before signing.
- Evidence type: source observation
- Verification / measurement plan: one feed test that publishes a signed description of another version under a newer tag; no offer, and the user is told it is not trusted.
- Relationship: none

### ANALYSIS-044: The Restart now refusal is one rule written twice, on the server and in the interface, with different defaults

- Severity: suggestion
- Related task / requirement: 3.3, 3.4; app-updates "Operation running"; project facts "copies of one rule"
- Locations: `src/ZeusApps.Git.Server/Updates/UpdateManager.cs` 400–424 (`WriteRefusal`, `WaitSentence`); `ui/src/app/state/update-restart.ts` 4–21 (`restartBlock`); tests `UpdateTests.cs` 573–581 and `update-restart.spec.ts` 7–22
- Observation: both copies turn "a network run or a write in some tab" into the same sentences, but they diverge:
  - An unknown kind becomes "pull" on the server and "push" in the interface.
  - The server names the folder (`Path.GetFileName(tab.Path)`), the interface the tab name.
  - The server's `IsWriting` covers every queued write, and the interface sees only `writes` and `refWrites`.

  When they disagree, the button is enabled and the server's refusal appears beside it. That is the "Restart now looks enabled beside the refusal sentence" picture the PM noted in Build 2: the browser stub refuses with the push sentence while the store has no push running.
- Proposed improvement and benefit: keep the server check as the guard against a race, but let it answer one plain sentence ("Wait for the running operation to finish, then restart."). Drop `WaitSentence` and its theory test, about 15 lines. The interface keeps the specific sentence, because it is the part that shows the disabled state the spec asks for. If the PM prefers one source, the alternative is a `restartBlock` field in `UpdateState`, published on each write start and end. That is more code, so I do not recommend it.
- Behavior-preservation risks: the 409 text in the rare race becomes generic. The spec's "says to wait for the push" is met by the interface sentence, which the panel shows before the click.
- Evidence type: source observation
- Verification / measurement plan: existing `Restart_now_is_refused_while_a_write_runs...` and `update-panel.spec.ts` "disables Restart now and says to wait while a push runs".
- Relationship: QA may report the enabled-beside-refusal picture as a display issue. Its cause is here.

### ANALYSIS-045: The trial feed address rule is written three times and accepts `localhost` and `[::1]`, which the trial feed script cannot serve

- Severity: suggestion
- Related task / requirement: 5.2 (trial feed, Build 3); project facts "copies of one rule"
- Locations: `src/ZeusApps.Git.Server/Updates/FeedSettings.cs` 28–37, 59–64; `src/ZeusApps.Git.Server/ZeusApps.Git.Server.csproj` 28; `scripts/package.ps1` 57; `scripts/serve-trial-feed.ps1` 24, 47 (listens on and answers with `http://127.0.0.1:<Port>` only)
- Observation:
  - The C# parser, the MSBuild target and `package.ps1` each accept `127.0.0.1`, `localhost` and `[::1]`.
  - The feed script binds only `127.0.0.1`. `HttpListener` refuses a request whose Host is `localhost` (400), and every address it returns starts with `127.0.0.1`.
  - A trial built for `localhost` therefore says "could not be reached". One built for `[::1]` gets nothing at all.
  - No one needs the extra host forms. `IsLoopback`, the IPv6 branch and two regex alternatives exist only for them.
- Proposed improvement and benefit: accept only `http://127.0.0.1:<port>`. In the C# parser this is a check of `uri.Host == "127.0.0.1"` that replaces `IsLoopback`. Remove the `package.ps1` copy, because the MSBuild target fails the same build at once with the same sentence. About 12 lines fewer and one rule in two places (build and run time) instead of three.
- Behavior-preservation risks: a trial typed with `localhost` fails at build time with a clear sentence instead of at run time. Release builds are unaffected.
- Evidence type: source observation
- Verification / measurement plan: `TrialFeedTests.A_trial_build_accepts_only...` with the two extra good addresses moved to the bad list.
- Relationship: none

### ANALYSIS-046: `UpdateState` carries fields that no reader uses and one that repeats `/api/info`

- Severity: suggestion
- Related task / requirement: 3.3, 3.4; decision 12 (one owner for each piece of state)
- Locations: `src/ZeusApps.Git.Server/Updates/UpdateManager.cs` 11–22, 89–100; `ui/src/app/core/api-client.ts` (`UpdateState`); fixtures in `ui/src/app/layout/update-panel/update-panel.spec.ts` 11–18, `ui/src/app/state/with-updates.spec.ts` 11–18, `ui/e2e/app-updates.spec.ts` 19–31
- Observation:
  - `automatic` repeats the preference `automaticUpdateChecks`, which the panel actually reads (`update-panel.html` 50). `lastChecked` is read nowhere.
  - `installed` is the negation of `InfoResponse.Development`. The status bar uses one and the panel the other, so the interface has two sources for "is this an installed release".
- Proposed improvement and benefit: drop `Automatic` and `LastChecked` from the record, the interface type and the three fixtures, about 10 lines. Optionally, let the panel use `store.development()` and drop `Installed` too.
- Behavior-preservation risks: none. Nothing reads the two fields. The cache keeps its own `Attempted`.
- Evidence type: source observation (searched `ui/src` for readers)
- Verification / measurement plan: interface unit tests and the update browser specs.
- Relationship: none

### ANALYSIS-047: Five update panel behaviors are tested in both the component specs and the browser specs

- Severity: suggestion
- Related task / requirement: 3.4; project facts "One test per behavior. Do not test the same policy again through another layer."
- Locations: `ui/src/app/layout/update-panel/update-panel.spec.ts` 54, 73, 82, 100, 120; `ui/e2e/app-updates.spec.ts` 58, 73, 85, 98, 149
- Observation: these behaviors are checked in both layers, with the server stubbed in each:
  - the offer with its notes link and Install update;
  - the progress with Cancel;
  - "ready" with Restart now and the next start;
  - the typed-message question that names the repository;
  - the development build sentence.

  The browser versions cover the same rendering plus the real store, overlay and API client.
- Proposed improvement and benefit: keep the browser specs, which also produce the theme pictures that task 3.4 asks for. Remove the five overlapping component specs, about 45 lines. Keep the component specs that only that layer covers: notes without navigation, Restart disabled during a push, the failure state, and the setting.
- Behavior-preservation risks: none. Each behavior keeps one test.
- Evidence type: source observation
- Verification / measurement plan: none beyond the remaining suites.
- Relationship: none

### ANALYSIS-048: Resetting the marker in `Installation.Select` guards a state that the only pending writer cannot produce

- Severity: suggestion
- Related task / requirement: 2.2, 3.2; ANALYSIS-001 item 2
- Locations: `src/ZeusApps.Git.Core/Distribution/Installation.cs` 49–58 (the `File.Delete(StartedMarker(...))`), 65–97 (`InstallStaged`); `tests/ZeusApps.Git.Tests/VersionLauncherTests.cs` 223–238
- Observation:
  - `InstallStaged` is the only production code that writes a selection with `pending`.
  - It always moves in a fresh folder: an existing target is deleted first, and `Unpack` extracts only the listed files and `release.json`, never `.started`. So the marker the reset deletes can never be there.
  - The reset answered my ANALYSIS-001 item 2 recommendation. Since then the marker deletion has left `Start`, and the install always uses a new folder, so the reset protects nothing.
- Proposed improvement and benefit: remove the 4 lines and the test `Selecting_a_version_as_pending_removes_its_old_marker_and_nothing_else_does` (15 lines). Replace the doc sentence in `docs/architecture.md` ("Selecting a version as pending also deletes…") with "an install always selects a fresh folder, which has no marker". This is optional: the PM may keep it as a cheap invariant for a future "use an existing version" path, which is a non-goal of this change.
- Behavior-preservation risks: a future code path that selects an existing folder as pending would need the reset back.
- Evidence type: source observation
- Verification / measurement plan: existing launcher and install tests.
- Relationship: ANALYSIS-001

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `files=78 diff=bb4e800cf73c untracked=50/f3a3b177ddac` | The version returns `HandedOverExitCode` (75) only when `SWITCHYARD_LAUNCHED_BY=1` (`Program.cs` 79; `VersionLauncher.cs` 196). The launcher maps an exit with 75 before the marker to 0 and leaves `current.json` and V's folder alone (87–92). `Running.WaitAsync` maps 75 to 0 for non-pending starts (262). `clearMarker` is gone, and the marker is reset only in `Select` with `pending` (`Installation.cs` 49–58), so a second start cannot erase it. Traced the double start: the version that hands over exits 75, the launcher returns 0, and the owner's marker clears `pending`. No kill. Tests `A_pending_version_that_hands_over...`, `A_version_that_is_not_pending_hands_over_with_exit_code_0` and `A_second_start_does_not_erase_the_marker...` pass | Verified (side effect: ANALYSIS-042) |
| ANALYSIS-002 | same | The timeout test now waits for the fake version's record line before it advances the clock (`VersionLauncherTests.cs` 100–107). The timer exists by then, because `RunAsync` creates it synchronously. 8 of 8 runs passed (18/18 each) under QA's concurrent load, against 5 failures in 8 before ([analysis-002-tests.txt](analysis-002-tests.txt)) | Verified |
| ANALYSIS-003 | same | `EnsurePlainPath` and its call sites are gone (`Grep` over src, tests and scripts). `OwnedPath` remains for package entries. No other path check rejects a symlinked ancestor | Verified by reading. The macOS run is not performed until Validate runs |
| ANALYSIS-004 | same | `Cleanup` takes `InstallationGate` and skips quietly when it is busy (`VersionLauncher.cs` 138–150). `InstallStaged` moves the folder and selects it with `pending` in one hold of the gate (`Installation.cs` 65–97) and removes the folder if the selection fails | Verified |
| ANALYSIS-005 | same | `scripts/package.ps1` 65 and 68 use `git --no-optional-locks` | Verified |
| ANALYSIS-006 | same | PM option (b), done as a claim file: `Installation.ClaimStartMenuShortcut` creates `start-menu-shortcut.offered` with `CreateNew` once per installation (`Installation.cs` 113–124), and `StartMenuShortcut.EnsureForRelease` returns before it looks at the Start menu when the claim fails. The claim survives version switches. A failed write is not retried, which is acceptable for a convenience. Test `The_shortcut_is_offered_at_the_first_start_of_an_installation_only...` passes | Verified |
| ANALYSIS-007 | same | `The_outcome_is_shown_once` is gone from `VersionLauncherTests`. `InstalledReleaseTests.An_update_that_was_undone_is_reported_once_per_start` remains as the one test of the rule | Verified |

## Assessment and limitations

**Scope covered.** Builds 2 and 3 as listed, with the five PM points:

- **(a) Update path security.** The trust chain matches design decision 4. The signature is verified over the exact bytes before they are deserialized. Assets and the notes page must be at the official address. The ZIP hash is checked before the ZIP is opened. Extraction is limited to the version folder, with no `..`, absolute or drive paths, links or duplicates. Every file is checked for size and hash, and the cached description is verified again at load. The trial feed cannot reach an official build:
  - its address and key exist only as assembly metadata from two explicit MSBuild properties;
  - an official build refuses any description with `trialFeed`;
  - both workflows refuse such a description.

  The entry-count, expanded-size and link checks guard only against a package that was itself signed. They stay because design decision 4 copies Bell Tower's checks. The one gap is ANALYSIS-043.
- **(b) Release workflow.** The secret appears only in the publish step of the `release` environment job, and only that job can write contents. Tags and releases cannot be replaced (`gh release view` guard and `--verify-tag`). An optional tightening, not a finding: the publish step now also runs the repository script `assert-release-description.ps1` while `RELEASE_SIGNING_KEY` is in its environment. Bell Tower's step runs only inline code. The script comes from the same tag as the workflow, so trust is unchanged. Moving the assert into its own step before the signing step would keep the key's environment to inline code only.
- **(c) Selection and gate.** Correct for the traced interleavings, apart from ANALYSIS-041. The known limitations in `docs/architecture.md` (marker write failure; the old window not closing within 30 s) are accurate.
- **(d) macOS CI.** Nothing found that breaks the macOS build or tests, by reading only. ANALYSIS-003 is resolved.
- **(e) Interface.** `withUpdates` follows decision 12 and `docs/development.md`. Joining it with `withAppInfo` through `signalStoreFeature` is the established answer to the 15-feature limit (two such joins already exist), so I accept it. Each further feature will need another join. A wider regrouping of the store is a separate refactor and not part of this change.

**For QA at task 5.2 (no finding).** In a trial build the notes page is an `http://127.0.0.1` address. `PageLauncher` refuses non-https addresses, so `POST /api/updates/notes` throws and answers 500, and the interface ignores the 500 silently. The trial feed serves no notes page anyway, so this is expected trial behavior. It may show in the trial log as an error.

**Performance.** No measurement was needed, and none was made. Nothing on the update path runs on the request thread or reads a whole package into memory.

**Not performed:** the full .NET suite, the interface and browser suites, format verification and packaging (forbidden while QA runs), any macOS run, any workflow run.

**Unexpected writes:** none. The implementation identity was the same before and after.

**Decisions for the PM:**

- ANALYSIS-041: fix it (recommended, about 4 lines and one test), or keep the code and record a known limitation.
- ANALYSIS-044: a generic server sentence (recommended) or one shared source.
- ANALYSIS-048: remove the marker reset, or keep it as an invariant.
