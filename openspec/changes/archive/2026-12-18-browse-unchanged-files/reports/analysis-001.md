# Analysis report: browse-unchanged-files / Analysis 1 (milestone, tasks 1.1–1.3 and 2.1–2.3)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code 2.1.352 / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-17T23:50Z
- Change root / assignment: `openspec/changes/browse-unchanged-files` in the worktree on branch `change/browse-unchanged-files` / Analysis 1
- Task and requirement references: tasks 1.1–1.3 and 2.1–2.3 in [tasks.md](../tasks.md); decisions 1–6 in [design.md](../design.md); [changed-files delta](../specs/changed-files/spec.md) (All files); [code-diff-view delta](../specs/code-diff-view/spec.md) (Reading an unchanged file)
- Scope and relevant neighboring paths: `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs`, `FileDiffReader.cs`, `ChangePlan.cs`, `GitClient.cs`, `OpenRepository.cs`, `UntrackedFiles.cs`, `PatchParser.cs`, `ReadGroup.cs`; `src/ZeusApps.Git.Server/Repositories/ChangeEndpoints.cs`, `RepositoryTab.cs`; `ui/src/app/layout/file-list/file-rows.ts`, `file-list.*`; `ui/src/app/layout/details-panel/details-panel.*`; `ui/src/app/layout/diff-view/diff-view.*`; `ui/src/app/state/with-changes.ts`, `with-diff.ts`, `app.store.ts`; `ui/src/app/layout/overlays/actions.ts`; the new .NET tests and `ui/e2e/all-files.spec.ts` (read only)
- Baseline commit: `aaaeca6`
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline aaaeca6 -Paths docs,scripts,src,tests,ui` → 36 files (6 untracked), tracked diff SHA-256 `91706aa2d0f4df8e1f953fbfe02f6f04e399aca6316acf31ad650566a8844bc0`; summary `head=aaaeca6 baseline=aaaeca6 files=36 diff=91706aa2d0f4 untracked=6/f8eaef6d77f1` (matches the assignment)
- Before/after identity: after the analysis the same command printed `head=aaaeca6 baseline=aaaeca6 files=36 diff=91706aa2d0f4 untracked=6/f8eaef6d77f1`; identical, no unexpected mutation
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Architecture: decision 1 | Read `VersionSources.ResolveAsync` against `ChangePlan.CreateAsync`, and both readers' use of it | List and content both go through `VersionSources` for every kind; the stash's untracked tree is in both | One mapping, as designed. One disagreement outside the mapping: ANALYSIS-005 |
| Architecture: decision 2 | Read `ListFolderAsync`, `ListItemsAsync`, `Add`, the three `GitCommands` | Trees are listed one level by `ls-tree`; index and working folder by recursive `ls-files`, cut to one level in `Add` | As designed; per-entry work on all descendants: ANALYSIS-003 |
| Performance: git cost | Read-only timing on this worktree's own repository (1,012 index entries, 17 untracked) | `ls-files -z -s` whole index 0.07 s, `ls-files --others --exclude-standard` 0.09 s; one `ls-tree HEAD -- docs/ scripts/` lists both folders one level in one process; this change's own uncommitted change has 17 folders on the way to its files | Small repository only; git/git not measured. ANALYSIS-004 |
| Performance: processes per action | Counted git commands per request from source | Commit folder: `rev-list` + `ls-tree`; working folder: 2 recursive `ls-files`; tree file read: `rev-list` + `ls-tree` + `cat-file -s` + `cat-file blob` | ANALYSIS-004 |
| Performance: refresh | Read `loadChanges` reread path, `refreshWorkingTree`, `RepositoryTab` debounce (300 ms quiet, 2 s longest) | Every folder in `reads` is read again on each status notice | ANALYSIS-002 |
| Interface: `listRows` | Ran a copy of `file-rows.ts` in Node 24 (type stripping) in a disposable folder outside the worktree, deleted afterwards | Working tree with a conflicted root file: the file is a changed row in Conflicted and also an `UNCHANGED` row in Unstaged | ANALYSIS-001 |
| Performance: 20,000 entries | Same probe, one folder of 20,000 entries opened | `listRows` 8.0 ms for 20,003 rows (mean of 20 runs, Node 24); runs again on each folder answer and toggle; the list is virtual | No finding |
| List and Tree cost | Same probe, `tree` mode without a listing; read the `onInit` effect, `listing`, `allFolderKeys`, `readFolderKeys` | Tree mode `listRows` 0.009 ms; with another mode the effect calls `forgetFolders`, which returns at once; the computed values return early without a listing | Nothing measurable runs when All files is not in use |
| Store | Counted `AppStore` features | 15 features (12 `with*` + `withComputed`, `withMethods`, `withHooks`), unchanged by this change: the folder map lives in `withChanges`, which is the same concern | No finding |
| Aborted reads | Read `readFolder`, `stopFolders`, `syncFolders`, `forgetFolders`, `clearChanges` | A target change, a mode change and a closed tab abort the folder reads and drop the map, so no folder stays "loading"; the endpoint passes the request token to git | No finding, but refresh batches are not aborted: ANALYSIS-002 |
| Duplication: ordering | Compared `compareTreeOrder` and the `order` array in `diff-view.ts` with `treeRows` and `groupsOf`; compared the server's sort with the client's | Same order rule in three places | ANALYSIS-006 |
| Duplication: reuse of `FileDiffReader` | Counted outside uses of the nine helpers that are now `internal`; compared `VersionFiles.Text` with `PatchParser` | Eight are used by `VersionFiles`; `Preview` is not; the endings rule is copied | ANALYSIS-008. Reuse instead of a copy is the right choice |
| Unchanged view in `diff-view.ts` | Read the template and component changes | About 12 `unchanged()` branches reuse the viewport, highlighting, Markdown and special views; a separate component would copy far more | No finding |
| Security: working folder read | Read `FindAsync`, `ReadWorkingFileAsync`, `ContainsLink`, `IsContainedPath`, `ReadWorkingImageAsync`, `UntrackedFiles.LooksBinary` and the tests | Read only after `ls-files` lists the path; full path contained; no link in a parent folder; final link not followed; link checked out as a plain file read as text, at most 4 KiB | Sound for the supported threat model. Test evidence for the parent-link case: ANALYSIS-007. Time of check to time of use: see the assessment |
| Junction probe | A disposable repository with a junction, to see what `ls-files` lists below it | Blocked by the client's auto-mode check (the probe created a junction and removed a folder); not retried | Not performed; ANALYSIS-007 is from reading the source |

## Findings

### ANALYSIS-001: A conflicted file also appears as an unchanged file in the Unstaged group

- Severity: warning
- Related task / requirement: 2.1; changed-files "All files" (changed files keep their badges; unchanged files have none)
- Locations: `ui/src/app/state/with-changes.ts:98-100` (`groupsOf` splits conflicted files out of the unstaged group), `ui/src/app/layout/file-list/file-rows.ts:159-174` (`changedPaths` only holds the files of the group being drawn)
- Observation: in the uncommitted changes, conflicted files form their own group, but the listing belongs to the unstaged group. `treeRows` leaves out a listed entry only when the group's own changes hold that path, so a conflicted path that `ls-files` lists comes back as a dimmed unchanged row under Unstaged. The probe drew `conflicted:file:clash.txt` (changed) and `unstaged:file:clash.txt` (UNCHANGED) for one conflicted root file. Opening the second one reads the working file, with its conflict markers, under the header "Unchanged". `changedFolders` also returns the conflicted file's folders, so they are read, but they start collapsed in Unstaged because that group has no change there.
- Proposed improvement and benefit: leave out every changed path of the listed target, not only the group's own. For example, `Listing` carries `changed: ReadonlySet<string>` built from `parts[0].list.files`, and `treeRows` uses it with `changedPaths`. About 5 lines and one unit case in `file-rows.spec.ts`. A conflicted file is then shown once, with its badge.
- Behavior-preservation risks: a staged-only file still appears unchanged in Unstaged, which is the developer's chosen reading (e2e `all-files.spec.ts:180-193`). Only conflicted paths change.
- Evidence type: measured result (the real `listRows` in Node 24 with a hand-built working-tree input)
- Verification / measurement plan: a unit case in `file-rows.spec.ts` with a conflicted file in the root listing and assert one row; QA can confirm in the browser with a merge conflict.
- Relationship: none

### ANALYSIS-002: A refresh reads every folder ever read again, with no abort and no limit on overlapping batches

- Severity: warning
- Related task / requirement: 2.1; design decision 6 ("reads the expanded folders again and keeps the expansion"); project facts: other programs, including agents, use the same repository at the same time
- Locations: `ui/src/app/state/with-changes.ts:235` (`Object.keys(store.folders()[id]?.reads ?? {}).map((folder) => readFolder(id, folder, true))`), `readFolder` at `:166-183`; `src/ZeusApps.Git.Server/Repositories/RepositoryTab.cs:35-36` (300 ms quiet, 2 s longest)
- Observation: `reads` holds every folder that was read in this target: the root, every folder on the way to a change, and every folder the user opened, including ones closed again and ones that failed. Every status notice for the uncommitted changes reads all of them again. In the working folder each read is two recursive `ls-files` processes, and the root's `--others` walks the whole working folder. While an agent writes files, a notice can come every 2 s. A `replace` read does not set `loading`, and a refresh does not abort the batch before it, so on a slow working folder the batches stack up. Each one starts 2 × (folders read) git processes, and an older answer can arrive after a newer one and overwrite it until the next notice.
- Proposed improvement and benefit: on refresh, read again only the folders that are open now (the root, open folders of changes, and `expandedFolders` minus `collapsedFolders`). Drop the other entries of `reads`, so they are read when the user opens them again. Start each refresh batch with its own `AbortController` that ends the previous one. About 10–15 lines in `with-changes.ts`. This follows decision 6, and the git processes during agent work grow with what is on screen, not with the session's history.
- Behavior-preservation risks: a closed folder that is opened again shows "Reading the folder" briefly instead of stale rows. Expand all's `readFolderKeys` then covers fewer folders after a refresh, which the spec's "already read" wording allows.
- Evidence type: source observation and performance hypothesis (the count of processes is from the source; time not measured)
- Verification / measurement plan: unit test in `with-changes.spec.ts` with a fake service that counts `folder` calls: read the root and three folders, close two, refresh, and expect calls only for the open ones. Optionally count `git.exe` starts while a script touches a file every 500 ms with 30 folders read.
- Relationship: none

### ANALYSIS-003: The working folder listing does work for every file below the folder, not only for the next level

- Severity: suggestion
- Related task / requirement: 1.1; design decision 2 and its accepted risk (many untracked files)
- Locations: `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs:170-181` (every `--others` path goes through `UntrackedItem`), `:187-207` (`IsLink` is a `FileInfo.LinkTarget` call per path), `:229-245` (`ParseIndex` builds an `Item` and splits the header for every index entry below the folder), `:129-158` (`Add` keeps only the next level)
- Observation: `ls-files` is recursive, so for the root folder its output holds every tracked and untracked file of the working folder. Before `Add` throws away everything below the next level, each untracked path costs a file system call (`IsLink`), and each index entry costs several string allocations. The design accepts git's own walk. These calls come on top of it, for every folder on the way to a change, and again on each refresh (ANALYSIS-002).
- Proposed improvement and benefit: cut to the next level first and ask `IsLink` only for an untracked direct child. For example, `Add` takes the raw path and a function that gives the mode, or `UntrackedItem` is called only when the rest of the path has no slash. For index entries, find the tab and test the prefix and slash before splitting the header. About 10 lines; the result does not change.
- Behavior-preservation risks: none to the result; the type of an entry below the next level was never used.
- Evidence type: performance hypothesis
- Verification / measurement plan: in a disposable clone of git/git with 20,000 untracked files in one folder that is not ignored, time `ListFolderAsync(Unstaged, null)` before and after (a small console or test harness, not added to the suite).
- Relationship: ANALYSIS-002 multiplies it

### ANALYSIS-004: Git processes per folder and per file can be cut down; measure opening All files on a deep change

- Severity: suggestion
- Related task / requirement: 1.1, 1.2, 2.1; proposal "a large repository opens as fast as today"
- Locations: `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs:41-52` (`ReadCommitAsync` for commit and compare), `:295` (`BlobSizeAsync`), `:166`; `ui/src/app/state/with-changes.ts:251` (one request per folder, all at once)
- Observation:
  - For commit and compare, `VersionSources` runs `rev-list --parents -n 1` on every request only to get back the hash it was given. `ls-tree <hash>` accepts the commit hash and fails with git's own message for a missing one, so the extra process is needed only for a stash, to find its parents.
  - A tree file read then runs `ls-tree`, `cat-file -s` and `cat-file blob`, and `ls-tree -l` already gives the size.
  - Opening All files sends 1 + F requests, F being the folders on the way to the changes: 17 for this change's own uncommitted change, and over 100 for a wide refactor. Each request costs 2 git processes for a commit and 2 recursive `ls-files` for the working folder.
  - The local server is plain HTTP on loopback (`LocalServer.cs:100`), so the window opens at most 6 connections to it at once, and a diff opened at the same time waits behind the folder reads.
  - On this worktree one `ls-tree HEAD -- docs/ scripts/` listed both folders one level deep in a single process.
- Proposed improvement and benefit: first, resolve commit and compare to `Tree(hash)` without a process, keeping `ReadCommitAsync` for the stash (about 3 lines, one process fewer per folder and per file), and take the size from `ls-tree -l` for trees (one more process fewer per file). Only if measurement shows a delay, let the endpoint take several `folder` values and answer each from one `ls-tree` with several pathspecs, or one `ls-files` pair for the deepest common folder. `syncFolders` then makes one request.
- Behavior-preservation risks: a full hash that names a tree or a tag would be listed instead of refused. The interface sends only commit hashes, and the missing-commit test still gets a `GitException` with git's message.
- Evidence type: source observation (process counts, connection limit of plain HTTP/1.1) and performance hypothesis (delay)
- Verification / measurement plan: on a disposable clone of git/git, select a commit that touches about 50 folders and switch to All files. Record the time until the last folder answer and the number of `git.exe` starts, with and without the `rev-list` change. Also record the time to open a diff right after switching.
- Relationship: none

### ANALYSIS-005: An untracked repository inside the working folder is listed but cannot be opened

- Severity: suggestion
- Related task / requirement: 1.1, 1.2; design decision 1 ("the list and the content can never disagree"); code-diff-view "Reading an unchanged file" (a submodule is described as the diff view describes it)
- Locations: `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs:186-195` (`dir/` from `ls-files --others` becomes a submodule entry `dir`), `:268-269` (the content lookup compares the output with `dir` and never matches `dir/`)
- Observation: the listing shows a nested repository (for example an agent's worktree or a clone inside a folder that is not ignored) as a submodule entry. Opening it asks for `path=dir`, `ls-files --others -- dir` answers `dir/`, the exact comparison fails, and the view shows "The file is not in this version." The other cases of decision 1 agree.
- Proposed improvement and benefit: in the working-folder branch of `FindAsync`, map an output of `path + "/"` to `new Item(path, DiffRecord.Submodule, "")`. `ReadWorkingFileAsync` already describes a submodule. 2 lines, plus one case in `VersionFileContentTests`.
- Behavior-preservation risks: none; a file and a folder cannot share a path.
- Evidence type: source observation
- Verification / measurement plan: an inner `git init` in the test repository, then list the root and read the entry.
- Relationship: none

### ANALYSIS-006: The order of the list is written three times

- Severity: suggestion
- Related task / requirement: 2.1, 2.3
- Locations: `ui/src/app/layout/file-list/file-rows.ts:98-110` (`compareTreeOrder`), `ui/src/app/layout/diff-view/diff-view.ts:177-190` (the `order` array of groups and the comparison), against `file-rows.ts:179-199` (`treeRows` folders first, then files) and `with-changes.ts:96-101` (order of the groups); also `VersionFiles.cs:88-90`, whose sort the client sorts again
- Observation: to find the changed files before and after an unchanged one, `diff-view.ts` rebuilds the tree order with `compareTreeOrder` and copies the group order of `groupsOf`. Today they agree, but a change to one, such as joined folders, natural sort, or a new group, has to be made in the other too. The server's folders-first sort is a third copy, and `treeRows` sorts every node again anyway.
- Proposed improvement and benefit: add the open path as a placeholder file to its group, call `listRows` once, find the placeholder row, and walk to the nearest changed rows on each side. This removes `compareTreeOrder`, its unit tests and the `order` array (about 25 lines) and leaves one rule for the order. The server sort can stay as the design states it, or go, since the client does not depend on it.
- Behavior-preservation risks: the placeholder must not reach the drawn list. It is only in the input of this computed value.
- Evidence type: source observation
- Verification / measurement plan: the existing unit and browser cases for previous and next of an unchanged file.
- Relationship: none

### ANALYSIS-007: The test for a link in a parent folder may not reach the parent-link check

- Severity: suggestion
- Related task / requirement: 1.2 ("a path that resolves outside the repository")
- Locations: `tests/ZeusApps.Git.Tests/VersionFileContentTests.cs:228-254`; `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs:261-269` (listed-by-git gate), `:326-332` (containment and `ContainsLink`)
- Observation: the test asks for `linked/secret.txt` below an untracked junction. Git stops at a link and does not list paths below it, so the `ls-files` gate probably refuses the path before `ContainsLink` runs, and the test would pass without that check. The check alone guards a tracked path whose folder on disk was replaced by a link or junction after checkout: the index still lists `src/a.txt`, and `ContainsLink(top, parent)` is what stops the read. The probe that would settle this was blocked by the client (see Analysis performed).
- Proposed improvement and benefit: QA or the developer removes the `ContainsLink` clause in a scratch copy and runs the test. If it still passes, the test should use a committed `src/a.txt` whose `src` is replaced by a junction (Windows) or a folder link (macOS) to a folder outside. This is evidence for a scenario that task 1.2 names, not a new behavior.
- Behavior-preservation risks: none; test only.
- Evidence type: source observation; not measured
- Verification / measurement plan: the scratch mutation described above.
- Relationship: none

### ANALYSIS-008: Small leftovers of the reuse of `FileDiffReader`

- Severity: suggestion
- Related task / requirement: 1.2
- Locations: `src/ZeusApps.Git.Core/Repositories/FileDiffReader.cs:351` (`Preview` made `internal`, no outside use); `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs:432` copies `PatchParser.Endings` (`PatchParser.cs:119-120`); `VersionFiles.cs:326-332` with `:365` (the containment and link walk is done, and then `ReadWorkingImageAsync` does both again for an image)
- Observation: the reuse of the nine helpers is the right choice, and eight are used. `Preview` did not need to change. The rule for line endings (LF, CRLF or Mixed) now lives in two places.
- Proposed improvement and benefit: put `Preview` back to `private`, and make `PatchParser.Endings` internal and call it from `Text`. 3 lines. The second walk for images costs a few file system calls and can stay.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: build; the existing endings test in `VersionFileContentTests`.
- Relationship: none

## Re-verification

None; first analysis of this change.

## Assessment and limitations

- Covered: the design points, security of the working folder read, the interface points and the performance questions of the assignment, on the reviewed identity. The structure follows the design. One mapping decides the version, the readers reuse `FileDiffReader` instead of copying it, the folder map sits in the existing changes feature (the store stays at 15 features), and nothing measurable runs when All files is not in use.
- Most important: ANALYSIS-001 (a conflicted file shown as unchanged) and ANALYSIS-002 (refresh cost while agents work in the working folder). The rest are bounded simplifications and measurements.
- Time of check to time of use: between `ls-files`, the link checks and the open, another program can swap a file or folder for a link. Only a program that already runs as the same user can do that, and project facts leave such attackers out, so this is a one-line known limitation for `docs/architecture.md` (task 3.2), not code. A benign concurrent change only means the content is newer than the list, which a refresh corrects.
- Not performed: builds, suites and format verification (QA 1 runs them); timing on git/git (plans are in ANALYSIS-002 to ANALYSIS-004); the junction probe (blocked by the client's auto-mode check and not retried); the visual check of dimmed rows and of the band under the header that the PM asked for (left to QA).
- Writes: this report only. The disposable probe folder outside the worktree was deleted.
- Decisions for the orchestrator: whether the staged-only file in Unstaged (developer's reading of "the working folder's other files") matches the spec's scenario wording. This is not a finding of this analysis.
