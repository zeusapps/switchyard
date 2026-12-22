# Analysis report: separate-development-builds / analysis-3

Result: the fix is right and complete in the library's source. A development build no longer gets a taskbar identity from its title and no longer writes to the Start menu. A release and macOS behave as before. **No findings.** The taskbar picture itself needs QA's real window: this analysis only read source.

## Review target

- Reviewer / role: analysis-3 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.355 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-22 18:59 UTC
- Change root / assignment: `openspec/changes/separate-development-builds` / analysis-3, the fix of USER-001 only
- Task and requirement references: [tasks.md](../tasks.md) 1.8, [design.md](../design.md) decision 6, [spec.md](../specs/development-builds/spec.md) "Development marker" and "Development builds do not update"
- Scope and relevant neighboring paths: the uncommitted diff of `src/ZeusApps.Git.Desktop/PhotinoWindowHost.cs`, `tests/ZeusApps.Git.Tests/InstalledReleaseTests.cs` and `docs/architecture.md`. Read beside them: `Program.cs`, `StartMenuShortcut.cs`, `WindowsShellLink.cs`
- Library source: `tryphotino/photino.NET` tag `v4.0.16` (commit `4e8b40a`, the one the package names) and `tryphotino/photino.Native` tag `v4.0.22`. `packages.lock.json` resolves exactly these versions
- Baseline commit: `9dd711b`
- Implementation identity: `head=08d8663 baseline=9dd711b files=30 diff=711ffe3a3e32 untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line before and after. No unexpected change.
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md), [analysis-002.md](analysis-002.md) / none rechecked

## Analysis performed

| Question | Evidence | Outcome |
| --- | --- | --- |
| Is it the right switch | `PhotinoWindow.NET.cs:38`: the default is on. `:534-555`: the setter stores the value and throws once the native window exists. `PhotinoNativeParameters.cs:180` says that it registers the app with Windows and "creates shortcuts" | Yes. `NewWindow` sets it before `WaitForClose` creates the native window |
| Is it complete at creation | `Photino.Windows.cpp:100-105`: the title becomes the application user model ID only with the setting on. `:298-305`: `WinToast::initialize` runs only with the setting on. That call is the only place that writes the shortcut and sets the process's ID (`wintoastlib.cpp:482-507`) | Yes. With the setting off nothing calls WinToast |
| Title changes | `Photino.Windows.cpp:834-839`: a later title change touches the ID only with the setting on. The native code does not follow the page's title, and the app sets the title once, before creation | Covered |
| Side effects of turning it off | `:320`: the toast handler is deleted only with the setting on. `:866`: a notification is sent only with the setting on. The app calls no notification function | None found |
| A release as before | `!development` is true, the library's default, and the setter then changes nothing. The order of the shortcut and the window in `Program.cs` did not change | Same behavior. The only difference is one more library line on standard output, because the call comes before `SetLogVerbosity(0)`. It holds the library's default title and no address or token |
| macOS | `Photino.Mac.mm` never reads the setting. Its web preference for page notifications (`:275`) is always on. The C# setter has no platform check, although its comment says that it throws outside Windows | Unaffected, by source reading. Not run on a Mac |
| The test | It checks the one policy line for both kinds without a native window: the constructor only wires handlers | Proportionate. No other automated check would notice if the setting were lost. `NewWindow` exists mainly for this test, which is a small cost |
| The code comment | Seven lines. They say what the library does by default, why the two kinds differ and when the setting must be made | Proportionate: the behavior is surprising, and the name of the setting does not show it |
| Design decision 6 and the architecture note | Compared with the source above and with Microsoft's page on application user model IDs | True. See the first two limits below |

## Findings

No findings.

## Re-verification

None: USER-001 is QA's recheck.

## Assessment and limitations

- The source proves the identity and the Start menu write. It does not prove which picture Windows draws. That the taskbar took the icon from the shortcut comes from the user's trial and fits Microsoft's description. QA must see the badge while a shortcut named "Switchyard (development build)" exists, as task 1.8 says.
- Without an ID of its own, Windows uses its own rules to identify the program. Microsoft names the ID of the shortcut that started a process as one input. So a development build started from a shortcut that has an ID can still be tied to that shortcut. The user's older shortcut keeps the ID that an earlier trial wrote; the fix does not remove it. Hypothesis, not tested: this matters only for starts through that shortcut, and its icon is then normally the one of its target program.
- For a release, the statement that the ID connects the window with the launcher's shortcut holds for the shortcut that the app adds itself: the app writes it before the window exists, and the library then gives it the ID.
- Library detail, older than this change: `Photino.Windows.cpp:103` reads `_notificationRegistrationId` before `:159` sets it. A development build no longer depends on it.
- The release's own shortcut behavior is a recorded follow-up candidate and is not raised again.
- As assigned, no build, test, script or app was started. The library source was read from a temporary copy, which is deleted.
- Unexpected writes: none.
