# Analysis report: browse-unchanged-files / Analysis 3 (completion review)

## Review target

- Reviewer / role: code analyzer subagent / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code (version not exposed to the subagent; the ledger records 2.1.352) / subagent, auto mode / claude-opus-5-5
- Date: 2026-12-18 (UTC)
- Change root / assignment: `openspec/changes/browse-unchanged-files` in the worktree on branch `change/browse-unchanged-files` / Analysis 3
- Task and requirement references: tasks 1.1–2.3 and 3.2 in [tasks.md](../tasks.md); decisions 1–6 in [design.md](../design.md); [changed-files delta](../specs/changed-files/spec.md) (All files); [code-diff-view delta](../specs/code-diff-view/spec.md) (Reading an unchanged file); the Build 3 section of [findings.md](findings.md)
- Scope and relevant neighboring paths: the whole `git diff e58ecef b0e390a` (38 files under `docs`, `src`, `tests`, `ui`); neighbors read: `src/ZeusApps.Git.Core/Repositories/ChangeReader.cs`, `StatusReader.cs`, `UntrackedFiles.cs`, the unchanged parts of `FileDiffReader.cs`
- Baseline commit: `e58ecef` (step 5's last commit)
- Implementation identity (before): `./scripts/review-identity.ps1 -Baseline e58ecef -Paths docs,scripts,src,tests,ui` → HEAD `b0e390a3b75d…`, 38 files (6 added, 32 modified, 0 untracked), tracked diff SHA-256 `6eb0cdfdf8f842440e9b19eb32cb4d488009b2bf17c1f23dde4b59411fc142fc`; summary `head=b0e390a baseline=e58ecef files=38 diff=6eb0cdfdf8f8 untracked=0/e3b0c44298fc` (matches the assignment)
- Before/after identity: after the analysis the same command printed `head=b0e390a baseline=e58ecef files=38 diff=6eb0cdfdf8f8 untracked=0/e3b0c44298fc`. The two are identical. Outside the scoped paths, `reports/findings.md` (orchestrator) and four `screenshots/qa-003-*.png` (QA 3) changed while this analysis ran; neither is mine.
- Prior reports / rechecked findings: [Analysis 1](analysis-001.md), [Analysis 2](analysis-002.md), [QA 1](qa-001.md), [QA 2](qa-002.md); rechecks of ANALYSIS-026 and QA-026

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Recheck ANALYSIS-026 | Read `VersionFiles.FindAsync` (`:303-329`), `IsLinkToFolder` (`:240-251`), `ReadWorkingFileAsync` (`:377-408`) and the test `A_link_to_a_folder_outside_the_repository_is_one_entry_and_nothing_below_it_is_listed` (`VersionFileListTests.cs:136-178`) | A path that git does not list itself, but with listed paths below it and a link to a folder on disk, becomes a `SymbolicLink` item. The read still runs the containment and parent-link check and never follows the link. The test opens `linked` and `src/nestedlink` (a junction on Windows, a folder link on macOS) and expects the link kind with a target. | Verified. Reachability: ANALYSIS-041 |
| Recheck QA-026 | Read `treeRows` (`file-rows.ts:135-196`) and `holdsNothing` (`:201-203`). Ran a copy of `file-rows.ts` in Node 24.13 in a disposable folder outside the worktree, with a junction whose files are untracked changes and a root listing that holds the junction as `symbolicLink` | Rows: folder `junc` (2 changes) > folder `junc/sub` > changed files. No link row for `junc`. Unchanged `b.txt` stays. | Verified: the junction is shown once |
| Recheck QA-026, git side | Disposable repository with git 2.51.0.windows.2: a junction to a folder with two files, and a junction to a folder that holds only a nested repository. Compared `status --porcelain=v2 -z --untracked-files=all` with `ls-files -z --others --exclude-standard` | Both list `junc/secret.txt`, `junc/sub/deep.txt` and `jrepo/inner/`. `StatusReader.UntrackedPaths` drops `jrepo/inner/` (a nested repository) | The two git listings agree. Consequence: ANALYSIS-041 |
| `holdsNothing` and the conflict limitation | Same Node probe with a conflicted `sub/clash.txt` and a modified `quiet.txt`. Three states: `sub` being read; `sub` read (the state after All files opens, since `changedFolders` includes conflicted files); `sub` dropped by a refresh after Collapse all | While `sub` is being read: a closed `unstaged:sub` row. Once it is read: no `sub` row in Unstaged. After Collapse all and a refresh: a closed `unstaged:sub` row again | The rule is correct, but the docs line about it is not: ANALYSIS-043 |
| Rebase onto `e58ecef` | `git diff aaaeca6 cdb1b3c \| git patch-id --stable` against `git diff e58ecef b0e390a \| git patch-id --stable`, whole and per file | Both patch IDs are `4ea78c3a122e…`, with no difference in any file. Step 5's last commit touched only `docs/architecture.md`, `ui/.../mascot.scss` and `ui/.../tab-bar.scss` in the scoped paths. Of these, only `docs/architecture.md` is shared, and the patch there is identical. | Nothing was dropped or duplicated, and no semantic overlap was found (no `src` change in `e58ecef`) |
| Dead code from the fixes | `git grep` for `compareTreeOrder`, the old `order` array, `comparePaths`, `WithMode`, `listingOf`, `changedFolders` and the nine helpers made `internal`. Checked that every one has a caller outside its file. | `compareTreeOrder` appears only in old reports. Every helper made `internal` is used by `VersionFiles`. `PatchParser.Endings` is used once. `comparePaths` was already exported before this step. | No leftover from the removal of `compareTreeOrder`. Two small leftovers elsewhere: ANALYSIS-044 |
| Duplication across builds | Compared the link checks: `VersionFiles.IsLink`, `IsLinkToFolder`, `FileDiffReader.ContainsLink`, `UntrackedFiles.Describe` | `IsLinkToFolder` is the single-segment form of `ContainsLink`'s loop body, including its IO-error answer | ANALYSIS-042 |
| Design and spec deltas against the final code | Walked decisions 1–6 and each scenario's code path | Decision 1: one mapping. Decision 2: trees one level from git; index and working folder cut on the server; folders first by name. Decision 3: the read gates as written. Decision 4: listing input, unstaged group always shown, Expand all on read and changed folders only. Decision 5: one column, no folds or signs, previous/next on changed files. Decision 6: open folders reread, the others dropped, "has changes now" with Close. | They match. The only additions (`-l` sizes, the junction rule, `holdsNothing`) are refinements, not contradictions. No delta needs a change |
| Cost of All files when it is off | Read the store effect, `forgetFolders`, `loadChanges` → `refreshFolders`, `details-panel` computed values. Timed old (`e58ecef`) and new `listRows` in Node 24 on copies outside the worktree, 20 runs after 5 warm-up runs | Store and panel: early returns, no request. `listRows`, 200 changed files: path 0.14 → 0.12 ms, tree 0.37 → 0.50 ms. 20,000 changed files: path 14.6 → 12.8 ms, tree 29.7 → 38.9 ms (per-folder re-sort of leaves, the changed-path set and the changed count) | Measured. +9 ms only at 20,000 changes in Tree mode, on toggle and on new changes, not on scroll. No finding |
| Task 3.2: `docs/architecture.md` "Browsing unchanged files (step 5a)" | Checked each statement against the endpoints, `WithTarget` (400 on `ArgumentException`), `VersionSources`, `VersionFiles`, `with-changes.ts`, `file-rows.ts`, `diff-view.*`, `with-diff.ts`, `app.store.ts` | Endpoints, query fields, 400/404/500 behavior, version table, working folder rules, refresh and Expand all, unchanged view and "now changed" all match. Known limitations 1–4 match the code (1 rechecked with git above, 3 traced in Analysis 2, 4 probed in Analysis 2) | Two statements do not match: ANALYSIS-043 |
| Junction lookup reachability | Traced which entries reach `FindAsync` from the interface after the QA-026 rule | A junction's link entry is drawn only when no changed path lies below it | ANALYSIS-041 |

## Findings

### ANALYSIS-041: After the QA-026 rule, the junction branch in `FindAsync` serves only a junction that holds nothing but nested repositories

- Severity: suggestion
- Related task / requirement: 1.2; ANALYSIS-026 and QA-026 (Build 3); project facts, Scope of robustness ("a rare path gets a one-line known limitation, not code")
- Locations: `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs:325-328` at `b0e390a`; `docs/architecture.md:239` (last sentence); `tests/ZeusApps.Git.Tests/VersionFileListTests.cs:162-170`
- Observation: Build 3 made two changes for the same junction. The first opens the junction's link entry as a link (ANALYSIS-026). The second hides that link entry when a folder of changes has the same path (QA-026). On Windows, git lists every file below an untracked junction in both `status --untracked-files=all` (the change list) and `ls-files --others` (the listing), under the same ignore rules. This was measured with git 2.51.0.windows.2. So whenever the listing has a link entry for a junction, the Unstaged group also has changes below it, and `treeRows` hides the link. The interface can reach the branch at `:325-328` in two cases only:
  - a junction whose only untracked content is nested repositories, which `StatusReader.UntrackedPaths` drops from the changes;
  - the moment between a new listing and the next change list.
- Proposed improvement and benefit: either keep it (4 lines, and it keeps decision 1 true for that narrow case), or remove the branch and its docs sentence. In that case the Windows part of the test opens nothing, and the narrow case gets one known-limitation line instead. Not worth a fix round on its own. Take it along only if another fix round happens.
- Behavior-preservation risks: removing it makes a link entry of such a junction say "The file is not in this version." on Windows. macOS is unaffected, because git lists a folder link itself, and the `listed.Contains(path)` branch reads it as a link.
- Evidence type: measured git output plus source observation
- Verification / measurement plan: if removed, the existing `VersionFileListTests` case keeps its listing assertions, and its opening loop runs only where git lists the link itself.
- Relationship: ANALYSIS-026, QA-026

### ANALYSIS-042: `IsLinkToFolder` is a second copy of `ContainsLink`'s per-segment rule

- Severity: suggestion
- Related task / requirement: 1.1, 1.2; role: copies of one rule
- Locations: `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs:240-251` (`IsLinkToFolder`), used at `:220` and `:326`; `src/ZeusApps.Git.Core/Repositories/FileDiffReader.cs:384-405` (`ContainsLink`)
- Observation: `IsLinkToFolder` tests `LinkTarget is not null || ReparsePoint`, and answers true on an IO error. That is exactly the body of `ContainsLink`'s loop for one segment. Both call sites have already established that the parent folders are not links:
  - `AddUntracked` returns early when the listed folder contains a link (`:191`).
  - `ReadWorkingFileAsync` checks the parents again after `FindAsync`.

  So `ContainsLink(top, Path.Combine(top, name))` gives the same answer at both sites. The rule for "is this a link or reparse point" now lives in two places, introduced by Builds 2 and 3.
- Proposed improvement and benefit: replace `IsLinkToFolder` with `FileDiffReader.ContainsLink(top, …)` at both sites and delete the 12-line method. Keep `IsLink`, which deliberately tests only `LinkTarget` for a direct child file, so a file with another reparse tag is still read as a file.
- Behavior-preservation risks: `ContainsLink` also walks the segments above. They were already checked, so the result is the same, with a few more file system calls per listed child folder.
- Evidence type: source observation
- Verification / measurement plan: the existing link and junction cases in `VersionFileListTests` and `VersionFileContentTests`, on Windows and macOS.
- Relationship: none

### ANALYSIS-043: Two statements of the new docs section do not match the code

- Severity: suggestion
- Related task / requirement: 3.2 ("Verify it against the code")
- Locations: `docs/architecture.md:252` and `:233` at `b0e390a`; `ui/src/app/state/with-changes.ts:113-124` (`changedFolders`), `:205-219` (`refreshFolders`); `ui/src/app/layout/file-list/file-rows.ts:201-203` (`holdsNothing`); `src/ZeusApps.Git.Core/Repositories/VersionFiles.cs:161-181`
- Observation:
  - Line 252 says that during a conflict, a folder whose only file is conflicted "shows in the unstaged group until it is opened, and then disappears". `changedFolders` takes every path of the unstaged part, conflicted ones included, so that folder is read when All files opens and at every refresh. Once read, `holdsNothing` hides it. The probe shows the row only for two moments:
    - while its first read is in flight;
    - after the user collapsed it (for example with Collapse all) and a refresh dropped its read.

    The second is the only state the user can notice. QA 2 saw the row before Build 3 added `holdsNothing`.
  - Line 233 says "A tree or index folder is cut to its next level on the server". A tree is listed one level by `ls-tree` itself. The sources that are cut on the server are the index and the working folder (recursive `ls-files`), as design decision 2 states.
- Proposed improvement and benefit: reword line 252 as "after Collapse all and a refresh, a folder whose only file is conflicted shows in the unstaged group until it is opened again, and then disappears". Reword line 233 as "An index or working folder listing is cut to its next level on the server". Two sentences, no code.
- Behavior-preservation risks: none (documentation).
- Evidence type: measured result (the real `listRows` in Node 24) and source observation
- Verification / measurement plan: reread the two lines against `changedFolders`, `refreshFolders` and `ListItemsAsync`.
- Relationship: notes of task 3.2 from Analysis 2 and QA 2

### ANALYSIS-044: Two small leftovers in the interface across the builds

- Severity: suggestion
- Related task / requirement: 2.1, 2.3; role: leftovers, two mechanisms for one job
- Locations: `ui/src/app/layout/file-list/file-rows.ts:129`, `:188`, `:205-216`; `ui/src/app/layout/diff-view/diff-view.ts:179-182`
- Observation:
  - `Node.count` and `Node.changed`: `treeRows` uses `changed` in All files and `count` elsewhere (`:188`). Outside All files, no listing reaches `treeRows`, because the details panel passes one only in that mode and `previousAndNext` passes none. So every leaf is a changed file there, and `count === changed`. In All files, `count` is computed and never read.
  - `previousAndNext` builds the plain `fileRows` list (`:179`) before the branch for an unchanged file (`:182`), which never uses it. Analysis 2 measured that list at 19 ms of the 35 ms recompute at 20,000 changed files, and 0.4 ms at 200. It noted this without a finding, because a recheck allows none.
- Proposed improvement and benefit:
  - Drop `count` from `Node`, keep `changed`, and emit `count: last.changed`. This takes about 4 lines, and the same counting loop remains.
  - Move the `fileRows` line below the unchanged branch.

  Both changes keep the output identical. Take them along only if another fix round happens.
- Behavior-preservation risks: the folder count in Tree mode stays equal, since every leaf there is a change.
- Evidence type: source observation (the 19 ms is Analysis 2's measurement)
- Verification / measurement plan: the existing `file-rows.spec.ts` counts and the previous/next cases.
- Relationship: ANALYSIS-006 (the placeholder walk that left the plain list in front of it)

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-026 | `head=b0e390a baseline=e58ecef files=38 diff=6eb0cdfdf8f8 untracked=0/e3b0c44298fc` | `FindAsync:325-328` returns a `SymbolicLink` item for a junction that git lists only below. `ReadWorkingFileAsync` then shows the target from `LinkTarget` after the containment and parent-link check, and never reads below it. The test at `VersionFileListTests.cs:162-170` opens a junction (Windows) and a folder link (macOS) and expects the link kind and a target. Git output for a junction was measured again in a disposable repository (git 2.51.0.windows.2): only paths below it, never the junction. Mutation not rerun. | verified; reachability in ANALYSIS-041 |
| QA-026 | same | The shared-path rule (`file-rows.ts:158-164`) hides the link entry when a folder node of the same name exists. In the Node probe, the junction showed once, as the folder of its two changes, and an unchanged sibling stayed. Changes are added to the tree before the listing, so the folder node always exists first. The server never returns a link and a folder of the same name (`Add` keeps the folder). `holdsNothing` hides only folders that were read. Unread ones stay, as the unit case at `file-rows.spec.ts:207` asserts. The names outside the repository that git reports as changes are recorded as known limitation 1, as the PM decided. | verified |

## Assessment and limitations

- The step is complete and coherent at `b0e390a`. The design and both spec deltas match the final code. The rebase onto `e58ecef` carried the patch over byte for byte (identical patch ID), and step 5's last commit shares no code with it. Removing `compareTreeOrder` left nothing behind. All files costs nothing measurable when it is off, apart from about 9 ms more per Tree list build at 20,000 changed files. The new docs section is accurate apart from two sentences (ANALYSIS-043).
- Recommendation: fix ANALYSIS-043 before task 3.3 (two sentences in docs). Take ANALYSIS-041, 042 and 044 along only with another fix round. None blocks.
- Not performed: builds, suites and format checks (QA 3 runs them); a mutation run for the junction test; macOS and a real Mac; timing on a large repository such as git/git (the deferred batching of ANALYSIS-004 still waits for a measurement).
- Probes: a disposable repository with two junctions, and a Node folder with copies of `file-rows.ts` from `e58ecef` and `b0e390a`, both outside the worktree. The junctions were removed as links only, and the folder was deleted. The files the junctions pointed to were still present before the deletion, so nothing was followed.
- Writes: this report only.
- For gate B: the main worktree's branch for the look-and-feel work showed uncommitted edits to `details-panel.*` when this session started (not inspected). This step also changes `details-panel.html` and `details-panel.ts`, so expect a merge there.
