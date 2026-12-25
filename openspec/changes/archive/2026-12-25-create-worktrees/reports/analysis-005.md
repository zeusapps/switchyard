# Analysis report: create-worktrees / 005 (recheck of Fix 3)

Verdict: **no blocking finding**. 0 critical, 1 warning (not blocking), 1 suggestion.

- ANALYSIS-081 is verified.
- ANALYSIS-101 (warning, not blocking): only when the user has set `submodule.recurse=true` in git, Discard of a submodule deletes uncommitted work inside it. One git option fixes it.

## Review target

- Reviewer / role: analysis-005 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 / subagent, auto mode / claude-opus-5-6
- Date: 2026-12-25T13:46Z
- Change root / assignment: `openspec/changes/create-worktrees` / analysis-005
- Task and requirement references: [tasks](../tasks.md) 4.1; [changed-files](../specs/changed-files/spec.md) "Nothing is changed through a link" and "Discard never clears a taken place"; [design](../design.md) decision 13
- Scope and relevant neighboring paths: `git diff 9995099 1736315 -- src tests ui docs/architecture.md`; all of `DiscardAsync` and `ApplyLinesAsync` in `RepositoryWriter.cs`
- Baseline commit: `e52d7ed`
- Implementation identity: `head=1736315 baseline=e52d7ed files=56 diff=8134d5bf9168 untracked=0/e3b0c44298fc`
- Before/after identity: the same summary line after the analysis
- Prior reports / rechecked findings: [analysis-004](analysis-004.md), ANALYSIS-081

## Analysis performed

The probes ran on Windows with git 2.51 through `scripts/quiet.ps1`. The main probe used Core built from `git archive` of the target. All repositories were in a temporary folder with isolated git configuration. The folder is removed, its links first.

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Nothing changes before all checks passed | Read; probe with another changed file in the request | `git restore` and the deletes come after the last check. In each refused case all own files and the target are unchanged | No finding |
| Case differences | Probe: committed `docs`, junction `DOCS` | Refused | No finding |
| Early end at a missing folder | Probe | A deleted folder with two files is restored. A taken place later in the same request is still found | No finding |
| File where a folder was | Probe | Refused, names the file. The new file and the other named file stay | No finding |
| Reparse tags that are no link | Probe with a made tag on a folder and on a file; one app execution alias, only looked at | The folder counts as a folder, the files as files, none as a link. So such a folder at a committed path is refused, and such a folder above a path is no obstacle | No finding. A real OneDrive placeholder was not tried; by reading its tag is no link either |
| Tag that cannot be read | Read | It is an exception, so the discard is refused | No finding |
| Submodules | Probe with and without `submodule.recurse` | Without it nothing changes, also with a junction in the submodule's place | ANALYSIS-101 for `submodule.recurse=true` |
| Cost | Probe with 5000 paths in 500 folders | Taken places 0.1 to 0.2 s, links 0.03 to 0.12 s, of a discard of about 7 s. Git runs once more only for a path where a folder stands | No finding |
| Paths left that delete something not named | Read; probe | Only ANALYSIS-101. Another program can still put a folder in place in the short time between the check and `git restore`; the app cannot close that gap | Known limit, one line is enough |
| Requirement and architecture | Compared | "Discard never clears a taken place" and "Discard safety" agree with the code and the probe, except that "a submodule is a folder that git leaves" is not true for ANALYSIS-101 | See ANALYSIS-101 |
| Browser test | Read | The corrected test waits for the row of the earlier read | No finding |

## Findings

### ANALYSIS-101: With `submodule.recurse=true`, Discard of a submodule clears the work inside it

- Severity: warning, not blocking. It needs a git setting that is off by default, and it is older than this change.
- Related task / requirement: 4.1; "Discard never clears a taken place"
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs` line 141
- Observation: `git restore` follows the setting `submodule.recurse`. The check lets a submodule pass, because git normally leaves its folder alone.
- Trigger: the setting is on, a file in the submodule `own` has an uncommitted edit, and the user discards the row `own`.

| Probe | `submodule.recurse` off | `submodule.recurse` on |
| --- | --- | --- |
| Uncommitted edit in the submodule | Stays | **Lost** |
| Junction in the place of the submodule | Target unchanged | Git fails, and leaves a new file `.git` in the target. The files that were there are unchanged |

- Proposed improvement and benefit: `restore --worktree --no-recurse-submodules`. One word. Then Discard does the same with every setting, and the sentence in `docs/architecture.md` is true.
- Behavior-preservation risks: a user with this setting can no longer reset a submodule by Discard. Without the setting that never worked.
- Evidence type: measured result. The option was tried with git alone: the edit in the submodule stays, and the other named file is restored.
- Verification / measurement plan: the present submodule test, with the setting on and an uncommitted edit in the submodule.

### ANALYSIS-102: Two methods walk the same folders of the same paths

- Severity: suggestion, can wait
- Related task / requirement: 4.1
- Locations: `src/ZeusApps.Git.Core/Repositories/RepositoryWriter.cs` lines 154 to 192 and 199 to 233
- Observation: `RefuseBehindLink` and `RefuseTakenPlaceAsync` both look at each folder above each path, with their own list of known folders and their own early end. Every caller of the second one calls the first one before it.
- Proposed improvement and benefit: let the first walk also refuse a folder place where a file stands. The second method then looks only at the path itself. This removes one loop, about 20 lines.
- Behavior-preservation risks: the message for a file in the way must stay. An untracked path cannot have a file above it, so nothing new is refused.
- Evidence type: source observation
- Verification / measurement plan: the present tests.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-081 | `1736315` | All rows of its table again, each in the top folder and in a subfolder: junction over a committed file, over a committed symbolic link, ignored junction with Discard all, and real folder with an own file and a junction in it are refused, and own files and target are unchanged. The same for chosen lines. A symbolic link to a folder or to a file is replaced, and its target is unchanged. A submodule is left alone with git's default settings (tried in the top folder only) | verified |

## Assessment and limitations

- Nothing here holds back the trial package. ANALYSIS-101 is worth taking along when the file is open, because it is one option.
- Not verified: macOS (only read), a real OneDrive placeholder, and the real window.
- No full suite was run; QA runs them.
- The only file written in the worktree is this report. No process was left behind.
