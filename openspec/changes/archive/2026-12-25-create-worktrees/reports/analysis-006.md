# Analysis report: create-worktrees / 006 (recheck of Fix 4)

Verdict: **no blocking finding**. 0 critical, 1 warning (not blocking, one sentence in the specification).

- ANALYSIS-101 and ANALYSIS-102 are verified.
- No protection of ANALYSIS-061 or ANALYSIS-081 was lost: 44 probe cases, each with the expected result.

## Review target

- Reviewer / role: analysis-006 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-25T14:45Z
- Change root / assignment: `openspec/changes/create-worktrees` / analysis-006. The assignment asks only for critical findings and warnings.
- Task and requirement references: [tasks](../tasks.md) 4.1; [changed-files](../specs/changed-files/spec.md) "Nothing is changed through a link" and "Discard never clears a taken place"
- Scope and relevant neighboring paths: `git diff 4fbfa90 b344741 -- src tests ui docs/architecture.md`; all of `DiscardAsync` and `ApplyLinesAsync` in `RepositoryWriter.cs`; `FolderTree.Walk`
- Baseline commit: `e52d7ed`
- Implementation identity: `head=b344741 baseline=e52d7ed files=56 diff=05a5b2cbf4f7 untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line after the analysis
- Prior reports / rechecked findings: [analysis-005](analysis-005.md), ANALYSIS-101 and ANALYSIS-102; protections of ANALYSIS-061 and ANALYSIS-081

## Analysis performed

The probe ran once, on Windows with git 2.51, through `scripts/quiet.ps1`. It used Core built from `git archive` of the target, in a temporary folder with isolated git configuration. The folder is removed, its links first. All cases but the submodules ran in the top folder and in a subfolder. Each request also named another changed file, except the cases with chosen lines.

| Area | Evidence | Outcome |
| --- | --- | --- |
| Behind a link (ANALYSIS-061) | Committed file, untracked files, chosen lines, another case of the name, a symbolic link, a junction whose target is gone: all refused, the link and its target are named | No finding |
| Taken place (ANALYSIS-081) | Junction over a committed file and over a committed link, junction to an empty folder, ignored junction with Discard all, chosen lines, folder with an own file and a junction, new file where a folder was: all refused. A symbolic link at the path is replaced, and its target is unchanged | No finding |
| `HoldsOnlyFolders` | Only empty folders: the file is restored. A junction, a symbolic link, a hidden system file or an ignored file deep in them: refused | No finding |
| Merged walk `RefuseTakenFolders` | Read: it looks at each folder above every path, for whole files and for lines. A look that fails refuses the request | No finding |
| Nothing changes on a refusal | Own files, the other named file and the target are unchanged in each refused case | No finding |

## Findings

### ANALYSIS-111: The requirement still forbids what the app now does with an empty folder

- Severity: warning, not blocking. The code is right; the text is behind it.
- Related task / requirement: "Discard never clears a taken place"; follows QA-101
- Locations: `openspec/changes/create-worktrees/specs/changed-files/spec.md` line 53; also `design.md` decision 13
- Observation: The requirement says that the app discards nothing when a folder takes the place of a committed file. Since Fix 4 the app restores the file when that folder holds nothing but empty folders. `docs/architecture.md` says so, the specification and the design do not.
- Proposed improvement and benefit: add one sentence to the requirement, for example "A folder that holds nothing but empty folders SHALL NOT be in the way." Add the same exception to decision 13. The archived specification is then true.
- Behavior-preservation risks: none, text only.
- Evidence type: source observation and probe
- Verification / measurement plan: reading. No code recheck is needed.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-101 | `b344741` | With `submodule.recurse` on and off, the uncommitted edit in the submodule stays, and the other named file is restored. With a junction in the submodule's place, the target has no new `.git` and is unchanged | verified |
| ANALYSIS-102 | `b344741` | Read: one walk looks at the folders above a path, the second method only at the path itself | verified |

## Assessment and limitations

- Nothing here holds back the change.
- Not verified: macOS (only read), a real OneDrive placeholder, and the real window.
- No test suite was run, as assigned.
- The only file written in the worktree is this report. No process was left behind.
