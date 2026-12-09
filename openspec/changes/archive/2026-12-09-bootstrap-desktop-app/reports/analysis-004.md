> Saved by the orchestrator. The reviewer's write was refused by its client, so its returned text is stored here verbatim.
> Reviewer: A4 / code-analyzer. Client: Claude Code 2.1.340, subagent, auto mode. Model: claude-opus-5-5.
> Refusal message as returned by the reviewer: "Subagents should return findings as text, not write report files. Include this content in your final response instead."

# Analysis report: bootstrap-desktop-app / 004

## Review target

- Reviewer / role: A4 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.340 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-09T10:07Z to 10:15Z
- Change root / assignment: `openspec/changes/bootstrap-desktop-app` / A4, milestone review of round D2
- Task and requirement references: [tasks](../tasks.md) 5.0-5.3, 6.1, 6.2, 7.1; [design](../design.md) decisions 6 and 7; [app-shell](../specs/app-shell/spec.md) and [development-builds](../specs/development-builds/spec.md) specs; recheck of ANALYSIS-010 from [analysis-001](analysis-001.md)
- Scope and relevant neighboring paths:
  - `ui/`: `package.json`, `angular.json`, `playwright.config.ts`, `scripts/stamp.mjs`, `src/` (store, core services, components, styles), `e2e/`
  - `scripts/build.ps1`, `scripts/smoke-test.ps1`
  - `.github/workflows/validate.yml`
  - `docs/architecture.md`, `docs/development.md`, `README.md`
  - Neighbors read: `src/ZeusApps.Git.Server/ZeusApps.Git.Server.csproj` (interface build targets), `src/ZeusApps.Git.Server/LocalServer.cs` (preference limits), `src/ZeusApps.Git.Desktop/WindowPlacement.cs` (window minimum), `docs/roadmaps/v1.md`
- Baseline commit: 79fc2af, clean for the reviewed paths
- Implementation identity: `./scripts/review-identity.ps1 -Baseline 79fc2af -Paths src tests ui scripts .github docs README.md`, before the analysis:
  - HEAD 79fc2afe8c77f75e646c460c2daf9305418501b3
  - no manifest entries; tracked diff SHA-256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 (empty); no untracked files
  - `Summary: head=79fc2af baseline=79fc2af files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc`
- Before/after identity: the same command after the analysis printed the same summary line. Outside the reviewed paths, only the orchestrator's `tasks.md` and `reports/findings.md` and QA's new `screenshots/qa-004-*.png` changed.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md) to [analysis-003](analysis-003.md); ANALYSIS-010 rechecked. ANALYSIS-015 and ANALYSIS-024 were not repeated.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture: decision 7 | Read every file in `ui/src/app`. Searched `layout/`, `shared/` and `app.ts` for `fetch`, `HttpClient`, `ApiClient`, `LiveConnection`, `signalr` and `localStorage` | No matches. Four containers inject `AppStore`: tab bar, workspace, main view and status bar. `shared/` and `git-missing` use only `input()` and `output()`. `app` only arranges the areas. The store is one root `signalStore` with four `with-*` features, and HTTP and SignalR stay in `core/` | Conforms. Two small departures: ANALYSIS-050 (view state in the store) and ANALYSIS-051 (state nobody reads) |
| ANALYSIS-010 recheck | Read `live-connection.ts`, `with-connection.ts`, `app.store.ts` and their specs; `npm test` | See Re-verification | verified |
| Duplication | Compared the store specs with the browser tests. Compared the constants in the interface with C#. Compared the two CI jobs | The 800-pixel minimum appears in both `WindowPlacement.MinimumWidth` and `workspace.ts:13`, with a comment linking them. If the C# value changes, the layout still works and only the scaling point moves, so this is no finding. The e2e `defaults` repeat the default sizes as test data. Tests that cover the same behavior twice: ANALYSIS-052. CI: ANALYSIS-053 | ANALYSIS-052, ANALYSIS-053 |
| Simplification | Searched for unused state, methods, tokens and environment variables, and for features that no requirement asks for | `infoStatus` and `LiveConnection.close()` are unused, and two environment variables have no user (ANALYSIS-051). License collection in `build.ps1` (ANALYSIS-054). A build stamp sits next to an output that can do the same job (ANALYSIS-055). 6 of the 21 color tokens per theme have no user yet: `accent-bg`, `success-bg`, `danger`, `danger-bg`, `danger-border` and `scrim`. They cost 12 lines, step 2 will probably use them, and the contrast test covers them, so this is no finding | ANALYSIS-051, 054, 055 |
| Complexity | Read the `Workspace` sizing, `withPreferences` saving and `LiveConnection` retries | Workspace: sizes are clamped to limits that shrink below 800 pixels, and both panels give up room in proportion. Division by zero cannot happen, because the room is never smaller than the two minimums. The shrinking limits are needed for page zoom in the webview as well as for a window below its minimum, so they are not a safeguard for a path the user never hits. The save loop merges changes and retries; one flag guards against a second loop running at the same time | No finding |
| Unload flushing | Read `app.store.ts:36-39` | `pagehide` and `visibilitychange` both flush. WebKit has not always sent `visibilitychange` when a page unloads, so keeping both is justified. The `saving` flag makes the second call harmless. **Hypothesis, not tried:** when Photino closes the window, the save that waits up to 300 ms may never be sent. At worst that loses the last 300 ms of a drag | No finding |
| Build and CI structure | Read `build.ps1`, `smoke-test.ps1` and `validate.yml` | The steps match tasks 6.1 and 6.2 and design decision 6. The macOS job smoke-tests the framework-dependent build, and the Windows job smoke-tests the self-contained folder. Both are sensible. Third-party actions are pinned by SHA, and credentials are not persisted. Notes on triggers and duplication are in ANALYSIS-053. Under the macOS rules, shell commands are portable and paths use forward slashes. The macOS job was judged **by reading only** | ANALYSIS-053 |
| Docs | Read `docs/architecture.md`, `docs/development.md` and `README.md` against the code | The interface section and command table match the code. One rule contradicts the code, and two sentences state a macOS CI run that has not happened yet (ANALYSIS-056). The outdated lines 33 and 37 are ANALYSIS-024 and were not repeated | ANALYSIS-056 |
| Tests | `npm test` in `ui/` | 9 files, 81 of 81 tests passed in 2.0 s on Windows. The browser tests were not run, because QA runs them at the same time on the same target | Windows only |
| Performance | Looked at the built interface (`ui/dist/ui/browser`, an ignored output) and the code | Measured: `main-*.js` is 196,926 bytes and the styles are 2,378 bytes, far under the 1 MB warning budget. Each pointer move during a drag patches one store value and resets one timer. Resizing the window sets one signal. Nothing points to a cost worth measuring | No finding |

## Findings

### ANALYSIS-050: The git check counter is view state in the store, and a reconnect makes it show "Git was still not found." without the user doing anything

- Severity: suggestion
- Related task / requirement: 5.0, 5.3; app-shell "Git detection" and "Lost connection"; `docs/development.md` (Interface: "State that one component needs alone stays in that component")
- Locations: `ui/src/app/state/with-git-status.ts:10`, `:26`; `ui/src/app/layout/main-view/main-view.html:7`; `ui/src/app/state/app.store.ts:17-19`
- Observation:
  - `gitChecks` counts every finished `checkGit` call. Its only reader is `main-view.html:7`, which shows "Git was still not found." when the count is above 1, meaning that the user chose Check again.
  - `refresh()` also calls `checkGit()` each time the live connection comes back.
  - If git is missing and the connection drops and returns, the count reaches 2 and the message appears, although the user did not choose Check again.
  - The same happens at startup if the first connection attempt fails and a later one succeeds after the first git check finished.
  - The count serves one message in one component. That is the kind of state the development guide keeps in the component.
- Proposed improvement and benefit:
  - Remove `gitChecks` from the store.
  - Give `MainView` a local `checkedAgain` signal. Set it when `checkAgain` is emitted, and pass `[stillMissing]="checkedAgain()"`. The existing `!checking()` condition in `git-missing.html` already hides the message while a check runs.
  - This is about 3 lines changed. The message then means what it says, and the store loses one field.
- Behavior-preservation risks: the browser test "without git ... Check again" should still pass unchanged. `with-git-status.spec.ts` does not assert `gitChecks`.
- Evidence type: source observation; the reconnect sequence was traced by reading and not run
- Verification / measurement plan: the existing browser test in `e2e/status.spec.ts:6`. No new test is required.
- Relationship: new; side effect of the ANALYSIS-010 fix (refresh on reconnect)

### ANALYSIS-051: Unused state, an unused method and two undocumented environment variables in the interface

- Severity: suggestion
- Related task / requirement: 5.0; simplification standing goal
- Locations:
  - `ui/src/app/state/with-app-info.ts:5`, `:9`, `:15`, `:19` (`InfoStatus`, `infoStatus`)
  - `ui/src/app/core/live-connection.ts:36`, `:41`, `:46`, `:54-58`, `:61` (`close()` and the `this.hub === hub` guards)
  - `ui/e2e/app.ts:87-88` (`SWITCHYARD_EXECUTABLE`); `ui/playwright.config.ts:14` (`SWITCHYARD_BROWSER_CHANNEL`)
- Observation:
  - No component or template reads `infoStatus`. Only `with-app-info.spec.ts:21`, `:30` and `app.store.spec.ts:47` assert it. When the info request fails, the user sees an empty name and no version, not a state. That is also below the rule "A failing part shows its own state".
  - Nothing in the product or the tests calls `LiveConnection.close()`. `open()` is called once per page, from `AppStore.start`, so the `this.hub` field and its three guards only matter for `close()` or for a second `open()`, and neither happens.
  - No script, CI step or document sets `SWITCHYARD_EXECUTABLE` or `SWITCHYARD_BROWSER_CHANNEL`. Windows 11 always has Edge, and CI uses the default build path.
- Proposed improvement and benefit:
  - Remove `infoStatus` and `InfoStatus`, about 4 lines and two assertions. The info comes from the same process as the page, so a failed info request with a working connection is not a path the user hits. Showing the failure instead would be the other choice, but no requirement asks for it.
  - Remove `close()`, the `hub` field and its guards. `onclose` then always restarts `connectFirst`, and the loop in `connectFirst` runs until `start()` succeeds. About 8 lines.
  - Remove both environment variables, or document `SWITCHYARD_EXECUTABLE` in `docs/development.md` if running the browser tests against `artifacts/` is wanted. 2 lines.
- Behavior-preservation risks: none for the user. If a later step needs to close the hub, for example to switch repositories, it adds `close()` back together with its caller.
- Evidence type: source observation, with a search of `ui/`, `scripts/`, `.github/` and `docs/`
- Verification / measurement plan: `npm test` and the browser tests pass after the removal
- Relationship: new

### ANALYSIS-052: Four behaviors are tested twice, once in the store specs and once in the browser tests

- Severity: suggestion
- Related task / requirement: 5.0-5.3; project facts, Tests ("One test per behavior"); `docs/development.md` (Tests, "at the lowest layer that shows it")
- Locations and observation:
  - The theme attribute: `ui/src/app/core/document-theme.spec.ts:4` and `ui/src/app/state/app.store.spec.ts:65-75` both check that light sets `data-theme` and system removes it. The store test goes through `applyTheme`, so it covers the whole function. The browser tests in `e2e/theme.spec.ts` check it a third time, from the user's side.
  - One save per drag: `ui/src/app/state/with-preferences.spec.ts:36` checks the debounce. `e2e/layout.spec.ts:44-45` and `:57` count the PUT requests of a real drag again. The browser assertion also depends on the 40 mouse moves arriving less than 300 ms apart, which makes it a hidden timing dependency.
  - A failing git check does not stop the connection: `ui/src/app/state/app.store.spec.ts:39-48` and `e2e/status.spec.ts:37-44`. The browser test is also the only check of the "Git could not be checked" heading, which is worth keeping.
  - The refresh on reconnect: `app.store.spec.ts:50-63` checks that git and the info are read again. `e2e/status.spec.ts:66-72`, `:77` and `:84` count the git requests again. The browser test's required part is the status text: lost, then connected again.
- Proposed improvement and benefit:
  - Delete `document-theme.spec.ts` (14 lines). The store test keeps both cases.
  - In `e2e/layout.spec.ts`, drop the `saves` counter (3 lines) and keep the resize and the saved value.
  - In `e2e/status.spec.ts:37`, keep only the heading assertion, or move the heading check into the "without git" test and delete this test (8 lines).
  - In `e2e/status.spec.ts:65`, drop the `gitChecks` counting (about 6 lines).
  - Each browser test then checks what the user sees, and each policy is tested once.
- Behavior-preservation risks: none in the product. The policies stay covered by the unit tests named above.
- Evidence type: source observation
- Verification / measurement plan: `npm test` and `npm run test:e2e` pass
- Relationship: new

### ANALYSIS-053: CI runs twice for a pushed pull request branch, has an unused trigger, and checks formatting twice

- Severity: suggestion
- Related task / requirement: 6.2, 6.3
- Locations: `.github/workflows/validate.yml:2-6`, `:9-11`, `:49-51`, `:108-110`
- Observation:
  - `push` on every branch together with `pull_request` starts two runs for each push to a branch that has an open pull request. The concurrency group uses `github.ref`, which is `refs/heads/<branch>` for one and `refs/pull/<n>/merge` for the other, so neither cancels the other. On macOS that doubles the most expensive job.
  - No workflow calls `workflow_call`. The only workflow is `validate.yml`, and a release workflow is planned for step 12.
  - `dotnet format --verify-no-changes` gives the same answer on both systems, because `.gitattributes` makes every checkout use LF. On macOS it repeats the Windows result. The interface unit tests look platform-independent too, but roadmap decision 1 requires the tests on both systems, so they stay.
  - The two jobs repeat 10 steps word for word. A matrix would need `if:` conditions on 5 platform-specific steps. That is not clearly simpler, so it is not proposed.
- Proposed improvement and benefit:
  - Limit `push` to `main` (or to `main` plus `change/**` if the user does not open pull requests), so that one push gives one run.
  - Remove `workflow_call` until step 12 adds a caller. When it does, check that the caller and this workflow do not share a concurrency group.
  - Remove the Formatting step from the macOS job (3 lines).
  - Benefit: fewer macOS runner minutes. If the repository is private, GitHub bills macOS minutes at a higher rate. That depends on the visibility the user picks in task 6.3.
- Behavior-preservation risks:
  - With `push` limited, a branch without a pull request gets no CI until it is merged or a pull request is opened. The user decides whether that suits how they work.
  - A formatting difference that appears only on macOS is not possible under the LF rule.
- Evidence type: source observation of the workflow and of documented GitHub Actions trigger behavior. The saved time is a **hypothesis**: there has been no CI run yet.
- Verification / measurement plan: after task 6.3, open one pull request and count the runs per push before and after the change
- Relationship: new

### ANALYSIS-054: `build.ps1` collects license files although no requirement asks for it, and a package with a new license type stops the build

- Severity: suggestion
- Related task / requirement: 6.1; development-builds "Self-contained Windows build"
- Locations: `scripts/build.ps1:10`, `:27-39`, `:41-92`, `:103`; `scripts/licenses/Apache-2.0.txt`; `docs/architecture.md:64`
- Observation:
  - About 70 of the script's 117 lines, plus the Apache license text file, build a `licenses/` folder from `switchyard.deps.json`, the NuGet cache and `3rdpartylicenses.txt`.
  - The proposal, design, specs and tasks do not ask for this. The build goes to the user's own machines, and versioned releases are step 12.
  - The function throws, and the development build fails, when a package uses a license expression other than MIT or Apache-2.0 without its own license file (line 81), or when a package folder is missing from the cache (line 56). Adding a package with, for example, a BSD license would therefore break `build.ps1` and the Windows CI job until the script is changed.
- Proposed improvement and benefit:
  - Decision for the user. Either remove `Add-Licenses`, the MIT text, `scripts/licenses/` and the sentence in `docs/architecture.md:64`, and move license collection to step 12 with the release work; or keep it and record the reason in the design.
  - Removal halves the script and takes away a failure path that has nothing to do with whether the build runs.
- Behavior-preservation risks: the zip no longer contains license texts. That matters only if the zip is given to other people before step 12.
- Evidence type: source observation
- Verification / measurement plan: `./scripts/build.ps1` and the smoke test of the built folder still pass
- Relationship: new

### ANALYSIS-055: The interface build writes a separate stamp file, although the build's own `index.html` could serve as the output

- Severity: suggestion (low value)
- Related task / requirement: 1.3, neighbor of 6.1
- Locations: `ui/scripts/stamp.mjs`; `ui/package.json:6`; `src/ZeusApps.Git.Server/ZeusApps.Git.Server.csproj:13`
- Observation:
  - MSBuild compares the interface sources with `dist/ui/build.stamp`, which `stamp.mjs` writes after `ng build`. That is a second mechanism for something the build already produces.
  - `ng build` with the application builder empties `dist/ui` and writes `browser/index.html` afresh on every successful build. `CollectUiAssets` already treats that file as the sign of a finished build.
- Proposed improvement and benefit: use `$(UiRoot)/dist/ui/browser/index.html` as the target's `Outputs`, delete `stamp.mjs`, and change the build script to plain `ng build`. That removes one file and one step.
- Behavior-preservation risks: if `ng build` could fail after it has written `index.html`, a failed build would count as finished, and the next `dotnet build` would embed partial output. **Hypothesis, not tried:** the application builder writes its output only after the build succeeds.
- Evidence type: source observation; the builder's write order is a hypothesis
- Verification / measurement plan: put a type error into one component and run `npm run build`. Check that `dist/ui/browser/index.html` does not exist afterwards. Then run `dotnet build` twice with no change and check that the interface build is skipped the second time.
- Relationship: new; separate from ANALYSIS-015, which is about the `npm ci` condition in the same target

### ANALYSIS-056: The development guide requires a spec for every component, and two documents state a macOS CI run that has not happened

- Severity: suggestion
- Related task / requirement: 7.1, 7.2
- Locations: `docs/development.md:43`; `docs/architecture.md:68`; `README.md:7`
- Observation:
  - `docs/development.md:43` says every component has "its unit spec next to it". None of the ten components has one. The same guide says that browser tests cover what a user sees, and that one test covers each behavior at the lowest layer. The components are covered that way today. Two rules therefore disagree, and the code follows the second.
  - `docs/architecture.md:68` says "On macOS only CI has run the app so far". `README.md:7` says that macOS "is built and tested in CI". Task 6.3 has not run yet, there is no GitHub repository, and no CI run exists. Until then the app has never run on macOS at all.
- Proposed improvement and benefit:
  - Change the component sentence to "its files and, when it has logic of its own, its unit spec next to it", or drop the spec clause.
  - Word the two macOS sentences as a plan until task 6.3 has passed, or correct them in task 7.2 with the real CI result.
- Behavior-preservation risks: none
- Evidence type: source observation; tasks 6.3 and 7.2 are unchecked in `tasks.md`
- Verification / measurement plan: review the edited lines
- Relationship: new; not part of ANALYSIS-024, which covers `docs/architecture.md:33` and `:37`

## Re-verification

Checked against `head=79fc2af baseline=79fc2af files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc`.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-010 | the identity above | Each of the four points in analysis-001 is addressed. (1) `connectLive`'s single promise has been replaced by `LiveConnection.open(handlers)` with `connected` and `lost` callbacks, and `withConnection` turns them into `connecting`, `connected` and `lost` (`live-connection.ts:39-52`, `with-connection.ts:13-21`). (2) The retry policy never ends: `reconnectDelay` always returns a delay, from 0.5 s doubling up to 15 s, and is used by both the automatic reconnect and the first-connection loop. `onclose` starts over if the policy ever ends (`live-connection.ts:16-18`, `:27`, `:45-49`, `:60-71`). (3) `start()` opens the connection before, and independently of, the info and git requests (`app.store.ts:27-30`). (4) A return after a loss calls `refresh()`, which reads the info and git status again and saves pending preferences (`app.store.ts:17-19`, `with-connection.ts:16-18`). Unit tests "keeps trying after failed first attempts", "reports a drop and the return of the connection", "shows a loss and tells when the connection is back" and "reads git and the info again when the connection returns" passed in `npm test` (81/81). The browser test `e2e/status.spec.ts:65` covers the user-visible loss and recovery; it was not run here | verified. Side effect noted as ANALYSIS-050 |

## Assessment and limitations

**Scope covered.** I covered the interface, store, components, themes, browser tests, build script, smoke test script, CI workflow and the three documents at 79fc2af.
- Design decision 7 is followed. No component calls HTTP or the live connection. The store has the four planned features, and the parts do not block each other.
- The build script and CI cover what tasks 6.1 and 6.2 ask for.
- ANALYSIS-010 is fixed.
- All seven new findings are suggestions. None blocks the milestone. In order of value:
  - ANALYSIS-050: a visible wrong message after a reconnect, a 3-line fix.
  - ANALYSIS-053: CI triggers. Best settled before task 6.3, because it affects the first CI runs and runner minutes.
  - ANALYSIS-054: needs the user's decision on license collection.
  - ANALYSIS-051, ANALYSIS-052 and ANALYSIS-056: small removals and wording.
  - ANALYSIS-055: optional, after its hypothesis is checked.

**Not performed.**
- Nothing was run on macOS. The macOS job, WebKit behavior and the unload flush were judged by reading only.
- The browser tests, `build.ps1`, the smoke test and the format check were not run. QA reviews the same target at the same time, and those runs would compete with it for build outputs and the real window. Only `npm test` was run, on Windows.
- Performance: only the bundle size was measured, from the existing ignored build output. The CI-minute and unload-save points are hypotheses.
- No primary documentation was fetched. The GitHub Actions trigger behavior in ANALYSIS-053 is well documented, but it was not re-read for this report.

**Unexpected writes.** None in the reviewed paths, and the identity matched before and after. `npm test` rebuilt its own ignored test bundle.

**Decisions needed.**
- ANALYSIS-054: whether development builds collect license texts now or from step 12.
- ANALYSIS-053: which branches CI runs on for push. The orchestrator owns triage.
