# Analysis report: create-worktrees / 003 (change from the trial)

Verdict: **one blocking finding**. 1 critical, 1 warning (not blocking), 2 suggestions.

- ANALYSIS-061 (critical, blocking): on Windows, Discard does not see a link that is in a subfolder, and overwrites a file behind it.
- ANALYSIS-062 (warning, not blocking): each folder behind a link costs a full `git status`. 100 folders took 19 s.

## Review target

- Reviewer / role: analysis-003 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-25T11:08Z
- Change root / assignment: `openspec/changes/create-worktrees` / analysis-003
- Task and requirement references: [tasks](../tasks.md) 4.1, 4.2 and 4.5; [changed-files](../specs/changed-files/spec.md); [design](../design.md) decisions 9 to 13
- Scope and relevant neighboring paths: `git diff 43dc47c 8425ed6 -- src tests ui docs/architecture.md`; also `WorktreeLinks.cs`, `FolderTree.cs`, `FileDiffReader.cs`, `FolderReads.cs`, `CreationEndpoints.cs`, `LocalServer.cs`, `app.store.ts`, `actions.ts`
- Baseline commit: `e52d7ed`
- Implementation identity: `head=8425ed6 baseline=e52d7ed files=55 diff=5da998765e4b untracked=0/e3b0c44298fc` (tracked diff SHA-256 `5da998765e4b88ca284dd1a6db932445de2a3bbcaa7b996e260f5628e044ef21`)
- Before/after identity: the same summary line after the analysis. Outside the scoped paths, QA's evidence folder `reports/evidence/qa-003/` appeared meanwhile.
- Prior reports / rechecked findings: [analysis-001](analysis-001.md), [analysis-002](analysis-002.md); none rechecked

## Analysis performed

The probe ran on Windows with git 2.51 through `scripts/quiet.ps1`. It called the public API of the `ZeusApps.Git.Core.dll` that was built in the worktree after the target commit. Its repositories, junctions and git configuration were in a temporary folder. The folder is removed, its links first.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Refused discard, whole files | Read; probe with the link at the top and in a subfolder, for untracked and committed files | Table under ANALYSIS-061 | ANALYSIS-061 |
| Refused discard, lines | Read | It uses the same check as whole files | Same defect by reading; not run |
| Path parsing in `LinkFiles` | Read, with the tests | `..`, empty names, absolute paths, `.git` in any case, and on Windows `\`, `:` (streams) and names that end in a dot or a space are refused before git runs. Each name must be exactly an entry of its folder, so a short name is not accepted | No finding |
| Nested links, network, `.git` | Read | A link below the target is not followed. A target on the network or inside `.git` is refused | No finding |
| Link swapped between check and open | Read | A short time stays between the check and the open. The present read of the working folder has the same limit, and it is documented there | No finding |
| Access rules | Read `LocalServer`, `RepositoryEndpoints.WithTab` | Host, origin and session checks apply to every endpoint. The new endpoints have no exception | No finding |
| Cost | Read; measured | 100 folders behind one link | ANALYSIS-062 |
| Late answers | Read `readFolder`, `syncFolders`, `setLinks` | When a link goes away, an opened folder is read again, and the newer request wins over the late answer. A new target ends the reads | No wrong rows found; superseded reads go on, see ANALYSIS-063 |
| Tab switch, commit against uncommitted changes | Read | Links, folders and requests are kept by tab. The keys have the group in them (`unstaged:`, `files:`). While the changes are still those of the old selection, `linked` is not taken over | No finding |
| People without links | Read | One read of the links with each refresh in All files, now also for the clean checked-out commit. Nothing more is read | ANALYSIS-063 |
| Duplication | Read | Listing and view reuse `FolderEntry`, `ReadDiskFileAsync` and the unchanged view. The check for a link on the way exists several times, see ANALYSIS-061 and ANALYSIS-062 | Part of those fixes |
| Architecture | Compared `docs/architecture.md` | Agrees with the code, except that Discard does not refuse behind a link in a subfolder | ANALYSIS-061 |

## Findings

### ANALYSIS-061: Discard overwrites a file behind a link that is in a subfolder (Windows)

- Severity: critical, blocking
- Related task / requirement: 4.1; "Nothing is changed through a link"; design decision 13
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs` line 163, in `RefuseBehindLink`; used by `DiscardAsync` (line 103) and `ApplyLinesAsync` (line 240)
- Observation: The check calls `FolderTree.IsLinkFolder(Path.Combine(TopFolder, folder))`, where `folder` is a git path such as `area/src`. `IsLinkFolder` puts `\\?\` before the path. Windows does not accept `/` in such a path, so the folder counts as not there, and the check says "no link". Only a link directly in the top folder is found, and the tests have only such links.
- Trigger: git has the committed file `area/src/code.txt`. The folder `area/src` was replaced by a junction to a shared folder that has its own `code.txt`. Git lists `area/src/code.txt` as modified. The user discards it.

| Probe | Link in the top folder | Link in the subfolder `area` |
| --- | --- | --- |
| Discard a committed path behind the link | Refused, names link and target | **Not refused. The shared file held `SHARED WORK` and now holds the committed text** |
| Discard an untracked file behind the link, with another file | Refused, names link and target | Refused, nothing deleted, but the message is `'area/plans/plan.md' is not inside the repository. (Parameter 'paths')` |

- Effect: the first case loses uncommitted work in the target, with no copy. The second case loses nothing, but it does not name the link, which the requirement asks for.
- Proposed improvement and benefit: give the check a path with the separators of the system, as `LinkReader.Read` does: `Path.GetFullPath(Path.Combine(location.TopFolder, folder))`. One line. Doing the same inside `FolderTree.Extended` would protect every caller, but it is a wider change.
- Behavior-preservation risks: none seen. A link in the top folder works as before.
- Evidence type: measured result (probe) for whole files; source observation for lines
- Verification / measurement plan: run the two present discard tests also with the link one folder deeper, and compare the target file by file.

### ANALYSIS-062: Each folder behind a link runs a full read of all links

- Severity: warning, not blocking (no agreed acceptance or safety rule is broken)
- Related task / requirement: 4.1, 4.5; design decision 11
- Locations: `src/ZeusApps.Git.Core/Repositories/LinkFiles.cs` line 145; `ui/src/app/state/with-changes.ts` lines 363 to 375
- Observation: `LinkAsync` calls `LinkReader.ReadAsync` to check one named link. That runs `git status --untracked-files=all --ignored=matching`, `git ls-files`, and sometimes `git check-ignore`. A link with changes opens by itself, and every folder with a change behind it is one such request, again on every refresh.
- Measured with 3000 committed files and one link with 100 changed folders, 100 reads, 6 at a time, on half of the processors:

| Read | Time |
| --- | --- |
| `ListBehindLinkAsync`, the new read | 19.2 s |
| `ListFolderAsync`, the present read of the same folders | 5.6 s |
| `LinkReader.Read`, the look at the one link | 0.02 s |

- On the first opening the interface does both reads: the present one before the links are known, and then the new one. The browser engines are expected to send about six requests at a time, so a file that the user opens meanwhile waits behind them. That part was not measured.
- Proposed improvement and benefit: check only the named link. `TargetToOpen` in `CreationEndpoints.cs` (lines 78 to 93) already does it: plain names, no link on the way, then `LinkReader.Read`. Move that check beside `LinkReader` and use it in both places. To keep links inside ignored folders refused, run `git check-ignore -q` on the folder that holds the link, and only when the link is not in the top folder. A link in the top folder then needs no git at all.
- Behavior-preservation risks: a link that `LinkReader` does not list, such as one with an empty target in a subfolder that is not ignored, could then be read by a hand-made request. It is still a link of the working folder. The present test for `node_modules/package` must stay green. Keep the exact comparison of the name.
- Evidence type: measured result for the reads; performance hypothesis for the waiting file
- Verification / measurement plan: the present tests of `LinkFileTests`, and the same measurement again.

### ANALYSIS-063: A refresh starts the read of the links several times, and older folder reads go on

- Severity: suggestion; can wait when ANALYSIS-062 is fixed
- Related task / requirement: 4.2, 4.5
- Locations: `ui/src/app/layout/details-panel/details-panel.ts` lines 146 to 154 and 168 to 171; `ui/src/app/state/with-changes.ts` line 374
- Observation: One refresh of the uncommitted changes sets the status once and the changes three times (start, unstaged, staged). Each one can start the read of the links again and end the one before. When a read of the links is complete before the next start, `setLinks` has already started the folder reads. They have no signal of their own, so the next round does not end them. Their answers are thrown away, but git does the work.
- Proposed improvement and benefit: pass the signal of the effect to `setLinks`, and from there to `readFolder` as its batch signal, which it already accepts. Two small edits.
- Behavior-preservation risks: a first read that is ended stays as "Reading the folder" until the next round reads it. The next round does so, because it replaces.
- Evidence type: source observation
- Verification / measurement plan: reading, and the present unit tests.

### ANALYSIS-064: The summary of `ReadVersionFileAsync` now belongs to another method

- Severity: suggestion
- Related task / requirement: 4.1
- Locations: `src/ZeusApps.Git.Core/Repositories/OpenRepository.cs` line 372
- Observation: The two new methods were put between the summary "One file of the version that a target shows" and its method. The summary now describes `ListBehindLinkAsync`, which lists a folder, and `ReadVersionFileAsync` has none.
- Proposed improvement and benefit: move the line down to its method.
- Behavior-preservation risks: none.
- Evidence type: source observation
- Verification / measurement plan: reading.

## Re-verification

Not part of this assignment.

## Assessment and limitations

- Fix ANALYSIS-061 before the new trial package. ANALYSIS-062 is best fixed in the same round: it is small, and its cost comes back with each refresh.
- Apart from ANALYSIS-062, no needless mechanism was found that could be removed.
- Not verified: macOS (only read; there `/` is the separator, so ANALYSIS-061 is not expected), the discard of lines behind a link in a subfolder, the number of requests in the real window, and OneDrive or network targets.
- No full suite was run; QA runs them.
- The only file written in the worktree is this report. No process was left behind.
