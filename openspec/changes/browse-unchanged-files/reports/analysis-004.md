# Analysis report: browse-unchanged-files / Analysis 4 (fix recheck of Build 4)

## Review target

- Reviewer / role: Analysis 4 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (the version is not shown to the agent), subagent with auto mode, `claude-opus-5-5`
- Date: 2026-12-18T02:18Z
- Change root / assignment: `openspec/changes/browse-unchanged-files`, Analysis 4 (step 5a), a fix recheck of Build 4
- Task and requirement references: tasks 1.1, 1.2, 2.1, 2.3 and 3.2. Findings ANALYSIS-042, 043 and 044 from [Analysis 3](analysis-003.md)
- Scope and relevant neighboring paths:
  - The four files Build 4 changed: `docs/architecture.md`, `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs`, `ui/src/app/layout/file-list/file-rows.ts` and `ui/src/app/layout/diff-view/diff-view.ts`.
  - The paths they rely on: `FileDiffReader.ContainsLink`, `ReadWorkingFileAsync`, `with-changes.ts` (`changedFolders`, `refreshFolders`, `syncFolders`), the All files effect in `app.store.ts`, and `listing` and `setAllFolders` in `details-panel.ts`.
- Baseline commit: `e58ecef`
- Implementation identity (before), from `./scripts/review-identity.ps1 -Baseline e58ecef -Paths docs scripts src tests ui` in PowerShell 7.6.11:
  - The same 38-file manifest as Analysis 3.
  - Tracked diff SHA-256: `a31db56671a2a77d4530d7bda494f5820d19bc00d4078a4276687eaca6b2b009`, no untracked files.
  - Summary: `head=b0e390a baseline=e58ecef files=38 diff=a31db56671a2 untracked=0/e3b0c44298fc`. This matches the assignment.
- Before/after identity: after the analysis the summary is `head=b0e390a baseline=e58ecef files=38 diff=a31db56671a2 untracked=0/e3b0c44298fc`, identical to the start.
- Prior reports / rechecked findings: [Analysis 3](analysis-003.md), covering ANALYSIS-042, 043 and 044

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Build 4 diff | `git diff` in the worktree | Five files changed, the four in scope and `reports/findings.md` (the PM's ledger). Nothing else changed | In scope |
| ANALYSIS-042 at the listing site | Traced `AddUntracked` (`VersionFiles.cs:186-226`) and `ContainsLink` (`FileDiffReader.cs:385-405`) | See Re-verification | Same answer |
| ANALYSIS-042 at the lookup site | Traced `FindAsync` (`VersionFiles.cs:313`), then `ReadAsync` and `ReadWorkingFileAsync` (`:375`) for every combination of a link at the last segment and in the folders above | See Re-verification | Same response in every case |
| ANALYSIS-043, line 233 | Read `GitCommands.TreeEntries`, `IndexEntries` and `OtherEntries` (`GitClient.cs:165-174`) and `ListItemsAsync` | `ls-tree` runs without `-r`, so a tree comes one level from git. `ls-files -s` and `ls-files --others` run recursively, and `Add` and `AddUntracked` cut them to one level | Matches |
| ANALYSIS-043, line 252 | Traced the folder read state through `syncFolders`, `refreshFolders`, the All files effect, `setAllFolders`, `listRows` and `holdsNothing`. Probed with two temporary vitest specs in the disposable copy: one on `withChanges` alone, and one on the full `AppStore` with its effect, using a fake service and a stopped-merge change list | The second sentence does not hold once the effect runs. See Re-verification | Still failing (one sentence) |
| ANALYSIS-044 | Traced every caller of `listRows` and the details panel's `listing` | See Re-verification | No change in output |
| Regression | Full .NET suite and interface unit tests in a disposable copy, plus a format check of `VersionFiles.cs` | See Assessment | Passed |

## Findings

**No findings.** This is a recheck, so no new suggestions are raised. The remaining gap is recorded under ANALYSIS-043 below.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-042 | `head=b0e390a … diff=a31db56671a2` | **Listing site, `VersionFiles.cs:220`.** Line 191 has already returned for any listed folder that contains a link, so every folder above `name` is known not to be a link. That leaves the last segment. Git lists files below `name`, so `name` is a directory (or a link to one), `Directory.Exists` is true, and `ContainsLink` tests a `DirectoryInfo` with the same `LinkTarget`/`ReparsePoint` test and the same answer of true on an IO error as `IsLinkToFolder`. The only difference is a race: if a folder above becomes a link between line 191 and line 220, the new code lists the child as a link, which is the safer answer. That window is already known limitation 2. **Lookup site, `:313`.** Four cases: (a) Only the last segment is a link: both old and new return a link item. (b) Neither is a link: both return null. (c) A folder above is a link and the last segment is not, for a path like `J/sub` with git listing files below it: before, null led to `VersionFileNotFoundException("The file is not in this version.")`. Now a link item is returned, and `ReadWorkingFileAsync:375` rejects it because the folder above is a link, with the same exception and message. The endpoint answers 404 in both cases. (d) Both are links: before and after, the request reaches `:375` and is rejected. Case (c) is reachable only by a hand-made request, because `AddUntracked` lists nothing below a link. On macOS git lists a folder link itself (`listed.Contains(path)`), so neither site meets a link. Cost: about one extra `Directory.Exists` and attribute read per level above each distinct untracked child folder of the listed level. This is source observation, not measured. `IsLink` was kept, as proposed. Checks: `VersionFileListTests` and `VersionFileContentTests` pass, with their junction cases, on Windows, inside .NET 360/360 | verified: nothing a user sees changes |
| ANALYSIS-043 | same | **Line 233:** matches the code (see Analysis performed). **Line 252, first sentence** ("shows in the unstaged group until All files has read it, and then disappears"): matches. `changedFolders` (`with-changes.ts:113`) includes the folder of a conflicted file, and `syncFolders:298` reads it when All files opens. While that read runs the folder is drawn, collapsed. Once the read answers, `holdsNothing` hides it. **Line 252, second sentence** ("It comes back only after Collapse all and a refresh"): this does not hold. After Collapse all, `refreshFolders` skips the closed folder (`:216`) and drops its read. But the refresh also writes a new change list, and the All files effect (`app.store.ts:310-317`) then runs `syncFolders`, which reads every folder with a change again, whether it is collapsed or not. The probe on the full `AppStore` (folder `x` holds only a conflicted `x/c.txt`; refresh through `applyChange(status)`) gave the same final state in all three runs: no collapse, Collapse all, and `unstaged:x` collapsed before the conflict. The folder calls after the refresh were `["","x"]`, the reads were `{"":"ready","x":"ready"}`, and the unstaged group had no folder rows. So after Collapse all and a refresh the folder shows only while that read runs, then disappears by itself, which the first sentence already covers. The order is deterministic: the drop in `refreshFolders` runs in the same microtask chain as the last `patchPart`, before the effect is flushed. The wording came from Analysis 3's proposal. Its probe modelled the listing state with `listRows` and left out the store effect. Build 4 copied it faithfully. **Fix:** delete the second sentence. The first sentence alone is accurate for the first read and for every later re-read | still failing: line 252's second sentence; line 233 and line 252's first sentence verified |
| ANALYSIS-044 | same | **`Node.count`:** the details panel's `listing` is undefined unless the mode is `"all"` (`details-panel.ts:81-86`), and `previousAndNext` passes no listing (`diff-view.ts:187`, `:197`). Outside All files, every tree leaf therefore comes from `group.files` (`file !== null`, the placeholder included), so the old `count` equalled `changed`. In All files the old code already emitted `changed`. `count: last.changed` (`file-rows.ts:187`) gives the same output, and the `FolderRow.count` doc comment still holds. **`previousAndNext`:** `listRows` has no side effects, and the unchanged branch (`:181-195`) never used `fileRows`. Moving it to `:197` changes no result and skips the build for an unchanged file. Checks: the `file-rows.spec.ts` counts and the previous/next cases pass, inside 622/622 | verified |

## Assessment and limitations

- **Outcome:**
  - ANALYSIS-042 and 044 are verified, with no change a user can see.
  - ANALYSIS-043 is half fixed. Line 233 and the first sentence of line 252 now match the code. The added sentence "It comes back only after Collapse all and a refresh" does not: the All files effect reads the folder again after such a refresh, and it disappears by itself.
  - The fix is to delete that sentence. It is one line of docs, with no code and no new tests.
  - My predecessor proposed that wording, so the remaining error is Analysis 3's, not Build 4's.
- **Context, not a finding:**
  - `refreshFolders` skips closed changed folders, but the effect's `syncFolders` reads them again straight away.
  - Line 242 ("reads again … the folders with a change") describes this combined result correctly.
  - It is noted here only because it explains the probe result.
- **Checks**, all run in a disposable copy outside the worktree, made with robocopy without `.git`, `bin` and `obj`, and with `ui/node_modules` copied in full. `DOTNET_ROOT` was the repository SDK 10.0.115, set for each process only:
  - `dotnet restore --locked-mode` and `dotnet build -c Release --no-restore`: succeeded, with 0 warnings and 0 errors.
  - `dotnet test -c Release --no-build --no-restore`: passed (360 passed, 0 failed, 0 skipped).
  - `npm test` in `ui/`: passed (34 files, 622 tests), including the boundary check.
  - `dotnet format ZeusApps.Git.slnx --no-restore --verify-no-changes --include src/ZeusApps.Git.Core/Repositories/VersionFiles.cs`: passed.
  - Two temporary probe specs, run with `ng test --include` and never added to the worktree. The `withChanges`-only probe also confirmed the mechanism: without `syncFolders` after the refresh, a collapsed folder stays visible.
  - The copy was deleted afterwards.
- **Not performed:**
  - Browser tests. Build 4 touches no template or style, and the developer ran three Edge spec files.
  - Any check on macOS or a real Mac.
  - A timing of the extra file system calls in `ContainsLink`, which remains a hypothesis and is negligible by inspection.
- **Platform:** git 2.51.0.windows.2 on Windows only.
- **Writes:** this report only. The worktree identity is unchanged.
