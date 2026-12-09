> Saved by the orchestrator. The reviewer's write was refused by its client, so its returned text is stored here verbatim.
> Reviewer: A3 / code-analyzer. Client: Claude Code 2.1.340, subagent, auto mode. Model: claude-opus-5-5.
> Refusal message as returned by the reviewer: "Subagents should return findings as text, not write report files. Include this content in your final response instead."

# Analysis report: bootstrap-desktop-app / 003

## Review target

- Reviewer / role: A3 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.340 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-09T10:05Z
- Change root / assignment: `openspec/changes/bootstrap-desktop-app` / A3, fix-tier recheck of developer round D5
- Task and requirement references: [tasks](../tasks.md) 6.2; [design](../design.md) decision 6; rechecked [analysis-002](analysis-002.md) ANALYSIS-021 and ANALYSIS-022
- Scope and relevant neighboring paths:
  - D5 files: `scripts/macos-window-check.ps1`, `ui/src/app/core/live-connection.ts` and its spec, `src/ZeusApps.Git.Server/AppHub.cs`, `src/ZeusApps.Git.Server/LocalServer.cs`, `docs/architecture.md`, `docs/development.md`.
  - Neighbors read: the macOS step in `.github/workflows/validate.yml`, the logging setup in `LocalServer.StartAsync`, and the restored `Photino.Native` 4.0.22 macOS libraries.
- Baseline commit: bc53993, dirty tree
- Implementation identity: `./scripts/review-identity.ps1 -Baseline bc53993 -Paths src tests ui/src scripts .github docs/architecture.md docs/development.md`, run before the analysis:
  - HEAD bc53993bd864acbbfe26474dc183d7624b78f675
  - 23 manifest entries. 2 are untracked: `scripts/macos-window-check.ps1` (c3a8c5b3...) and `src/ZeusApps.Git.Desktop/PhotinoWindowHost.cs` (67b5f484...).
  - tracked diff SHA-256 d30140ad25e92130c0cf50f84ddd1232c7ccf52ed630a64c25c8ab9281224826
  - `Summary: head=bc53993 baseline=bc53993 files=23 diff=d30140ad25e9 untracked=2/02d481f29206`
- Before/after identity: the same command after the analysis printed the same summary line. It is also the expected one.
- Prior reports / rechecked findings: [analysis-002](analysis-002.md): ANALYSIS-021, ANALYSIS-022

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| ANALYSIS-021 | Read `scripts/macos-window-check.ps1` in full | `Get-ScreenSize` (lines 42-46) runs `osascript -l JavaScript` with `ObjC.import("AppKit")` and reads `NSScreen.screens.objectAtIndex(0).frame`. No `tell application "Finder"` is left. Only the width and height are used (lines 94-96). That avoids the bottom-left origin of `NSScreen` | verified by reading; **not run on macOS** |
| ANALYSIS-022 | Read the script and the `live-connection.ts` diff and spec | The input step (lines 104-110) sends only `keystroke "a"`, with no `click`. `reportFirstInput` listens only for `keydown`. A spec test checks that `pointerdown` and `click` are not reported | verified by reading; **not run on macOS** |
| Regression: macOS flow | Read the script end to end and the workflow step. Searched the `osx-arm64` and `osx-x64` builds of `Photino.Native` 4.0.22 for focus selectors | The script waits for the window, then the connect line, then the new ready line, and then sends the key. Its parameters match the workflow call. The native library has `makeKeyAndOrderFront:`, `activateIgnoringOtherApps:` and `addSubview:`. It has no `makeFirstResponder:` and no `initialFirstResponder` | ANALYSIS-040 |
| Regression: server | Read the `AppHub.cs` and `LocalServer.cs` diffs and the logging filter | `LogLines` holds the three texts once, and `LocalServer` uses `LogLines.ConnectTokenAccepted`. `AppHub` logs under the `ZeusApps.Git.Server` category, which the `Microsoft` warning filter does not hide. The hub endpoint is not public, so it needs the cookie and the Origin | no regression |
| Duplication | Searched the repository outside `openspec/` for the three log texts, `InputSeen`, `pointerdown`, `Finder` and `-1719` | The texts appear only in `LogLines` and in the script's three variables, which point at each other. Nothing is left of the click or the Finder query | no finding |
| Tests | `npm test` in `ui/`; `dotnet test -c Release --no-build --no-restore` against binaries newer than `AppHub.cs` and `LocalServer.cs` | 81 of 81 interface tests and 87 of 87 .NET tests passed | Windows only |
| Format and parse | `dotnet format ZeusApps.Git.slnx --no-restore --verify-no-changes --include` on the two server files; the PowerShell parser on the script | exit 0; 0 parse errors | Windows only |
| Docs | Read the `docs/architecture.md` and `docs/development.md` diffs | Both describe the macOS check as it is now: the position from System Events, one key press, the input log line, and a CI warning on refusal | no drift |
| Performance | Inspection | One hub call per page load, on the first key press. Nothing to measure | no finding |

## Findings

### ANALYSIS-040: With only a key press, the check depends on the webview having keyboard focus, and nothing in the app sets it

- Severity: suggestion
- Related task / requirement: 6.2, 6.3; design decision 6; regression risk of the ANALYSIS-022 fix
- Locations: `scripts/macos-window-check.ps1:104-110` and `:121`; `ui/src/app/core/live-connection.ts:79-87`; the `Photino.Native` 4.0.22 macOS library (a package, not repository code)
- Observation:
  - The check now sends one key press and no click. A key event reaches the page only if WKWebView is the window's first responder.
  - The Photino macOS library adds the webview with `addSubview:`. Both macOS builds were searched: neither calls `makeFirstResponder:` or sets `initialFirstResponder`. The interface does not focus anything either: `autofocus` and `.focus(` do not occur in `ui/src`.
  - Reading could not settle whether AppKit makes the webview first responder by itself when the window first becomes key. If it does not, the key press goes to the window and the page never sees it. The check then fails with "A key press was sent, but the page did not report any input." That message blames input delivery for what is really a focus gap.
  - The failure is loud (exit code 1), not a false pass, so the goal of ANALYSIS-022 still holds.
- Proposed improvement and benefit: no code change now. Watch the first macOS CI run in task 6.3. If the check fails with that message, look at `window.png` and the log before you conclude that Photino loses input. The fallback is small: give the webview focus before the key press, for example with one System Events `click` at the centre of the window, and still count only `keydown`. The click is not counted, so the ANALYSIS-022 concern does not come back.
- Behavior-preservation risks: none for the current code. The fallback adds one line to the script only.
- Evidence type: source observation of the library's selectors. How AppKit and WebKit handle focus is a hypothesis. **Not run on macOS.**
- Verification / measurement plan: the first macOS CI run. A pass settles the question. A failure with "did not report any input" is read as described above before anything in the app changes.
- Relationship: new; follows from the fix for ANALYSIS-022

## Re-verification

All rows were checked against `head=bc53993 baseline=bc53993 files=23 diff=d30140ad25e9 untracked=2/02d481f29206`.

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-021 | the identity above | `scripts/macos-window-check.ps1:42-46` reads the size of the first screen through JXA and `NSScreen`, without Apple Events. Finder's automation permission is no longer involved, so a Finder refusal can no longer fail the job. `screens[0]` is the screen whose top left is the origin for System Events positions. Comparing the window's position with that screen's width and height is therefore consistent (lines 95-96). Only System Events access now decides whether the check runs, as the header says (lines 9-11). The script parses on Windows | verified by reading; **not run on macOS** |
| ANALYSIS-022 | the identity above | The click is gone. The script makes the process frontmost and sends only `keystroke "a"` (lines 104-110). `reportFirstInput` registers only a `keydown` listener (`live-connection.ts:79-87`). The spec tests cover three cases, and all pass: two key presses give one report; after a key press whose report fails, a later one is reported; `pointerdown` and `click` are not reported. The comment on `reportFirstInput` says why only the keyboard is used. The code is smaller than the alternative in my proposal, which was to log the kind of event | verified by reading and interface tests; **not run on macOS**; ANALYSIS-040 covers the focus risk this exposes |

Not asked for, and for QA's verdicts only (QA owns QA-020 and QA-021):

- QA-020 / ANALYSIS-020 matches my proposal:
  - The refusal pattern is now `assistive access|-25211|-1743` (line 34), exactly as ANALYSIS-020 proposed. The window query and the key press step both use it.
  - An "Invalid index" answer keeps the loop waiting, and a window that never appears fails after the time limit (line 89).
- QA-021 / ANALYSIS-023 matches my proposal:
  - The listener is removed only when `invoke` succeeds, and a failed call is ignored, as proposed.
  - The optional part was done too: `Ready` logs `LogLines.InterfaceReady`, and the script waits for that line (line 102) instead of sleeping.

## Assessment and limitations

**Scope covered.** I checked the two assigned findings and looked at the D5 diff for regressions.
- By reading, ANALYSIS-021 and ANALYSIS-022 are fixed as proposed.
- The fix round adds no duplication. The three log texts are defined once in `LogLines`, and the script's copies point back to it.
- The server and documentation changes agree with the code.
- The only regression risk is ANALYSIS-040. It could cause a false failure, not a false pass, and needs no code before the first macOS CI run.

**Not performed.**
- Nothing was run on macOS. The JXA screen query, the System Events key press and the webview's focus were judged by reading only.
- The real window was not opened. The .NET tests ran without a rebuild, against existing binaries that were newer than the changed server files.
- Nothing was measured for performance.

**Unexpected writes.** None in the reviewed paths, and the identity matched before and after. The interface test run rebuilt its own ignored test bundle.

**Decisions needed.** None now. The PM should keep ANALYSIS-040 in view when reading the first macOS CI run in task 6.3.
