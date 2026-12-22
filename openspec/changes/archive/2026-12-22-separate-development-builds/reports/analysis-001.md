# Analysis report: separate-development-builds / analysis-1

Result: no critical finding. Two warnings (both in documents) and three suggestions. The decision "is this a release" is made in one place, and the publishing path cannot let an unmarked release through.

## Review target

- Reviewer / role: analysis-1 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.355 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-22 18:25 UTC
- Change root / assignment: `openspec/changes/separate-development-builds` / analysis-1, final analysis of tasks 1.1 to 1.7
- Task and requirement references: [tasks.md](../tasks.md) 1.1-1.7, [design.md](../design.md) decisions 1-5, [spec.md](../specs/development-builds/spec.md)
- Scope and relevant neighboring paths: the paths of the brief's identity command. Read beside them: `.github/workflows/`, `docs/releases.md`, `scripts/assert-release-description.ps1`, `scripts/build.ps1`, `scripts/smoke-test.ps1`, `src/ZeusApps.Git.Core/Distribution/`, `src/ZeusApps.Git.Server/Updates/`, `ui/src/app/layout/update-panel/`, `.agents/profile.md`
- Baseline commit: `9dd711b`
- Implementation identity: `head=086317c baseline=9dd711b files=28 diff=e3689a89740c untracked=3/e6f3ea60f1a4`
- Before/after identity: the same summary line before and after. No unexpected change.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture: one decision | Search for every use of `Installation.Detect`, `IsMarkedRelease`, `IsTrial`, `Release`, `Development` | Only `Program.cs:29` calls `Installation.Detect` and `RunningCopy.Of`. The data folder, title, icon, shortcut, updates and `/api/info` all read that result | Decided once at run time. The two csproj icon conditions read the same MSBuild property, because the icon is fixed at compile time. No second rule in the backend. The update panel still uses the old rule: ANALYSIS-003 |
| Can an unmarked release be published | Read `package.ps1`, `validate.yml`, `release.yml`, `smoke-package.ps1` | `release.yml` publishes only the `windows-release` artifact of the Validate run that it calls. Validate calls `package.ps1` with no trial switch, then runs `smoke-package.ps1` with the default kind (`release`) before the upload step | No path found. A missing mark stops the job before the upload |
| Can a trial be marked as a release | Same files, `RunningCopy.Of` | `package.ps1:75` adds the property only without `-AllowDirty` and `-TrialFeed`; `-TrialKey` alone is refused earlier. `RunningCopy.Of` also treats a trial feed as a development build | No path found |
| What the description check sees | Read `assert-release-description.ps1` | It accepts an `-AllowDirty` package from a clean tree, because the description has no trace of the switch | No finding: the smoke test checks the same package, and no workflow uses `-AllowDirty` |
| Update path from 0.1.x | Read `VersionLauncher`, `Installation`, `Program.cs`, `docs/releases.md` | The launcher at the top of the installation is never replaced by an update and does not read the kind. The first marked version runs from `versions/<v>/`, so it is a release, uses `ZeusApps.Git` and writes `.started`. Restart now passes the data folder explicitly. The marker depends on the installation alone | The path holds by source reading. Not run: it needs a signed release or a trial feed, and trial packages are not marked |
| Stale mark or icon | Measured on Windows in a disposable copy without `.git`: five publishes of the launcher (`-c Release -r win-x64 --self-contained`, single file) in one source tree: unmarked, marked, unmarked, marked, then unmarked into the fourth output folder | Each time the Core assembly had or lacked the mark as expected, and the program file had the matching icon (badge pixel `#7C3AED`, or `#DB6322` without the badge) | No stale result for the launcher and Core. The app project uses the same property and metadata; its result is inferred, not measured |
| Icons | Read the `.ico` directories | Both files hold 16, 24, 32, 48, 64 and 256 pixels | As designed. The drawing was not judged |
| Complexity and duplication | Read the full diff | `RunningCopy` is 18 lines with one pure function. The title and the folder name each have one source | One possible simplification: ANALYSIS-005 |
| Performance | Source reading | The mark is read once per process. The two new images add 49,570 bytes, uncompressed, to each package | Hypothesis: no noticeable effect on the start. Not measured, and no measurement is worth it |

The full test suites, the app, the smoke scripts and macOS were not run. QA runs the suites.

## Findings

### ANALYSIS-001: The maintainer's release checklist now fails at its local package check

- Severity: warning
- Related task / requirement: 1.6, 1.7, design decision 5
- Locations: `docs/releases.md:75`; `scripts/smoke-package.ps1` (`-ExpectedKind`, default `release`)
- Observation: Step 3 of the checklist makes a package with `-AllowDirty` and then runs `./scripts/smoke-package.ps1 -Package <that zip>`. That package is now a development build and the script expects a release by default, so the step ends with "The package ran as a development build, but a release build was expected." The same file (line 7) says that the commit of an `-AllowDirty` package ends in `-modified`. On a clean tree it does not. `docs/releases.md` was not in the developer's permitted paths.
- Proposed improvement and benefit: Add `-ExpectedKind development` to step 3. In line 7, say that an `-AllowDirty` package is a development build and is never published. The maintainer's next release then follows a checklist that works.
- Behavior-preservation risks: none; documents only. The PM must allow the path.
- Evidence type: source observation
- Verification / measurement plan: Run the two commands of step 3 as written after the fix. QA's run of task 1.6 already covers the script.
- Relationship: none

### ANALYSIS-002: The macOS checklist still names the release's folder for a Mac build

- Severity: warning
- Related task / requirement: 1.7 ("no document still says that a development build shares the installed app's folder"); requirement "Separate development data"
- Locations: `docs/roadmaps/macos-checklist.md:162`, against the new section "Development builds (step 8e)" in the same file
- Observation: The avatar item expects `avatars/` in `~/Library/Application Support/ZeusApps.Git`. Every Mac build is a development build, so the folder is now `ZeusApps.Git.Development`. The new section asks the person to check that `ZeusApps.Git` stays unchanged. The two items contradict each other, and the avatar item would be reported as failed.
- Proposed improvement and benefit: Change the path to `ZeusApps.Git.Development`. One word.
- Behavior-preservation risks: none
- Evidence type: source observation
- Verification / measurement plan: Search `docs/` for `Application Support/ZeusApps.Git` and check each result.
- Relationship: none

### ANALYSIS-003: The old rule "a development build has no installation and never updates" remains in the update panel and in comments

- Severity: suggestion
- Related task / requirement: 1.3, 1.5
- Locations: `ui/src/app/layout/update-panel/update-panel.html:5`; `src/ZeusApps.Git.Core/Distribution/Installation.cs:224`; `src/ZeusApps.Git.Server/ZeusApps.Git.Server.csproj:17`; `src/ZeusApps.Git.Server/Updates/UpdateManager.cs:32-33`; `ui/src/app/core/api-client.ts:31`; `ui/src/app/state/with-updates.ts:9`
- Observation:
  - The update panel adds "(development build)" only when `installed` is false. For a trial-feed package it shows "Switchyard 0.1.0" with no marker, while the title and the status bar say "development build". The specification asks only for the title and the status bar, so this is not a violation.
  - `Installation.Detect` is described as "null for a development build". It is now non-null for an `-AllowDirty` and a trial-feed package, which are development builds. A reader who trusts the comment would use it as the release test again.
  - The Server project file says that a build without the trial properties "is the release build". Without the release mark it is a development build.
  - The other three comments say that `installed` is false for a development build, or that only an installed release updates. A trial-feed package is the exception.
- Proposed improvement and benefit: Correct the six places with no new code: use `store.development()` for the panel's suffix, and one corrected sentence in each comment. If only one is changed, change `Installation.cs:224`.
- Behavior-preservation risks: The panel's text changes only for a trial-feed package. The panel's specs stub the update state, so check that their store also has `development` set where they expect the suffix.
- Evidence type: source observation
- Verification / measurement plan: The unit spec of the panel and `ui/e2e/app-updates.spec.ts`, if the panel changes. No new test.
- Relationship: none

### ANALYSIS-004: The profile's safety rule names only the release's data folder

- Severity: suggestion
- Related task / requirement: 1.2, 1.7
- Locations: `.agents/profile.md:73`
- Observation: The rule says never to use "the default data folder (`ZeusApps.Git` ...)". The builds that specialists start now use `ZeusApps.Git.Development` by default. That folder will hold the user's own development tabs and settings.
- Proposed improvement and benefit: Name both folders in the rule. Agents then protect the folder that their builds would really open.
- Behavior-preservation risks: none. Only the PM writes this file.
- Evidence type: source observation
- Verification / measurement plan: reading
- Relationship: none

### ANALYSIS-005: The shortcut's method has two optional folder parameters, one only for tests

- Severity: suggestion (optional)
- Related task / requirement: 1.3
- Locations: `src/ZeusApps.Git.Desktop/StartMenuShortcut.cs:20-36`; `tests/ZeusApps.Git.Tests/InstalledReleaseTests.cs`, the two new tests of `StartMenuShortcutTests`
- Observation: `EnsureForInstallation` takes `folderOverride` (from `--start-menu`) and `userStartMenu` (only tests give it). Both are `string?` with a different meaning, and the kind of build is a third input to the same choice. The two new tests write real shortcut files on Windows only to check which folder was chosen.
- Proposed improvement and benefit: Choose the folder in one small pure function (kind, given folder, user's folder; null means no shortcut), and pass the result to a method that takes one folder. This removes the test-only parameter and lets one table test replace the two tests, on both systems. Size: about 15 to 25 lines fewer, mostly in tests.
- Behavior-preservation risks: A development package must still not claim the shortcut when it writes none. Keep the early return before `ClaimStartMenuShortcut`. If the step has no other code fix, leave this as it is: the present code is correct.
- Evidence type: source observation
- Verification / measurement plan: The existing shortcut tests and the package smoke test.
- Relationship: none

## Re-verification

None: no finding was assigned for a recheck.

## Assessment and limitations

- The change follows the design. The kind is decided once, the safe direction is the default (an unmarked build never opens the user's data), and the check that a release is marked runs before anything can be published.
- Considered and not raised:
  - `LocalServerOptions.Release` and `.Development` are two options for one fact, and passing `RunningCopy` would join them. The trial-feed package needs both values, the comments explain them, and only `Program` sets them for real use.
  - The mark is on every assembly although only Core reads it. The measurement shows that this is what refreshes the program files' icons.
  - The `trialFeed` guard in `RunningCopy.Of` covers a build that `package.ps1` cannot make. The specification states the rule, and the guard is one term.
- Not checked: macOS, the real window, the Dock and bundle icons, an update from an installed 0.1.x to a marked version, and the app project's program file after a switch of the property.
- Unexpected writes: none. The disposable copy for the measurement was outside the repository, had no `.git`, and is deleted.
- Decision needed: whether the fix run may edit `docs/releases.md` (ANALYSIS-001). ANALYSIS-004 is the PM's own file.
