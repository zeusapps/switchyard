# Analysis report: remove-worktrees-safely / analysis-001

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, CLI on the path 2.1.358, subagent, `claude-opus-5-6`
- Date: 2026-12-24T17:46Z
- Change root / assignment: `openspec/changes/remove-worktrees-safely`, analysis-001
- Task and requirement references: [tasks](../tasks.md) 1.1-1.6, 2.1-2.3, 3.1; [worktree-removal](../specs/worktree-removal/spec.md), [repository-sidebar](../specs/repository-sidebar/spec.md); [design](../design.md)
- Scope and relevant neighboring paths: `src/`, `tests/`, `ui/src`, `ui/e2e`, `docs/architecture.md`; neighbors `RefWriter`, `IntegrationRunner`, `ProcessRunner`, `VersionLauncher`, the desktop `Program.cs`
- Baseline commit: `7dae974`
- Implementation identity: `head=5cd511c baseline=7dae974 files=55 diff=4f1c83e2961f untracked=0/e3b0c44298fc`
- Before/after identity: the same line before and after; no unexpected change
- Prior reports / rechecked findings: none

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Links | Read `FolderTree`; read the .NET 10 sources `FileSystem.Unix.cs` and `FileStatus.Unix.cs` | No walk or delete enters a link. Each folder is looked at again before its content goes | Windows: no fault found. macOS: ANALYSIS-003 |
| Link that replaces a folder | Reading | Windows can turn only an empty folder into a junction in place. The delete then removes the junction itself. The gap between the look and the listing is a few instructions, under a folder name that no program knows | No finding |
| Order, and the end of each step | Reading; trial with git 2.51 in a scratch repository | See ANALYSIS-001 | The trial covers git, not the app |
| Exceptions between the rename and the end | Followed every call for exceptions that the filters do not name | I found none that leaves the folder renamed without a word. A `GitException` in the last look is caught. A failed rename back names the folder | No finding |
| Queue and locks | Reading | The removal holds the queue, then the locks of the other tabs. A check holds only its own tab's lock, and no holder of the lock for sending lists waits for a tab. I see no deadlock | Reading only |
| The app's own reads | Reading | A failed removal starts the watching again and queues a check | ANALYSIS-002 is a gap beside it |
| Tokens and paths | Reading | A token is tied to one repository and one path. A path is matched against git's list. Try again takes an ID and checks the marker in the name | No finding |
| Windows calls | Reading | The structures, the session end and the growing list are right. Handles are closed. The limit for long paths is documented | No finding |
| Marks | Reading; the six git calls timed on this repository while other heavy work ran | ANALYSIS-005 | The times are too high for a quiet computer; the number of calls is exact |
| Interface | Reading | The windows use the one overlay and its dialog. They follow the text of `docs/architecture.md` for a tab that goes | No finding |
| Builds, suites, browsers | Not performed | QA has them | By assignment |

## Findings

### ANALYSIS-001: A file in use in git's own folder breaks the worktree, and the app says that nothing was removed

- Severity: warning
- Related task / requirement: 1.3, 1.4; "No half removal"; design decision 2, step 5
- Locations: `src/ZeusApps.Git.Core/Repositories/Removal/WorktreeRemoval.cs:119-125`, `:157-171`, `:229-233`
- Observation: The check for files in use asks about the worktree folder only. `git worktree remove` then deletes `.git/worktrees/<id>`. When a program holds a file there, git deletes the other files, ends with exit 255 and leaves the rest. The app takes every exit other than 0 for "git changed nothing". It gives the folder its name back, and the window says "was not removed" and "Nothing was removed." The worktree is then broken: `git status` in it fails with "not a git repository". The staged state is gone, and so is the `HEAD` that held commits without a branch.
- Proposed improvement and benefit: Ask about the files of git's folder too, in the same call: add the files of `FindWorktreeGitFolder(path)` to the list for `FilesInUseCheck.Find`. This is about three lines, and it stops the case before the rename. Also change the message when git fails after that: say that git may have dropped a part of its entry.
- Behavior-preservation risks: The names of the files are made relative to the worktree; a file in git's folder needs its own form. The app's own reads of other tabs can hold such a file for a moment, so a short second try is useful.
- Evidence type: measured result for git; source observation for the app
- Verification / measurement plan: One test like the one for an open file, with the file in `.git/worktrees/<id>`. It expects `InUse` and a worktree that still works.
- Relationship: none

Trial, git 2.51.0.windows.2, folder renamed first, one file of git's folder held without the right to delete:

| Held file | Exit | Git still lists it | `git status` after the name is back |
| --- | --- | --- | --- |
| `index` | 255 | no | 128, not a git repository |
| `HEAD` | 255 | no | 128, not a git repository |
| `logs/HEAD` | 255 | no | 128, not a git repository |
| `gitdir` | 255 | yes | 128, not a git repository |

### ANALYSIS-002: Switchyard blocks the removal itself when it was started in the worktree

- Severity: warning
- Related task / requirement: 1.3; "Files in use": the app ends its own use of the worktree first
- Locations: `src/ZeusApps.Git.Desktop/Program.cs:33`, `src/ZeusApps.Git.Core/Distribution/VersionLauncher.cs:196`; no code in `src/` sets the current folder
- Observation: `switchyard .` typed in a worktree gives the launcher and the app that folder as their current folder for the whole run. Windows then refuses the rename. The app answers "A program uses the folder" and "Close the program, then try again", but the program is Switchyard, and it is not named. Every try fails until the app is started from another place. A start from a terminal with a folder is a supported use.
- Proposed improvement and benefit: In the desktop `Program.cs`, after the folder and the data folder are made absolute, set `Environment.CurrentDirectory` to the program's own folder. In the launcher, remember the first current folder, give it to the child as `WorkingDirectory`, and then leave it too. This is about four lines.
- Behavior-preservation risks: Every relative argument must be resolved first (`--data-dir`, `--start-menu`, the folder). The launcher can start a second version with the same arguments, so that child needs the first current folder.
- Evidence type: source observation; the refused rename was tried in scratch with another program
- Verification / measurement plan: Start the packaged app with `.` in a test worktree and remove that worktree. This is a visible check for the trial.
- Relationship: The missing change of the folder is older. It does harm only since this change.

### ANALYSIS-003: On macOS, removing a link can change the permissions of the file behind it

- Severity: warning
- Related task / requirement: 1.2; "Links stay links"
- Locations: `src/ZeusApps.Git.Core/Repositories/Removal/FolderTree.cs:236-240`
- Observation: `TryRemoveLink` clears the read-only attribute of a link before it deletes the link. On macOS .NET reports the permissions of the target for a symbolic link, and it sets them with `chmod`, which follows the link. A link to a read-only file outside the worktree therefore makes that file writable. The spec forbids any change behind a link. The test `Deleting_a_folder_removes_its_links_and_leaves_everything_behind_them` has such a link and compares the attribute, so I expect it to fail in Validate's macOS job.
- Proposed improvement and benefit: Clear the attribute only on Windows. macOS does not need it to delete a link or a file. Use the same condition at line 199: a file with a second hard link, such as one from a package store, shares its permissions.
- Behavior-preservation risks: None on Windows.
- Evidence type: source observation, in the product and in .NET 10 (`RefreshCaches` and `SetAttributes` of `FileStatus.Unix.cs`); not run on macOS
- Verification / measurement plan: The test named above, in the macOS job.
- Relationship: none

### ANALYSIS-004: Each removal checks all other tabs one after the other

- Severity: suggestion
- Related task / requirement: 1.5; "Clean up worktrees"
- Locations: `src/ZeusApps.Git.Server/Repositories/RemovalManager.cs:151-154`, `:263-273`
- Observation: After each worktree, the manager runs a full check of every other open tab of the repository, one at a time, with the write queue held. Each check runs several git commands and a status. A cleanup of 5 worktrees with 9 other tabs runs 45 checks in sequence. A tab whose worktree is next in the list is checked too.
- Proposed improvement and benefit: Run the checks of one removal at the same time with `Task.WhenAll`, each with its own release. The wait is then about that of the slowest tab.
- Behavior-preservation risks: More git processes run at once. Each lock must still be released when its check fails.
- Evidence type: performance hypothesis for the time; source observation for the count
- Verification / measurement plan: Time one cleanup of 5 worktrees with 9 tabs before and after, in a test repository.
- Relationship: none

### ANALYSIS-005: The marks add six git processes in sequence to each read of the sidebar

- Severity: suggestion
- Related task / requirement: 1.5; "Finished worktrees"
- Locations: `src/ZeusApps.Git.Server/Repositories/RemovalManager.cs:125-145`, `:284-294`; `src/ZeusApps.Git.Core/Repositories/Removal/FinishedWorktrees.cs:39-53`
- Observation: With one merged worktree the read runs `git --version`, `symbolic-ref`, `rev-parse`, `for-each-ref --merged`, `remote` and `log -g`, one after the other, and the sidebar waits for them. The number does not grow with branches or worktrees, so a big repository is no special case. Two of the six are not needed: the open tab already has a git client, and the snapshot already has the names of the remotes.
- Proposed improvement and benefit: Use the client of the tab's open repository for the marks, and pass the `ReferenceSet` instead of its list of references. This saves two of six processes at each read.
- Behavior-preservation risks: The question and the removal must also work through a tab that is not ready, so they keep `CreateClientAsync`.
- Evidence type: source observation for the count. Measured under load: the six took 1.76 s and 1.87 s together, and the two took 0.59 s and 0.43 s of that. A quiet computer is much faster.
- Verification / measurement plan: Time `GET .../references` in a repository with one merged worktree on a quiet computer, before and after.
- Relationship: none

### ANALYSIS-006: The folder is walked twice in a row before the rename

- Severity: suggestion
- Related task / requirement: 1.4
- Locations: `src/ZeusApps.Git.Core/Repositories/Removal/WorktreeRemoval.cs:77`, `:118-123`; `src/ZeusApps.Git.Core/Repositories/Removal/RemovalReader.cs:123`
- Observation: `ReadAsync` walks the whole folder and drops the result. `RemoveFolderAsync` walks it again at once for the list of files. The last look walks it a third time and refuses a repository that appeared, which is the reason given for the second walk. The design measured 1.4 s for a walk of 36,000 entries.
- Proposed improvement and benefit: Keep the `FolderContent` in the read and use it for the check of files in use. This removes one walk, the second call of `Blocked` and a part of the `catch`.
- Behavior-preservation risks: A file that appears between the read and the check is not asked about. The last look still names it when it is not in an ignored folder. In an ignored folder it ends as a file that is left, as a file opened after the check does today.
- Evidence type: source observation; the time is from the design
- Verification / measurement plan: The present tests of the removal.
- Relationship: none

### ANALYSIS-007: Parts that nothing uses, and two copies of git helpers

- Severity: suggestion
- Related task / requirement: 1.1, 1.4
- Locations: `RemovalManager.cs:15`, `:81`, `:204`; `LocalServer.cs:93-94`; `WorktreeRemoval.cs:45-54`, `:94`, `:113`, `:142`; `RemovalReader.cs:43-50`; `RepositoryFolder.cs:32-47`; `ui/src/app/core/repository-types.ts:207`
- Observation:
  - No test uses `LocalServer.Removals` or `RemovalManager.Before`.
  - No test stops at the steps `EndReads`, `CheckFiles` and `Rename`.
  - The interface shows only the message of a refusal. Its `kind` and `folder` travel to the interface and are not read; only tests read `Kind`.
  - `RepositoryFolder.ResolveAsync` and `IsAncestorAsync` repeat `RefWriter.ResolveAsync` and `IntegrationRunner.IsAncestorAsync`.
- Proposed improvement and benefit: Remove the first three groups: about 35 lines and eight constants. Call the present helpers for the last: about 12 lines. The rest of the server code serves a requirement; I found no larger part to leave out.
- Behavior-preservation risks: The tests of refusals must compare the message. `IntegrationRunner.IsAncestorAsync` is private and must become internal.
- Evidence type: source observation
- Verification / measurement plan: Build and the present tests.
- Relationship: none

### ANALYSIS-008: The mark "merged" goes away when git drops the old reflog

- Severity: suggestion
- Related task / requirement: 1.5; "Finished worktrees"
- Locations: `src/ZeusApps.Git.Core/Repositories/Removal/FinishedWorktrees.cs:69-84`
- Observation: A branch counts as merged only when its reflog shows a commit. Git drops reflog entries after 90 days by default. A worktree that was finished longer ago has an empty reflog, gets no mark and is missing from the cleanup. These are the oldest leftovers, which the cleanup is for.
- Proposed improvement and benefit: Count a merged branch without any reflog entry as finished. A new branch always has its entry "Created from", so it stays without a mark. This is about two lines.
- Behavior-preservation risks: In a repository where the user turned the reflog off, a new branch gets the mark. The cleanup still shows what would be lost, and the branch stays.
- Evidence type: measured result for git: after `git reflog expire --expire=now` the same `log -g` prints nothing and ends with exit 0
- Verification / measurement plan: One more worktree with an expired reflog in the test of the marks.
- Relationship: none

### ANALYSIS-009: On macOS a program that stands in the folder does not stop the removal, and no document says so

- Severity: suggestion
- Related task / requirement: 1.3, 3.1; "Files in use", scenario "A terminal stands in the folder"
- Locations: `docs/architecture.md:85` and the known limitations below it; `src/ZeusApps.Git.Core/Repositories/Removal/FilesInUse.cs:37-40`
- Observation: The scenario has no exception for a system. On macOS the check finds nothing, and a rename works while a terminal or an agent has the folder as its current one. Such a program goes on in the renamed folder. What it writes after the last look is deleted. The tests of this scenario end early outside Windows.
- Proposed improvement and benefit: Add one known limitation to `docs/architecture.md` and one item to the macOS checklist. No code: the user works on Windows.
- Behavior-preservation risks: none
- Evidence type: source observation; not run on macOS
- Verification / measurement plan: The item of the checklist on a real Mac.
- Relationship: none

## Re-verification

Not a recheck.

## Assessment and limitations

- The design is sound on Windows: the app deletes the files itself, a rename guards the folder, and a last look follows. I found no path that leads behind a link there.
- Fix ANALYSIS-001, 002 and 003 before the trial. Each fix is a few lines. The others can wait or be dismissed.
- The branch is deleted a moment after its check. A commit in that moment would need a program that moves a branch with no worktree. I raise no finding.
- The write queue is held while the files are deleted, so a commit in another worktree through the app waits. The design decided this.
- When the app ends during the removal, the folder with `.removing-` in its name stays, as the design says. When it ends before git drops its entry, the worktree shows as `missing`.
- Not performed: builds, suites, browsers, the app itself, and any run on macOS. The trials ran only in the scratch folder with their own git configuration. The timed git commands on this repository only read.
- I asked the Linux subsystem of Windows whether it has .NET. It has none, and it was stopped before and after.
- Decisions needed: none.
