# Analysis report: create-worktrees / 004 (recheck of Fix 2)

Verdict: **one blocking finding**. 1 critical, 0 warnings, 0 suggestions.

- ANALYSIS-061 to ANALYSIS-064 are verified.
- ANALYSIS-081 (critical, blocking): Discard of a committed entry that is now a junction itself deletes every file in the target of the junction.

## Review target

- Reviewer / role: analysis-004 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-25T12:51Z
- Change root / assignment: `openspec/changes/create-worktrees` / analysis-004
- Task and requirement references: [tasks](../tasks.md) 4.1, 4.2 and 4.5; [changed-files](../specs/changed-files/spec.md); [design](../design.md) decisions 11 and 13
- Scope and relevant neighboring paths: `git diff 8e99489 6027c5b -- src tests ui docs/architecture.md`; all callers of `FolderTree.Extended`; for question 4 also `RefWriter.cs`, `IntegrationRunner.cs`, `SyncRunner.cs`, `WorktreeRemoval.cs`, `LinkMaker.cs`
- Baseline commit: `e52d7ed`
- Implementation identity: `head=6027c5b baseline=e52d7ed files=55 diff=22f04072b443 untracked=0/e3b0c44298fc` (tracked diff SHA-256 `22f04072b44319b8f6644153ee725d46c4b3af3ac6a47341d231241f5444edf2`)
- Before/after identity: the same summary line after the analysis. Outside the scoped paths, QA's evidence folder `reports/evidence/qa-004/` appeared meanwhile.
- Prior reports / rechecked findings: [analysis-003](analysis-003.md), ANALYSIS-061 to ANALYSIS-064

## Analysis performed

The probes ran on Windows with git 2.51 through `scripts/quiet.ps1`. They used Core built from `git archive` of the target, in a temporary folder with isolated git configuration. The folder is removed, its links first.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Discard behind a link | Probe, each with the link in the top folder and in a subfolder: committed file, untracked files, chosen lines, another case of the name, a rename whose old path is behind the link | Ten of ten refused with the link and its target named; the target is unchanged | No finding |
| Missing parent folders | Probe, read | A deleted folder is restored as real folders. The target is not touched | No finding |
| Short names | Read | `LinkAt` resolves a short name to the same folder, so the link is seen. Git must also list the path exactly | No finding; not run |
| A folder that cannot be looked at | Read, with the new test | The request is refused before any change | No finding; the test is in QA's run |
| Committed entry that is itself a link or a folder now | Probe | Table under ANALYSIS-081 | ANALYSIS-081 |
| `FolderTree.Extended` | Probe of seven forms; read of all callers | `C:/a/b` and `//?/C:/a/b` give `\\?\C:\a\b`. `//server/share` gives `\\?\UNC\server\share`. Paths that start with `\\?\` stay as they are | No finding |
| Worktree removal | Probe: `Walk` and `Delete` with a junction in the folder, for four forms of the path | Each time the folder is gone, the junction was named as a link, and its target is unchanged. A Windows name cannot hold a `/`, so no caller can now mean another entry | No finding |
| `FindAsync` against the full read | Probe with eight more links, besides the seven of the new test | Same answer for seven: a committed folder that became a link, links under `tools/*` with an exception, in an ignored folder, behind a link, and in folders with `[ ]` and other letters. Different for one: a link in a subfolder with an empty target. The full read does not list it, and `FindAsync` finds it | No finding: only a hand-made request can ask for it, and it is a link of the working folder |
| Limit of ten folders | Read | `openFolders` and the rows count the same way, the link included | No finding |
| Ended reads in `with-changes` | Read | A newer refresh ends the older one and the reads behind links. A folder left as "loading" is read again, because the next round replaces. When the links cannot be read, the waiting folders are read all the same | No finding |

## Findings

### ANALYSIS-081: Discard of a committed entry that is now a junction deletes the files in its target

- Severity: critical, blocking
- Related task / requirement: 4.1; "Nothing is changed through a link"; design decision 13
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs`: `RefuseBehindLink` (line 153) looks only at the folders above a path; `DiscardAsync` (lines 108 to 141) then gives the path to `git restore`
- Observation: To git for Windows a junction is a plain folder. When `git restore` has to write a file where a folder is, it deletes that folder with all its content, and it goes through the junction.
- Trigger: git has a committed file or symbolic link `docs`. On the disk `docs` is now a junction to a shared folder. A committed link without link support is such a case: git makes a small text file, and the user puts a junction in its place. Git lists `docs` as deleted. The user discards that row.

| Probe: what is at the committed path `docs` now | Result of Discard |
| --- | --- |
| Junction, committed as a file | **Every file in the target is deleted** |
| Junction, committed as a symbolic link | **Every file in the target is deleted** |
| The same two in a subfolder | **Every file in the target is deleted** |
| Junction that git ignores; `docs` is then the only change, so Discard all does it too | **Every file in the target is deleted** |
| Real folder with an own new file and a junction in it | **The own file and every file in the target of the junction are deleted** |
| Symbolic link to a folder | Only the link is replaced; the target is unchanged |
| Submodule with a new commit | Nothing changes |

- Effect: loss of work that no commit and no recycle bin has, in a folder that other worktrees share. The released version uses the same `git restore`, so by reading it has the same gap.
- When git also lists files behind the junction, Discard all is refused because of them. The single row `docs` is not.
- Proposed improvement and benefit: in `DiscardAsync`, before anything changes, refuse a committed path where a folder is now, unless that folder is a symbolic link or the index entry is a submodule. `IsRealFolder` and `FolderTree.IsJunction` already exist; the mode of the entry comes from `git ls-files -s`. Message: "'docs' is a folder or a junction now. Move or remove it first. Nothing was discarded." One check covers all rows of the table that lose work.
- Do not check for a junction alone: a real folder with a junction in it loses the same files, and the user's own new files too.
- Behavior-preservation risks: a committed file that was replaced by a folder can no longer be discarded in one step. A submodule must stay accepted, or Discard all would be refused in a repository with a changed submodule.
- Evidence type: measured result (probe)
- Verification / measurement plan: one test with the cases junction, ignored junction and real folder with a junction in it, comparing the target file by file, and one for a symbolic link that can still be discarded.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-061 | `6027c5b` | The probe of analysis-003 again, now also for lines, another case of the name and a rename: all refused, the target is unchanged, the message names link and target | verified; the related case is ANALYSIS-081 |
| ANALYSIS-062 | `6027c5b` | The same measurement: 100 reads behind a link in the top folder took 0.04 s, before 19.2 s. Behind a link in a subfolder 7.3 s, one `git check-ignore` for each read; the limit of ten folders keeps that small | verified |
| ANALYSIS-063 | `6027c5b` | Read: the links are read once for each complete read of the changes, and the folder reads have a signal that ends them | verified by reading |
| ANALYSIS-064 | `6027c5b` | Read: the summary is on `ReadVersionFileAsync` | verified by reading |

## Other actions that write to the working folder

For the known limits, from reading only. Nothing in this list was run. The app has no check for links in these actions; it relies on git. Git sees a symbolic link, but a junction is a plain folder to it, so on Windows git can write or delete behind a junction where it has committed files.

| Action | Command | What protects the files |
| --- | --- | --- |
| Check out a branch, a new branch or a remote branch | `git switch` | Git refuses when a changed or untracked file would be lost. A file behind a junction that is the same as the committed one can still be replaced by the version of the other branch |
| Pull, update all branches (also in the worktree that holds the branch), merge, rebase and its continue | `git merge`, `git rebase` | As for a check-out |
| Abort of a merge or a rebase | `git merge --abort`, `git rebase --abort` | Weaker: the abort of a rebase puts files back without asking |
| Stash | `git stash push --include-untracked` | The content is in the stash, but git then resets the committed files and removes the untracked ones. By reading, a committed entry that is now a junction is at risk as in ANALYSIS-081 |
| Pop or apply a stash | `git stash pop`, `git stash apply` | As for a check-out. The known limit on links that come back as folders is in the design |

These do not write behind a link: stage, unstage and mark resolved (they change only the index), new worktree (a new or empty folder, and `LinkMaker` looks at each folder on the way), remove worktree (`FolderTree` does not follow links; `git worktree remove` runs only when the folder is gone), and the repair of a reference (only in the git folder).

## Assessment and limitations

- Fix ANALYSIS-081 before the trial package. It is one check in one method.
- The stash row is the one most worth a probe by the PM, because Stash is a daily action and could hit the same state as ANALYSIS-081.
- Not verified: macOS (only read; there is no junction there), short names, network targets, the list of other actions, and the behaviour in the real window.
- No full suite was run; QA runs them.
- The only file written in the worktree is this report. No process was left behind.
