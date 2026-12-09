> Saved by the orchestrator. The reviewer's write was refused by its client, so its returned text is stored here verbatim.
> Reviewer: A5 / code-analyzer. Client: Claude Code 2.1.340, subagent, auto mode. Model: claude-opus-5-5.
> Refusal message as returned by the reviewer: "Subagents should return findings as text, not write report files. Include this content in your final response instead."

# Analysis report: bootstrap-desktop-app / 005

## Review target

- Reviewer / role: A5 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.340 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-09T10:20Z to 10:24Z
- Change root / assignment: `openspec/changes/bootstrap-desktop-app` / A5, fix-tier recheck of round D6
- Task and requirement references: [tasks](../tasks.md) 4.3, 6.1, 6.2, 6.3, 7.1, 7.2; [design](../design.md) decision 5; ANALYSIS-024 from [analysis-002](analysis-002.md); ANALYSIS-053, 054 and 056 from [analysis-004](analysis-004.md); user decisions of 2026-12-09 recorded in [findings](findings.md) (CI on every branch push without a `pull_request` trigger, no `workflow_call`, no macOS format step; license collection moved to roadmap step 12)
- Scope and relevant neighboring paths:
  - `.github/workflows/validate.yml`, `scripts/build.ps1`, deleted `scripts/licenses/Apache-2.0.txt`
  - `docs/architecture.md`, `docs/development.md`, `README.md`
  - `src/ZeusApps.Git.Desktop/TrialHostFeatures.cs` (new), `PhotinoWindowHost.cs`, `StartupOptions.cs`, `Program.cs`; `tests/ZeusApps.Git.Tests/StartupTests.cs`
  - Structural notes only: `ui/src/app/state/with-git-status.ts`, `ui/src/app/layout/main-view/*` (the ANALYSIS-050 fix, owned by QA)
  - Neighbors read: `src/ZeusApps.Git.Server/LocalServer.cs` (cookie rule), `src/ZeusApps.Git.Desktop/IWindowHost.cs`, `docs/roadmaps/v1.md` (steps 2 and 12), `design.md`, `ui/e2e/status.spec.ts`
- Baseline commit: 79fc2af, dirty tree
- Implementation identity: `./scripts/review-identity.ps1 -Baseline 79fc2af -Paths src tests ui scripts .github docs/architecture.md docs/development.md README.md`, before the analysis:
  - HEAD 79fc2afe8c77f75e646c460c2daf9305418501b3
  - Manifest:
    - `?` `src/ZeusApps.Git.Desktop/TrialHostFeatures.cs`, `ui/src/app/layout/main-view/main-view.spec.ts`
    - `D` `scripts/licenses/Apache-2.0.txt`
    - `M` `.github/workflows/validate.yml`, `README.md`, `docs/architecture.md`, `docs/development.md`, `scripts/build.ps1`, `src/ZeusApps.Git.Desktop/PhotinoWindowHost.cs`, `Program.cs`, `StartupOptions.cs`, `tests/ZeusApps.Git.Tests/StartupTests.cs`, `ui/src/app/layout/main-view/main-view.html`, `main-view.ts`, `ui/src/app/state/with-git-status.ts`
  - Tracked diff SHA-256 768c9970297515c51bdaace961987c78bbc735d5da044aad216acd6faefb7417
  - Untracked: e3eb96a04b5f... `TrialHostFeatures.cs`, ab86d11f03f4... `main-view.spec.ts`
  - `Summary: head=79fc2af baseline=79fc2af files=15 diff=768c99702975 untracked=2/78ba82ed75bf` (matches the assignment)
- Before/after identity: the same command after the analysis printed the same summary line. Outside the reviewed paths, QA's new `screenshots/qa-005-trial-panel.png` appeared; nothing else changed.
- Prior reports / rechecked findings: [analysis-002](analysis-002.md) (ANALYSIS-024), [analysis-004](analysis-004.md) (ANALYSIS-053, 054, 056)

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Rechecks | Read the diff against 79fc2af and each edited file in full | See Re-verification | 053, 054 and 056 verified; 024 verified for the docs, with one sentence left in `design.md` |
| Leftovers of removed features | `grep -rn -i "licenses\|Add-Licenses\|3rdparty"` over `scripts`, `.github`, `docs`, `README.md` and the change's specs, design, proposal and tasks | No matches. `build.ps1` still uses `$repository` (for `Push-Location`), so no dead variable remains. `workflow_call`, `pull_request` and the macOS Formatting step are gone, and nothing refers to them | No leftovers |
| Trial aid: isolation | Read `TrialHostFeatures.cs` and every `TrialHostFeatures` / `trial-host-features` reference (`git grep`) | One new file, all of it inside `#if DEBUG`, declared `internal static`. Hooks: a property and a 7-line branch in `PhotinoWindowHost.cs:13-16` and `:41-50`; one initializer line in `Program.cs:74-76`; the option, its parse case and a combination check in `StartupOptions.cs:14-18`, `:35-39` and `:48-54`; one test; one sentence in `docs/development.md`. No server, interface or Core file is touched | Isolated |
| Trial aid: compiled out of Release | Looked for `DefineConstants` or `DEBUG` overrides in every `.props`, `.targets` and `.csproj`. Searched the built assemblies for the type name, the option text, `LoadRawString` and `RegisterWebMessageReceivedHandler` | No overrides. `bin/Release/net10.0/switchyard.dll` contains none of the four. `bin/Debug/net10.0/switchyard.dll` (read only, not rebuilt) contains all four. In Release, `--trial-host-features` falls to the `default:` case and is an error. `StartupTests.The_trial_switch_exists_only_in_debug_builds` asserts this and passed in the Release run | Not in Release |
| Trial aid: server protections | Read `Program.cs`, `PhotinoWindowHost.cs`, `TrialHostFeatures.cs` and the cookie rule in `LocalServer.cs:137-208` | Release: the code does not exist. Debug without the switch: `Load(startUrl)` as before, and no web message handler is registered. Debug with the switch: the server starts with unchanged rules. `CreateConnectUrl()` still makes a token, but the window never loads it, so it expires unused after 60 s and the webview never gets the session cookie. The raw page has no server origin and no cookie, and it makes no request to the server. The message channel runs in the host process, not the server, and answers only `pick-folder` with the chosen path. The page cancels drops at `window` level, so a dropped file cannot replace the page. `SetLogVerbosity(0)` still applies | Cannot weaken the server in either configuration |
| Trial aid: removal and reuse | Counted the hooks; read roadmap step 2 and `docs/architecture.md` "Window host trial" | Removal: delete the file, the test, the docs sentence and the `#if DEBUG` blocks in three files; a search for `TrialHostFeatures` and `trial-host-features` finds all of them. After removal, the `else` before `#endif` in `PhotinoWindowHost.cs:46` leaves the `Load` call in a bare block. That reads oddly but is harmless. The class comment names the file, the call and the option, but not the test or the docs sentence. Reuse: the product page talks to the server over HTTP and the live connection (design decision 7), so step 2 will not use the raw page or the web message channel. The reusable part, `IWindowHost.PickFolderAsync`, is already product code. The trial calls it from a thread-pool thread, which is also where a server request will call it | Easy to remove. The trial gives evidence for step 2, not code for it. No finding |
| Interface (ANALYSIS-050 fix, structure only) | Read the diff and `main-view.spec.ts`; `git grep gitChecks -- ui` | `gitChecks` is gone from the store, and `MainView` owns `checkedAgain`, as the development guide asks. The remaining `gitChecks` matches are a local counter in `e2e/status.spec.ts:66-84`, not the store field. The second unit test, "says it after the user chooses Check again", covers the same behavior as `e2e/status.spec.ts:26-30` | Note for QA: one behavior is tested twice (the ANALYSIS-052 pattern). Not raised as a new finding |
| Checks | `dotnet build -c Release --no-restore`; `dotnet test -c Release --no-build --no-restore`; `./scripts/format.ps1 -Verify`; `npm test` in `ui/` | Build: 0 warnings, 0 errors (already up to date). .NET tests: 88 of 88 passed. Format: exit code 0. Interface tests: 10 files, 83 of 83 passed. All on Windows | Passed on Windows. `bin/Debug` was not rebuilt, because the user may be running it; the existing Debug assembly was inspected |
| macOS | Reading only | The macOS job in `validate.yml` has no formatting step, and its other steps are unchanged. The trial page uses `window.external.sendMessage` and `receiveMessage`, which Photino provides on every platform, and its call to the WebView2-only `chrome.webview` is guarded with optional chaining | Not run on macOS |

## Findings

**No findings.** The trial aid is isolated, Release does not contain it, and it leaves the local server's protections unchanged. No new IDs from ANALYSIS-070 to ANALYSIS-079 were used.

## Re-verification

Checked against `head=79fc2af baseline=79fc2af files=15 diff=768c99702975 untracked=2/78ba82ed75bf`.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-024 | the identity above | `docs/architecture.md:33` now says three things: every endpoint needs the cookie unless it is marked `PublicEndpoint`; only the connect exchange and the interface files are public; and a request that matches no endpoint needs the cookie too. This matches `LocalServer.cs:137-156` (the check) and `:186` and `:208` (the only two `PublicEndpoint` markers, the second on the fallback). `docs/architecture.md:37` keeps "with the logs and the webview's files" and adds the macOS known limitation (the Library folder, which deleting the data folder does not clear), as proposed. Left over: `design.md:79` (decision 5) still says "Webview files also go there, so that a test run cannot touch the user's profile", without the macOS exception. The finding's observation named decision 5, but its proposed improvement named only the docs | verified for `docs/architecture.md`. The orchestrator decides whether `design.md:79` needs the same exception |
| ANALYSIS-053 | the identity above | `validate.yml:2-4` has only `push` with `branches: ['**']`; `pull_request` and `workflow_call` are removed. The concurrency group is `validate-${{ github.ref }}` (line 8). With one trigger, each push starts one run, and a newer push to the same branch cancels the older run. Dropping `github.workflow` from the group is safe while this is the only workflow; step 12's release workflow must use its own group. The Formatting step remains only in the Windows job (`:47-49`). The CI section of `docs/development.md` states the trigger, "Only Windows checks the formatting" and "No run has happened yet". The workflow was checked by reading; no YAML parser or actionlint was available | verified, with the user's decision applied |
| ANALYSIS-054 | the identity above | `build.ps1` is now 48 lines. `$mitText`, `Add-Licenses`, its call and the sentence in the script's header are removed, and `scripts/licenses/Apache-2.0.txt` is deleted. `docs/architecture.md:64` no longer mentions `licenses/`. `docs/roadmaps/v1.md` step 12 now lists third-party license texts (moved from step 1). No reference to licenses remains in scripts, CI, docs or the change's artifacts. `build.ps1` was not run, because QA owns the build and smoke-test runs on this target. The remaining code (publish, version naming, `.pdb` removal and zip) is unchanged | verified by reading |
| ANALYSIS-056 | the identity above | `docs/development.md:42` now reads "and its unit spec next to it when it has logic of its own". `docs/architecture.md:68` now says CI "is set up to run" the smoke test, that no CI run has happened, and that the app has not run on macOS at all. `README.md:7` says macOS is "planned to be built and tested in CI (the workflow has not run yet)". Each statement matches task 6.3, which is still unchecked | verified. Task 7.2 must update these sentences after the first CI run |

## Assessment and limitations

**Scope covered.** The four rechecks, regressions around them, and the structure of the Debug-only trial aid for task 4.3, at the identity above.

- ANALYSIS-053, 054 and 056 are fixed as proposed and as the user decided. ANALYSIS-024 is fixed in the docs, but one sentence in `design.md:79` still says webview files always go to the data folder.
- The trial aid meets the four points of the assignment:
  - It is isolated: one file plus small `#if DEBUG` hooks in three files.
  - It is compiled out of Release, as the Release assembly and the Release test show.
  - It cannot weaken the server: no server code changes, the unused connect token expires, and the webview holds no cookie in trial mode.
  - It is easy to remove with one search.
- It is not code to carry into step 2. Step 2's folder choice will go through the server and the existing `PickFolderAsync`, not through a web message channel. Two options for the orchestrator:
  - Remove the aid once task 4.3 has recorded its results.
  - Keep it until the macOS trial at milestone C, if the tester is to use it. That trial would need a Debug build, because Release lacks the switch.
  - Either way, the class comment's removal note could also name the test and the docs sentence.
- Structural note for QA on the ANALYSIS-050 fix: the state now lives in `MainView`, as the guide asks. The unit test "says it after the user chooses Check again" covers the same behavior as `e2e/status.spec.ts:26-30`.

**Not performed.**
- Nothing was run on macOS; the macOS job and the trial page's macOS behavior were judged by reading.
- The trial aid was not run, and `bin/Debug` was neither rebuilt nor started.
- The trial calls `ShowOpenFolderAsync` and `SendWebMessage` from the thread pool. I did not check in the library source whether Photino moves these calls onto the window thread. That is a correctness question for the hand trial and QA.
- `build.ps1`, the smoke test and the browser tests were not run, because QA reviews the same target.
- No primary documentation was fetched. The GitHub Actions trigger and concurrency behavior is stated from general knowledge.

**Unexpected writes.** None in the reviewed paths, and the identity matched before and after. The Release build was already up to date, and `npm test` rebuilt only its own ignored test bundle.

**Decisions needed.**
- Whether `design.md:79` gets the macOS exception (the part of ANALYSIS-024 that is left).
- When to remove the trial aid: after task 4.3, or after milestone C.
