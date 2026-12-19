# Analysis report: draft-commit-messages / Analysis 1 (milestone 1, server)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.353, subagent in auto mode, `claude-opus-5-5`
- Date: 2026-12-19 (UTC)
- Change root / assignment: `openspec/changes/draft-commit-messages` / Analysis 1
- Task and requirement references: tasks 1.1–1.4 in [tasks.md](../tasks.md); requirements "Finding the clients", "What a draft sends", "A draft is safe to run", "Cancel and failures" in [spec.md](../specs/commit-message-drafts/spec.md); decisions 1–5 in [design.md](../design.md)
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Drafts/*`, `src/ZeusApps.Git.Core/ProcessRunner.cs`, `src/ZeusApps.Git.Core/Repositories/GitClient.cs`, `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs`, `src/ZeusApps.Git.Core/Preferences*.cs`, `src/ZeusApps.Git.Server/Repositories/DraftManager.cs`, `DraftEndpoints.cs`, `RepositoryManager.cs`, `src/ZeusApps.Git.Server/LocalServer.cs`, `tests/ZeusApps.Git.Tests/Draft*Tests.cs`; neighbors `src/ZeusApps.Git.Core/GitLocator.cs`, `RepositoryEndpoints.WithTab`, `docs/architecture.md`
- Baseline commit: `4e025e7`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline 4e025e7 -Paths docs scripts src tests ui` → HEAD `4e025e7a4bc3006809e0f3be27ed177f666c2e9c`, 23 files (9 modified, 14 untracked), tracked diff SHA-256 `76c662950ce851212097759033d7678c5290b5623d36df5267ab50430138abf3`; summary `head=4e025e7 baseline=4e025e7 files=23 diff=76c662950ce8 untracked=14/971e49a6400f`
- Before/after identity: the same command after the analysis printed the same summary line. No unexpected change. The only write is this report.
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Parity | Read `DraftClients.cs`, `DraftPrompt.md`, `DraftInput.cs` | One embedded prompt and one input builder. Each adapter holds only the program name, hints, arguments, sign-in check and answer parsing. Tool detection differs (Claude: `permission_denials`/`num_turns`; Codex: allowed event item types), which matches a real difference between the clients | No parity finding |
| Process safety: `cmd.exe` line | Probe: a `.cmd` in a folder named `cmd probe (x86) & c ^ d !e;f,g=h`, started with the exact line shape of `ProgramCommand.Create` (`/d /s /c ""<script>" -p --tools "" --x=1"`), with UTF-8 input that holds `&`, `%PATH%`, quotes and a Cyrillic letter | `%*` arrived as `-p --tools "" --x=1`. Standard input arrived byte for byte (`findstr /n "^"`), and exit code 7 passed through | Quoting holds for `( ) & ^ ! ; , =` in the script path. Refusing `%` is necessary and sufficient with default `cmd` settings. The `"` check cannot trigger on Windows (see ANALYSIS-008) |
| Process safety: stdin/stdout | Read `ProcessRunner.RunStreamingAsync` | Input is written while standard output and standard error are read concurrently, so large input and output cannot deadlock. The input is UTF-8 bytes without a BOM | Fine. The drain after exit cannot be cancelled (ANALYSIS-005, hypothesis) |
| Process safety: kill, temp folder, timeout | Read `DraftRunner`, `DraftManager`; ran tests | The folder is removed in `finally` on every path, with retries. Timeout and cancel are told apart by checking the caller's token in the filter, so a cancel that races the timeout counts as a cancel. The process tree is killed synchronously in the token callback | Fine, apart from the terminal-event gaps in ANALYSIS-004 |
| 8 MB read cap | Read `DraftInputBuilder.ReadWholeFilesAsync` | `StopReading` ends git through `ConsumeAsync`. The file that was cut off is dropped | Fine. The command line before it is the problem (ANALYSIS-001) |
| Budget correctness | Probe in a disposable repository (isolated git config, git 2.51.0.windows.2): index type change `a.txt` 100644→120000, plus `b.txt` and `c.txt` modified | `--raw --numstat`: 3 records (`T a.txt`, `M b.txt`, `M c.txt`); patch: 4 `diff --git` headers (`a.txt` twice) | Positional mapping is wrong (ANALYSIS-002) |
| Command-line length | Probe: 1,100 staged files, 48-character paths (52,800 characters of pathspec), started through .NET `ProcessStartInfo.ArgumentList` like `DiffDraft` | `Win32Exception: ... The filename or extension is too long.` `git diff --pathspec-from-file` is rejected with git's usage text | Measured failure (ANALYSIS-001) |
| Cross-platform | Read `ProgramLocator`, `ProgramSearchEnvironment`, `DraftClientService` | Login shell: falls back to `/bin/zsh` when `$SHELL` is missing, has a 5 s limit, and takes the last line that starts with `/` (survives a banner). The client's environment is the app's own `PATH` | ANALYSIS-003 (macOS, source observation; not tried on a Mac) |
| Structure / duplication | Compare with `GitLocator.cs`, `GitClient.cs` | PATH search copied; timeout pattern in three places; `RunReadWithInputAsync` repeats `RunAsync` | ANALYSIS-006, ANALYSIS-007, ANALYSIS-008 |
| Draft manager state | Read `DraftManager`, `RepositoryManager.TabClosed` | One `ActiveDraft` per tab ID in a `ConcurrentDictionary`. Closing the tab cancels its draft. Events use `Clients.All` with the tab ID, like `RepositoryChanged` | Consistent with the step 6 and live-event patterns. ANALYSIS-004 covers the gaps |
| Endpoints and preferences | Read `DraftEndpoints`, `Preferences.cs`, `PreferencesStore.cs` | Same `WithTab`, 409 `{error}` and 400 patterns as step 6. The new preferences are additive; a null `DraftInstructions` is normalised on load; per-repository keys are normalised and compared with `RepositoryPath.AreSame` | No finding |
| Performance | Timed `DiffList` and the patch read on the 1,100-file repository, three runs each (Windows, git 2.51.0) | List 670–1,060 ms, patch 770–1,120 ms, 334 kB of patch. Rename and copy detection made no clear difference (noisy) | Acceptable next to client runs of 2–7 s. The `Files:` list size is ANALYSIS-009 (hypothesis) |
| `check-attr` batching | Read `GeneratedPathsAsync` | One `check-attr -z --stdin` call for all non-binary paths | Already batched; no finding |
| Tests | `dotnet test -c Release --no-build --no-restore --filter "FullyQualifiedName~Draft"` (Windows; build outputs newer than every source file, not rebuilt because QA shares the worktree) | 58 passed, 0 failed, 14 s | Passed. Live tests are gated and did not draft. No paid drafts were run |
| Simplification | Grep for uses | `DraftFailureKind.NotInstalled` and `SignedOut` are never referenced; the same no-change check is tested at two layers | ANALYSIS-010 |

## Findings

### ANALYSIS-001: The diff for the budget puts every staged path on the command line and fails at a few hundred files on Windows

- Severity: warning
- Related task / requirement: 1.2; "What a draft sends" (scenario Large diff)
- Locations: `src/ZeusApps.Git.Core/Repositories/GitClient.cs` (`GitCommands.DiffDraft`, `[.. DiffBase, .. revisions, "--", .. paths]`); `src/ZeusApps.Git.Core/Drafts/DraftInput.cs:139` (`paths` = every candidate path and old path) and `:162`; `src/ZeusApps.Git.Server/Repositories/DraftManager.cs:166-171`
- Observation: each candidate file goes on git's command line. Windows limits a command line to 32,767 characters. Measured: 1,100 staged files with 48-character paths (52,800 characters) fail to start with `Win32Exception` "The filename or extension is too long". With paths of that length the limit falls at about 650 files. `git diff` has no `--pathspec-from-file` (measured: git prints its usage text). The draft then ends with "The staged changes could not be read: An error occurred trying to start process 'git' with working directory '...'". That is the large-change case the budget exists for, and agents' changes (generated code, moved folders) reach that size. Step 6 avoided this limit for its writes with `--pathspec-from-file` ([architecture](../../../../docs/architecture.md), "Files").
- Proposed improvement and benefit: drop the pathspec. Run the patch read with the same `DiffBase`, `-M -C` and revisions as `DiffList`, so its sections follow the records in the same order. Skip the sections of list-only records while streaming. The 8 MB cap should count only the bytes of candidate sections, or the scan of skipped sections needs a cap of its own, so that a big lock file diff does not use up the cap. This also removes the path list, so there are fewer lines in total. The alternative, smaller batches of paths, means several git runs and keeping rename pairs together, so it is not simpler.
- Behavior-preservation risks: list-only files (for example a large `package-lock.json`) are now produced by git and read past. Git does more work for them, but nothing more is sent. Rename and copy pairing is then exactly that of `DiffList`, which is better than now.
- Evidence type: measured result (Windows probe in a disposable repository), source observation
- Verification / measurement plan: a `DraftInputTests` case that stages about 1,500 files with paths of 40 or more characters and expects a draft input that is partial and lists the rest. Time `BuildAsync` once on that repository.
- Relationship: ANALYSIS-002 depends on the same mapping and should be fixed with it

### ANALYSIS-002: A type change shifts every later file's diff onto the wrong entry

- Severity: warning
- Related task / requirement: 1.2; "What a draft sends"
- Locations: `src/ZeusApps.Git.Core/Drafts/DraftInput.cs:174-178` (`index++` on every `diff --git` header), `:147-158` (`Finish`, `index < candidates.Count`)
- Observation: the builder assumes one `diff --git` section per record. Git writes a type change (a file becoming a symbolic link or a submodule, or the other way) as one `T` record in `--raw --numstat` but as two patch sections, a deletion and then an addition. Measured: records `T a.txt`, `M b.txt`, `M c.txt` against headers `a.txt`, `a.txt`, `b.txt`, `c.txt`. Result: the second half of `a.txt` is stored as `b.txt`'s text, `b.txt`'s diff is stored as `c.txt`'s, and `c.txt`'s diff is dropped because `index` is out of range. `c.txt` is then marked "[not shown: diff too large]" and the prompt says the diff is partial when it is not. The same shift happens when a copy's source file is list-only: its path is added to the pathspec as `OldPath`, so its section appears without a candidate. That second case is from reading the code and was not run.
- Proposed improvement and benefit: when a header names the same path pair as the previous header, treat it as the same entry (one comparison). Together with ANALYSIS-001, map sections to all records, not only the candidates.
- Behavior-preservation risks: none for ordinary files.
- Evidence type: measured result (git output in a disposable repository), source observation
- Verification / measurement plan: a `DraftInputTests` case with an index type change (`update-index --cacheinfo 120000,...`) before a modified file. The later file's diff must be sent, and `Partial` must be false.
- Relationship: ANALYSIS-001

### ANALYSIS-003: On macOS, a client found through the login shell runs with the app's `PATH`, so an npm-installed client cannot find `node`

- Severity: warning
- Related task / requirement: 1.1, 1.3; "Finding the clients" (macOS clause); AGENTS.md "Windows and macOS"
- Locations: `src/ZeusApps.Git.Core/Drafts/ProgramLocator.cs:33-58` (lookup returns only the path), `:179-205` (`ProgramCommand.Create`, no environment); `src/ZeusApps.Git.Core/Drafts/DraftClientService.cs:83-95`; `src/ZeusApps.Git.Core/Drafts/DraftRunner.cs:30`; `src/ZeusApps.Git.Core/Drafts/DraftClients.cs:182` (Codex install hint `npm install -g @openai/codex`)
- Observation: an app started from the Finder gets launchd's `PATH` (`/usr/bin:/bin:/usr/sbin:/sbin`). The locator finds `codex` in `/opt/homebrew/bin` or through `$SHELL -lc`, but npm's global `codex` (and npm-installed `claude`) is a script that starts with `#!/usr/bin/env node`, and the child gets the app's `PATH`. `env` then fails to find `node`, so `codex login status` exits with an error, the app says "Sign in to Codex by running codex in a terminal" to a user who is signed in, and drafts fail. The app's own install hint leads to this setup. A related point: `-l` without `-i` reads `.zprofile` but not `.zshrc`, where nvm and many npm prefix setups add to `PATH`. Those installs are neither found by the lookup nor in the usual folders.
- Proposed improvement and benefit: when a program is found outside the app's `PATH`, put the program's own folder first in the child's `PATH`. Homebrew's node and nvm's node both sit next to the npm global launchers, so this is one environment entry in `ProgramCommand.Create`. A fuller alternative reads the login shell's `PATH` in the same shell call (`command -v name; printf '%s' "$PATH"`) and uses it for the client.
- Behavior-preservation risks: Windows is unaffected, because an app started from Explorer inherits the user's `PATH` and npm's `.cmd` launcher looks for `node.exe` next to itself first. A longer `PATH` for the client is harmless.
- Evidence type: source observation, plus known behavior of `env` shebangs and Finder-started apps. Not tried on a Mac.
- Verification / measurement plan: add to the friend's checklist: Codex installed with npm under Homebrew's node, and under nvm, with the app started from the Finder, should show signed in and draft. A unit test can check that the request's environment puts the program's folder first on macOS.
- Relationship: none

### ANALYSIS-004: A started draft is not guaranteed exactly one final event, in order

- Severity: suggestion
- Related task / requirement: 1.4; "Cancel and failures"
- Locations: `src/ZeusApps.Git.Server/Repositories/DraftManager.cs:146-183` (`RunAsync`), `:166` (exception filter), `:159` (Ready sent with no token check), `:178-182` (removed from `active` after the event), `:41` and `:115-136` (`CancelAsync` waits at most 5 s); `docs/architecture.md` "Commit message drafts" ("waits for the process to end")
- Observation: three small gaps, all against the contract that the interface will depend on in milestone 2.
  - An exception outside the filter `DraftException or GitException or Win32Exception or IOException` ends the background task with no event. Examples are an `UnauthorizedAccessException` from `Directory.CreateDirectory` in the temporary folder, and any unexpected exception. The tab then shows a running draft whose Cancel answers 404.
  - The token is not checked before `DraftReady` is sent, so a Cancel that arrives after the answer is read still fills the box. The spec says Cancel leaves the box as it was.
  - The entry is removed from `active` only after the event is sent, so a start sent straight after the event can get a 409.
  - The documentation says DELETE waits for the process to end, but the wait is capped at 5 s.
- Proposed improvement and benefit: add a last `catch (Exception)` that sends `DraftFailed` with a generic message. Call `draft.Token.ThrowIfCancellationRequested()` just before sending Ready. Remove the entry before sending any event. Correct one sentence of the documentation. That is about 6 lines and gives one final event per draft.
- Behavior-preservation risks: none. The events and their shapes stay the same.
- Evidence type: source observation
- Verification / measurement plan: no new test required. If the developer adds one, a fake client whose `ReadAnswer` throws `InvalidOperationException` should produce `DraftFailed`.
- Relationship: none

### ANALYSIS-005: Reading the output after the client exits cannot be cancelled (hypothesis)

- Severity: suggestion
- Related task / requirement: 1.3; "Cancel and failures" (two-minute limit, Cancel stops at once)
- Locations: `src/ZeusApps.Git.Core/ProcessRunner.cs:93-103` (`WaitForExitAsync(token)` followed by `Task.WhenAll(output, error, input)` without the token)
- Observation: when the direct child exits but a descendant still holds its standard output or error (a launcher such as `cmd.exe` or node that leaves a helper running), the reads do not end. Neither the timeout nor Cancel can stop it then: the token callback kills an exited process, and `Kill(entireProcessTree)` cannot find the descendants of an exited parent. This is the existing runner behavior for git, newly applied to third-party programs. The developer's live probes ended normally (2.1 s and 6.8 s), so it has not been seen.
- Proposed improvement and benefit: only if the measurement shows it: after the exit, bound the drain with the token. Pass the token to `CopyToAsync`, or close the streams when it fires. The result is that the two-minute limit and Cancel always end a draft.
- Behavior-preservation risks: git reads would end on cancel after the exit instead of draining. They already throw on cancel.
- Evidence type: performance hypothesis (liveness), source observation
- Verification / measurement plan: during QA's live drafts on Windows, through `codex.cmd` and through `claude`, list the descendants of the client process just before it exits and after it exits. Also cancel a Codex draft half way and check that no `node` or `codex` process from that run remains.
- Relationship: none

### ANALYSIS-006: The PATH search is a second copy of `GitLocator`'s

- Severity: suggestion
- Related task / requirement: 1.1
- Locations: `src/ZeusApps.Git.Core/Drafts/ProgramLocator.cs:12-23` (`ProgramSearchEnvironment`: `Platform`, `PathVariable`, `FileExists`), `:106-127`, `:161-167` (`IsRooted`, `Join`); `src/ZeusApps.Git.Core/GitLocator.cs:16-23`, `:75-100`
- Observation: about 25 lines are repeated: the separator by platform, splitting `PATH`, trimming quotes, the rooted check and the join, plus three members of the search environment. These are two mechanisms for one job, so a later fix (for example a `~` entry in `PATH`) would have to be made twice.
- Proposed improvement and benefit: one internal helper in Core, for example `ExecutablePath.Folders(platform, pathValue)` and `ExecutablePath.Join(platform, folder, file)`, used by both locators. Leave the two environments separate if their test seams differ, or let the program search reuse `GitSearchEnvironment`'s members.
- Behavior-preservation risks: `GitLocator` uses `Path.Combine` on Windows while `ProgramLocator` concatenates with `\`. Keep one behavior: the concatenation, which the tests on both platforms already exercise.
- Evidence type: source observation
- Verification / measurement plan: the existing `GitLocator` and `DraftProgramTests` tests pass unchanged.
- Relationship: none

### ANALYSIS-007: Small repeated code: three timeout wrappers and a second `GitClient` read method

- Severity: suggestion
- Related task / requirement: 1.1–1.3
- Locations: `src/ZeusApps.Git.Core/Drafts/ProgramLocator.cs:40-57`, `src/ZeusApps.Git.Core/Drafts/DraftClientService.cs:83-95`, `src/ZeusApps.Git.Core/Drafts/DraftRunner.cs:25-39` (linked source, `CancelAfter`, cancellation mapped when the caller did not cancel); `src/ZeusApps.Git.Core/Repositories/GitClient.cs` `RunReadWithInputAsync` (the same as `RunAsync` plus `Input`)
- Observation: one rule ("a run with a limit, where only the limit's own cancel becomes a result") is written three times with slightly different filters. `RunReadWithInputAsync` duplicates `RunAsync` except for `Input` and the extra environment.
- Proposed improvement and benefit: add an optional `byte[]? input` to `GitClient.RunAsync` and delete `RunReadWithInputAsync` (about 9 lines). The timeout wrappers can stay as they are, because each maps the result differently. Merge them only if one shared helper turns out shorter.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: existing tests.
- Relationship: none

### ANALYSIS-008: `RawArguments` widens a shared contract that says "never through a shell"

- Severity: suggestion
- Related task / requirement: 1.1, 1.3
- Locations: `src/ZeusApps.Git.Core/ProcessRunner.cs:7` (record summary), `:12-16`, `:63-73`; `src/ZeusApps.Git.Core/Drafts/ProgramLocator.cs:5` (`.bat` named but never searched), `:192-195` (`"` check)
- Observation: `ProcessRequest` is shared with every git call. Its summary still says arguments are "never through a shell", and `RawArguments` now silently replaces `Arguments` when both are set. Only `ProgramCommand.Create` sets it, and the probe showed its quoting is sound. Two small leftovers: `ResolvedProgram`'s summary names `.bat`, which the search never returns, and a Windows path cannot contain `"`, so half of that check can never run.
- Proposed improvement and benefit: make `RawArguments` `internal init`, so only Core can set it, and correct the record's summary to "except `ProgramCommand`'s `cmd.exe` line". Drop `.bat` from the comment and the `"` test. These are a few lines, and they keep a future caller from passing a raw line by mistake.
- Behavior-preservation risks: none. Tests can still see it through `InternalsVisibleTo`.
- Evidence type: source observation, plus the `cmd.exe` probe above
- Verification / measurement plan: build and `DraftProgramTests`.
- Relationship: none

### ANALYSIS-009: The file list is not bounded, so the input can exceed the budget on its own (hypothesis)

- Severity: suggestion
- Related task / requirement: 1.2; "What a draft sends" ("limited to about 100 kB")
- Locations: `src/ZeusApps.Git.Core/Drafts/DraftInput.cs:241-245` (`Files:` lists every entry), `:265-280`
- Observation: the budget covers the diff only. Each entry in `Files:` costs about 60–90 bytes. On the 1,100-file probe the list would be about 70 kB, and it reaches 100 kB at about 1,250 files, with no diff at all. Today ANALYSIS-001 stops such drafts first on Windows. After that fix, a few thousand files (a vendored folder, a mass rename) would send a few hundred kB to the client. That costs time and tokens and may exceed the client's input limit.
- Proposed improvement and benefit: list at most a fixed number of entries, for example the shown files plus 200 others. Then add one line: "and N more files (+A −R lines)". This is one condition in `Assemble`.
- Behavior-preservation risks: the model sees fewer names for huge changes. The summary of a change of that size rarely depends on them.
- Evidence type: performance hypothesis (input size computed from the probe's `numstat`, not measured through `BuildAsync`, because ANALYSIS-001 fails first)
- Verification / measurement plan: after ANALYSIS-001, measure `DraftInput.Text.Length` for 1,100 and 5,000 staged files.
- Relationship: ANALYSIS-001

### ANALYSIS-010: Unused failure kinds and a repeated test

- Severity: suggestion
- Related task / requirement: 1.3, 1.4
- Locations: `src/ZeusApps.Git.Core/Drafts/DraftClients.cs:18-22` (`NotInstalled`, `SignedOut`); `tests/ZeusApps.Git.Tests/DraftInputTests.cs:183-196` and `tests/ZeusApps.Git.Tests/DraftEndpointTests.cs:41-62`
- Observation: no code creates `DraftFailureKind.NotInstalled` or `SignedOut`. Refusals go through `DraftRefusal` with the client's hint. The behavior "a draft leaves files and the index unchanged" is tested by building the input in `DraftInputTests` and again, as a superset that also checks `HEAD`, in `DraftEndpointTests`.
- Proposed improvement and benefit: remove the two enum members (2 lines with their comments) and `A_draft_leaves_the_files_and_the_index_as_they_were` (14 lines). Nothing breaks: the endpoint test still covers the behavior.
- Behavior-preservation risks: none.
- Evidence type: source observation (grep across `src` and `tests`)
- Verification / measurement plan: build and the draft tests.
- Relationship: none

## Re-verification

None. This is the first analysis of this change.

## Assessment and limitations

The server meets decisions 1–5 in structure. One shared prompt with thin adapters satisfies the parity rule. Stdin handling, the temporary folder, the timeout and cancel race, the kill on cancel and the `cmd.exe` line are sound, and the `cmd.exe` quoting was confirmed by probe. The step 6 patterns are followed for endpoints, preferences and live events.

Before milestone 2:

- ANALYSIS-001 and ANALYSIS-002 should be fixed: both are correctness problems in the diff budget, one measured as a hard failure on Windows.
- ANALYSIS-003 decides whether the macOS trial can succeed with npm-installed clients. The fix is one environment entry.
- The rest are small simplifications and a hypothesis with a measurement plan.

Not performed:

- No live or paid drafts.
- No macOS run. ANALYSIS-003 and the login-shell behavior are from reading the code.
- No rebuild, because QA shares the worktree. The tests ran on build outputs that are newer than every source file.
- ANALYSIS-005 and ANALYSIS-009 were not measured.

The probes used disposable repositories and a `.cmd` script in the session's scratch folder, with git configuration isolated from the user's. They did not touch the worktree. Not reviewed: the interface (task group 2) and the Codex `todo_list` event item, which would count as a tool and discard a draft. The spec allows that.
