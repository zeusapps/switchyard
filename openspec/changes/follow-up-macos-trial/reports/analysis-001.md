# Analysis report: follow-up-macos-trial / Analysis 1

## Review target

- Reviewer / role: code-analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (Agent SDK subagent; client version not exposed to the agent) / auto mode / `claude-opus-5-5`
- Date: 2026-12-19T22:26Z
- Change root / assignment: `openspec/changes/follow-up-macos-trial`, Analysis 1 (milestone tier)
- Task and requirement references: tasks 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 4.1, 5.3; [app-shell](../specs/app-shell/spec.md) (App icon, macOS menu bar), [commit-message-drafts](../specs/commit-message-drafts/spec.md) (Finding the clients), [development-builds](../specs/development-builds/spec.md) (Local macOS app, Restore on a Mac); [design](../design.md) decisions 1–6
- Scope and relevant neighboring paths: Desktop changes of pull request #1 (`git diff 9393bb8..2f5fed2 -- src/ZeusApps.Git.Desktop`); this change's `src/ZeusApps.Git.Desktop/{PhotinoWindowHost.cs, WindowActivation.cs, ObjectiveCRuntime.cs, MacMenu.cs}`, `scripts/build-macos-app.sh`, `ui/src/app/state/{with-drafts.ts, with-drafts.spec.ts, app.store.ts}`, `ui/e2e/draft-after-sign-in.spec.ts`, `tests/ZeusApps.Git.Tests/DraftRunnerTests.cs`, `ui/package-lock.json`, `global.json`. Neighbors read: `src/ZeusApps.Git.Desktop/Program.cs`, `src/ZeusApps.Git.Core/Drafts/{DraftClientService.cs, ProgramLocator.cs}`, `src/ZeusApps.Git.Server/Repositories/DraftEndpoints.cs`, `ui/src/app/core/draft-service.ts`, `docs/architecture.md`, `docs/roadmaps/macos-checklist.md`; Photino.Native's macOS source (upstream `master`, files `Photino.Mac.mm`, `Photino.Mac.AppDelegate.mm`, `Photino.Mac.WindowDelegate.mm`) and the cached `Photino.Native` 4.0.22 `osx-arm64` binary's strings.
- Baseline commit: `05cef39`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 05cef39 -Paths src ui tests scripts README.md docs global.json` → HEAD `05cef3966243154cb27d28a28176891c9d280695`; manifest `? MacMenu.cs, ? ObjectiveCRuntime.cs, ? ui/e2e/draft-after-sign-in.spec.ts, M README.md, M docs/development.md, M global.json, M scripts/build-macos-app.sh, M PhotinoWindowHost.cs, M WindowActivation.cs, M DraftRunnerTests.cs, M ui/package-lock.json, M app.store.ts, M with-drafts.spec.ts, M with-drafts.ts`; tracked diff SHA-256 `a6f7c5d90d7b839c275e96af4876b0721fb627e6dff797fca496789030646045`; untracked `f5c79a9d…` MacMenu.cs, `4981224d…` ObjectiveCRuntime.cs, `c9f6b423…` draft-after-sign-in.spec.ts; summary `head=05cef39 baseline=05cef39 files=14 diff=a6f7c5d90d7b untracked=3/17072b034456`
- Before/after identity: after the analysis the same command gave `head=05cef39 baseline=05cef39 files=14 diff=a6f7c5d90d7b untracked=3/17072b034456`. Identical; no unexpected mutation.
- Prior reports / rechecked findings: PR #1's [QA 1](../../archive/2026-12-19-run-on-macos/reports/qa-001.md); rechecked PR1 QA-001, QA-002, QA-003, QA-005 (structural) and PM-002 (by reading code), per the [ledger](findings.md).

No Mac was available. Everything about runtime behavior on macOS below is a source observation or a hypothesis for the tester, never a measurement.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Objective-C interop (arm64 ABI) | Read `ObjectiveCRuntime.cs`, `MacMenu.cs`, `WindowActivation.cs` | All `objc_msgSend` overloads are non-variadic P/Invoke prototypes with pointer-sized arguments (`IntPtr`, `nuint`) or a 1-byte `bool` (`I1`), which is what arm64 requires (no variadic stack spill). `initWithTitle:action:keyEquivalent:` takes three pointer arguments (x2–x4). Void-returning selectors declared as returning `IntPtr` are harmless. | Correct by inspection |
| Ownership / autorelease | Read code; Photino.Native `Photino::Register` | `NewString` returns an autoreleased `NSString` and frees its UTF-8 copy. Photino's `Register` runs `[NSAutoreleasePool new]` on the main thread before any window, so the autoreleased strings have a pool (never drained: a few bytes, once). `alloc/init` menus, items and the `NSImage` are +1 and never released; they live for the app's life and are created once. `NSMenuItem` copies titles. | No over-release; intentional one-time leaks only |
| Main thread | `Program.cs` lines 14–16, 163, 173; `PhotinoWindowHost.cs` 49–59 | `Main` is synchronous and `[STAThread]`; `host.Run` runs on the main thread; the window-created handler runs synchronously inside `WaitForClose` before `[NSApp run]`; `BringToFront` uses `Invoke`. | Correct |
| Key equivalents / modifier masks | `MacMenu.cs` 14–40 | Command `1<<20`, Shift `1<<17`, Option `1<<19` match `NSEventModifierFlag*`. Redo is `z` + Command+Shift, Hide Others `h` + Command+Option; empty keys skip the mask. | Correct by inspection |
| Undo/redo reaching WKWebView | Reasoning from AppKit responder chain | Items have no target, so `undo:`/`redo:` go to the first responder chain (web view → window, whose undo manager WebKit's editing registers with). Same pattern as other WKWebView hosts' standard Edit menus. | Hypothesis: needs the tester (checklist item "Cmd+Z") |
| Photino re-setting the menu | Photino.Native source (`master`) and 4.0.22 binary strings | `setMainMenu:` appears only in `Photino::Register` (runs once, before the window). `AppDelegate` has only `init`, `applicationDidFinishLaunching:` (makeKeyAndOrderFront, activate), `applicationShouldTerminateAfterLastWindowClosed:`, `dealloc`; the window delegate has no menu code. The 4.0.22 binary references `setMainMenu:` once. Read on upstream `master`, not on the exact 4.0.22 tag. | Replacing the main menu after creation is safe; no reset found |
| App menu title | AppKit behavior | See ANALYSIS-005 | Hypothesis |
| Quit and closing handler | Photino `Photino.Mac.WindowDelegate.mm` | The closing callback runs from `windowWillClose:` only; `terminate:` does not close windows. See ANALYSIS-006 | Hypothesis |
| Re-check rule | Read `with-drafts.ts`, `app.store.ts`, specs, `DraftClientService.RefreshAsync`, `ProgramLocator` | Triggers only when the selected client is missing/signed out or none was found; not before the first answer; in-flight guard and 10 s throttle; `refresh=true` makes the server `Forget` the program search and rerun each client's own check, so the rule is the same for Claude Code and Codex (parity holds). Cost per look: each installed client's status and version processes, plus a login-shell lookup (5 s cap) per missing client on macOS, at most every 10 s and only while Draft is unavailable. | Correct; see ANALYSIS-003, ANALYSIS-004 |
| Install swap under failure | Read `build-macos-app.sh` 48–52, 97–117; `bash -n` | Copy to `.new`, move installed to `.old`, move `.new` in, restore `.old` on failure; `set -e` with `if !` guards is sound. | Sound for a failed copy; see ANALYSIS-002 for the moved running check |
| Lock file persistence | Measured: scratch copies (`<scratch>/lockA`, `lockB`, `lockC`) of `ui/package.json` and the lock; npm 11.6.2, Node 24.13.0, Windows; below-normal priority | `npm install --package-lock-only --ignore-scripts` rewrote the lock and removed both added entries (`@emnapi/core`, `@emnapi/runtime`, 25 lines). The same with `--os=darwin --cpu=arm64` also removed them. `npm ci --dry-run --os=darwin --cpu=arm64` on the baseline lock (without the entries) succeeded on Windows, so the Mac failure is not reproducible here. Both entries are optional peers of `@napi-rs/wasm-runtime`, reached only through `@rolldown/binding-wasm32-wasi` (`cpu: wasm32`). | See ANALYSIS-001 |
| SDK pin | Read `global.json`, docs, `validate.yml` | `latestPatch` from 10.0.115 matches the docs' "10.0.115 or a later 10.0.1xx patch"; CI installs from `global.json`. | No finding |
| Test path fix | Read `DraftRunnerTests.cs` | `Resolved` walks each component and resolves links; the last component (the removed folder) is appended unchanged, which is fine for `StartsWith`. Windows unchanged. | No finding |
| Duplication / simplification | Inspection | See ANALYSIS-004, ANALYSIS-007 | Two small items |
| Architecture drift | `docs/architecture.md` against the code | See ANALYSIS-008 | Stale macOS statements |
| Formatting | `dotnet format ZeusApps.Git.slnx --no-restore --verify-no-changes --include <the 4 Desktop files and DraftRunnerTests.cs>` (below-normal priority) | exit 0 | passed |
| Script syntax | `bash -n scripts/build-macos-app.sh` | syntax OK; `shellcheck` not installed | passed; shellcheck not run |
| Performance | Inspection | Re-check cost above; menu and icon are one-time calls. | No finding; nothing measured |
| Builds / test suites | Not run | QA runs builds and the browser suite concurrently in this checkout; the developer and the PM report Release 0 warnings and .NET 521/521 | Not run by assignment |

## Findings

### ANALYSIS-001: npm on Windows removes the added lock entries on any rewrite, and nothing keeps them or says so

- Severity: warning
- Related task / requirement: 2.2, 2.1; development-builds "Restore on a Mac"; PM-003
- Locations: `ui/package-lock.json` lines 1086–1110 (at the reviewed identity); `README.md` (workaround removed); `docs/development.md` (no note)
- Observation: measured on Windows with npm 11.6.2: `npm install --package-lock-only` drops `node_modules/@emnapi/core` and `node_modules/@emnapi/runtime` from the lock, also with `--os=darwin --cpu=arm64`. Any later `npm install` or dependency bump on Windows (the daily platform) therefore silently undoes task 2.2 and brings back the Mac `npm ci` failure, while the README workaround that helped the tester recover has been removed. The risk is recorded only in this change's ledger, not in the repository. The Mac failure itself could not be reproduced on Windows (`npm ci --dry-run --os=darwin --cpu=arm64` on the old lock passes), so whether the two entries fix it is still unproven until the tester runs it.
- Proposed improvement and benefit: pick one, after the tester confirms the two entries fix `npm ci` on the Mac:
  1. Declare `@emnapi/core` and `@emnapi/runtime` (1.11.3, which satisfies the peer range `^1.7.1`) as `devDependencies`, so npm keeps them on every platform. Two direct dependencies are added (small pure-JS packages, installed on Windows too); no existing direct dependency moves. This is a PM decision, because design decision 3 speaks only of not moving versions.
  2. Or keep the lock as is and add a one-line known limitation to `docs/development.md` (after `npm install` on Windows, re-add the two entries or run `npm install` once on the Mac), and keep the README workaround line until then.
- Behavior-preservation risks: option 1 changes the lock's flags for those two entries (no longer optional/peer) and installs them on Windows; the build output does not use them. Option 2 changes no code.
- Evidence type: measured result (the drop on Windows); hypothesis (that the entries fix the Mac, and that option 1 keeps them on a Mac rewrite).
- Verification / measurement plan: on Windows, in a scratch copy, `npm install --package-lock-only` must leave the entries in place (option 1); on the Mac, the checklist's fresh-checkout `npm ci` item.
- Relationship: PM-003; the developer's recorded risk in Build 1.

### ANALYSIS-002: the running check moved before the build, so the swap no longer guards an app started during the build

- Severity: suggestion
- Related task / requirement: 2.3; development-builds "Local macOS app" (App still running); PR1 QA-003
- Locations: `scripts/build-macos-app.sh` lines 48–52 (check), 97–117 (swap)
- Observation: PR #1 checked `pgrep` right before replacing the app; this change moved the check before the build instead of repeating it. The build takes minutes. If the tester starts the installed app meanwhile, the swap moves the running bundle to `Switchyard.app.old` and then `rm -rf`s it while it runs; a self-contained .NET app loads assemblies lazily, so the running copy can fail later. Separately, an interruption between the two `mv` calls leaves only `Switchyard.app.old`, and the next run's `rm -rf "$incoming" "$previous"` (line 101) deletes it before copying; that is only a rebuildable bundle, so a known limitation is enough.
- Proposed improvement and benefit: put the `pgrep` test in a small function and call it both before the build (as now) and right before line 101. About 4 lines; restores PR #1's protection while keeping the early exit the spec asks for.
- Behavior-preservation risks: none for the normal path; a second refusal message after a build is possible, which is the intended outcome.
- Evidence type: source observation.
- Verification / measurement plan: `bash -n`; the tester's checklist item "install while Switchyard runs" covers the early check; the late check needs no new test.
- Relationship: PR1 QA-003.

### ANALYSIS-003: the re-check drops a return instead of deferring it

- Severity: suggestion
- Related task / requirement: 3.1; commit-message-drafts "Sign in while the app runs"
- Locations: `ui/src/app/state/with-drafts.ts` lines 76–90, 121–124; `ui/src/app/state/with-drafts.spec.ts` "looks at most once in 10 seconds"
- Observation: a return within 10 s of the last look, or while a look runs, is discarded. Two paths leave Draft off after the user signed in and came back: (a) the user returns, a look starts (a status check may take seconds, up to 20 s per check, or 5 s for a login-shell lookup on macOS), the user leaves to finish signing in and returns while that look still runs; the look reports "signed out" and the return was dropped; (b) the user returns twice within 10 s, signing in between. Either way Draft turns on only at the next return, and the user, now in the window, has no reason to leave it. Separately, `loadDraftClients` stamps `lastLookAt` with the real `Date.now()` while the tests pass an injected `now`; the throttle test depends on less than 1 s passing between `loadDraftClients()` and `const start = Date.now()`, against the project's "inject a clock" rule (harmless in practice: the fake answers at once).
- Proposed improvement and benefit: when a return is dropped, remember it and run one look when the running look ends or the 10 s window closes (a trailing throttle); still at most one look per 10 s. About 6–8 lines. Or accept it as a one-line known limitation, since a real sign-in usually takes longer than 10 s.
- Behavior-preservation risks: a deferred look must still respect "no look while Draft is available" (re-check `clientsNeedUser` when it fires).
- Evidence type: source observation.
- Verification / measurement plan: the existing unit tests with one added case only if the PM accepts the change (a review does not ask for tests).
- Relationship: none.

### ANALYSIS-004: `clientsNeedUser` copies the client rule of `draftReason`

- Severity: suggestion
- Related task / requirement: 3.1
- Locations: `ui/src/app/state/with-drafts.ts` lines 19–31 and 33–38
- Observation: both functions find the selected client and test missing/installed/signed in. If the reason rule gains a client state (for example a version that is too old), the re-check will not follow it.
- Proposed improvement and benefit: derive one from the other, for example `clientsNeedUser = (clients) => clients !== null && draftReason({ staged: 1, amend: false, clients }) !== null`, or extract `selectedClient(clients)` used by both. Removes about 3 lines and the second copy of the rule.
- Behavior-preservation risks: none; the same states return true.
- Evidence type: source observation.
- Verification / measurement plan: the existing unit tests.
- Relationship: none.

### ANALYSIS-005: the bold app-menu title comes from the bundle or process name, not from the menu built here

- Severity: suggestion
- Related task / requirement: 4.1; app-shell "macOS menu bar" (App menu); PM-002
- Locations: `src/ZeusApps.Git.Desktop/MacMenu.cs` lines 20–30; `scripts/build-macos-app.sh` line 79
- Observation: AppKit shows the application menu's name in the menu bar from the bundle's `CFBundleName`, or the process name when there is no bundle, and ignores the title of the first submenu. So in the installed app the bar should read Switchyard because of `CFBundleName` (as design decision 2 anticipated), and the code adds the correct item titles (About, Hide, Quit Switchyard) and the Edit menu; when started from a terminal (`dotnet run`, the published executable) the bar probably still reads "switchyard", which the spec's scenario ("when the app runs on macOS") does not exclude.
- Proposed improvement and benefit: let the tester check both start paths; if the terminal start reads "switchyard", record a one-line known limitation (development starts only) rather than adding code.
- Behavior-preservation risks: none.
- Evidence type: hypothesis from AppKit's known behavior, not observed.
- Verification / measurement plan: the tester starts the installed app and the published executable from a terminal and reads the menu bar.
- Relationship: PM-002.

### ANALYSIS-006: Quit (`terminate:`) probably skips the closing handler that saves the window placement

- Severity: suggestion
- Related task / requirement: 4.1; app-shell (window placement remembered); pre-existing in Photino's own menu
- Locations: `src/ZeusApps.Git.Desktop/MacMenu.cs` line 29; `src/ZeusApps.Git.Desktop/PhotinoWindowHost.cs` line 36 (`RegisterWindowClosingHandler`), lines 175–190 (`Save`)
- Observation: Photino calls the closing callback only from `windowWillClose:` (upstream `Photino.Mac.WindowDelegate.mm`). `[NSApp terminate:]` does not close windows before the process exits, so Cmd+Q would end the app without `Save`, and the code after `WaitForClose` (the "Window closed" log, the single-instance cleanup in `Program.Main`) would not run either. Photino's original Quit item used `terminate:` too, so this is not new, but this change re-creates the item and the tester can check it at no cost.
- Proposed improvement and benefit: first confirm on the Mac. If confirmed, the smallest fix is the Quit item closing the window (`performClose:` with no target, which ends the app through `applicationShouldTerminateAfterLastWindowClosed:`), with the known limitation that Cmd+Q then does nothing while no window is key; the alternative is saving on `NSApplicationWillTerminateNotification`, which needs an Objective-C observer and is more code.
- Behavior-preservation risks: `performClose:` changes Quit to the same path as the red close button.
- Evidence type: source observation plus AppKit behavior; hypothesis until the Mac run.
- Verification / measurement plan: the tester moves the window, quits with Cmd+Q, starts again, and sees whether the window returns to its place; then the same with the red button.
- Relationship: none.

### ANALYSIS-007: Dock icon and menu bar sit behind pass-throughs in `WindowActivation`

- Severity: suggestion
- Related task / requirement: 2.4, 4.1
- Locations: `src/ZeusApps.Git.Desktop/WindowActivation.cs` lines 7–10, 33–39, 76–86; `src/ZeusApps.Git.Desktop/PhotinoWindowHost.cs` lines 76–109; `MacMenu.cs` line 42; `WindowActivation.cs` lines 69, 79
- Observation: `WindowActivation` is documented as "the only operating-system calls of the single-instance feature", but now also forwards `SetApplicationIcon` and `InstallMacMenu`; the menu forward only calls `MacMenu.Install(AppInfo.DisplayName)`. The host wraps each in an identical try/catch-log method. `SendMessage(GetClass("NSApplication"), RegisterSelector("sharedApplication"))` is written three times.
- Proposed improvement and benefit: have the host call `MacMenu.Install` directly and move `SetIcon` beside it (for example one `MacApp` adapter with `Activate`, `SetIcon`, `InstallMenu`), add `ObjectiveCRuntime.SharedApplication()`, and keep one try/catch per call in one host method. Removes two pass-through methods (about 8 lines), one indirection, and keeps `WindowActivation`'s description true.
- Behavior-preservation risks: none; the same native calls in the same order on the main thread.
- Evidence type: source observation.
- Verification / measurement plan: Release build for macOS with 0 warnings (platform analyzer), format verify.
- Relationship: none.

### ANALYSIS-008: `docs/architecture.md` still describes the macOS state before the trial

- Severity: suggestion
- Related task / requirement: 2.4, 4.1, 5.5; architecture drift
- Locations: `docs/architecture.md` line 52 ("which a real Mac has not tried yet"), line 123 ("`PhotinoWindowHost` passes it only on Windows: the library has no window icon on macOS"), lines 377 and 415 (not tried by hand on a real Mac); no mention of the replaced menu bar or the `ObjectiveCRuntime` adapter
- Observation: the code now sets the Dock icon from `switchyard.png`, replaces the main menu, and the activation was tried on a real Mac in PR #1; the architecture document, against which drift is judged, says the opposite in these places.
- Proposed improvement and benefit: update these lines and add one sentence on the macOS menu bar (built once in the window-created handler through the Objective-C runtime; Photino builds its own only at startup). Keeps the reference document true.
- Behavior-preservation risks: none.
- Evidence type: source observation.
- Verification / measurement plan: read-through and link check.
- Relationship: none.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| PR1 QA-001 | `head=05cef39 … diff=a6f7c5d90d7b untracked=3/17072b034456` | `build-macos-app.sh` lines 19–23: `sysctl -n hw.optional.arm64` must be `1` (the key is absent on Intel, so the empty answer refuses; under Rosetta it is `1`), before any build step; line 35 fixes `osx-arm64`. `bash -n` passes. | verified (structural; the run needs the tester) |
| PR1 QA-002 | same | Line 87: `LSMinimumSystemVersion` 15.0. .NET 10's supported-OS list (dotnet/core `release-notes/10.0/supported-os.md`, read 2026-12-19) lists macOS 27, 26, 15, and macOS 14 out of support since 2026-09-14. | verified |
| PR1 QA-003 | same | Check before the build (lines 48–52); copy to `.new`, then swap with restore on failure (97–117). A failed copy leaves the installed app. Regression note: the check no longer guards the swap itself (ANALYSIS-002). | verified, with ANALYSIS-002 |
| PR1 QA-005 | same | `ObjectiveCRuntime.NewString` frees the UTF-8 copy in `finally`; `PhotinoWindowHost.ApplyMacIcon` catches and logs, and `Place` runs after it. Note: the catch covers managed failures (missing library or entry point, marshalling); an Objective-C exception raised inside `objc_msgSend` cannot be caught and would end the process. No such path is known for these selectors (`initWithContentsOfFile:` returns nil for a bad file), so no code is needed. | verified (structural) |
| PM-002 | same | `MacMenu.Install` builds the app menu (About, Hide, Hide Others, Show All, Quit with the app's name) and an Edit menu (Undo, Redo, Cut, Copy, Paste, Select All) with no target, standard selectors and masks, then `setMainMenu:` on the main thread after the window exists; Photino sets its menu only once at startup, so nothing replaces it later. Open on the Mac: the bar title from a terminal start (ANALYSIS-005), Cmd+Z/Shift+Cmd+Z reaching the web view, Quit and the closing handler (ANALYSIS-006). | verified by reading; Mac behavior needs the tester |

## Assessment and limitations

The Desktop code of PR #1 and of this change is sound on the points that can be judged without a Mac: the `objc_msgSend` prototypes are correct for arm64, ownership is safe (autoreleased strings have Photino's main-thread pool; the +1 objects live for the app's life), everything native runs on the main thread, and nothing in Photino resets the replaced menu. The re-check rule matches the design (triggers, throttle, in-flight guard) and is the same for both clients because the server reruns each client's own check. The install swap keeps the installed app on a failed copy.

One warning: the lock-file fix is undone by any lock rewrite on Windows (measured), with no guard and no note in the repository (ANALYSIS-001); this needs a PM decision between a declared dependency and a documented limitation, after the Mac confirms the fix. The rest are suggestions: restore the late running check (ANALYSIS-002), defer rather than drop a return (ANALYSIS-003), one copy of the client rule (ANALYSIS-004), two Mac checks to add to the tester's list (ANALYSIS-005 terminal start title, ANALYSIS-006 Cmd+Q and the saved placement), a smaller adapter layout (ANALYSIS-007), and stale macOS statements in `docs/architecture.md` (ANALYSIS-008).

Not performed: builds, .NET, interface and browser suites (QA runs them concurrently in this checkout); `shellcheck` (not installed); any Mac run. The Photino source was read from upstream `master`, not the exact 4.0.22 tag; the 4.0.22 binary's strings are consistent with it. Writes: this report only, plus disposable npm probes in the session scratch folder outside the repository. Identity before and after matches. Triage and ledger status belong to the orchestrator.
