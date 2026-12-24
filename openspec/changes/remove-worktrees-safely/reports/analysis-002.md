# Analysis report: remove-worktrees-safely / analysis-002

## Review target

- Reviewer / role: code-analyzer
- Client / version / mode / model (resolved ID): Claude Code, CLI on the path 2.1.358, subagent, `claude-opus-5-6`
- Date: 2026-12-24T19:09Z
- Change root / assignment: `openspec/changes/remove-worktrees-safely`, analysis-002, recheck of fix round 1
- Task and requirement references: [tasks](../tasks.md) 1.1-1.6, 2.2, 3.1; [worktree-removal](../specs/worktree-removal/spec.md), [repository-sidebar](../specs/repository-sidebar/spec.md)
- Scope and relevant neighboring paths: the commit "Step 9a: fix round 1" in `src/`, `ui/src`, `tests/` and `docs/architecture.md`; the startup code around it
- Baseline commit: `7dae974`
- Implementation identity: `head=47ef93d baseline=7dae974 files=59 diff=55859fc65cb2 untracked=0/e3b0c44298fc`
- Before/after identity: the same line before and after; no unexpected change
- Prior reports / rechecked findings: [analysis-001](analysis-001.md); ANALYSIS-001, 002, 003, 005, 007, 008, 009. ANALYSIS-004 and 006 are deferred and were not rechecked.

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Check of git's own folder and its waits | Reading | At most three looks with two waits of 0.1 s, before anything changes. A cancel in a wait ends the removal with nothing changed. A repository without a main worktree gives a correct relative name too | No finding |
| Parser of git's warnings | Reading; git 2.51 for Windows in scratch | Git writes the path as it is, without quoting. The parser takes the first quote and the last `': `, so quotes in a name do no harm. A line that it cannot read refuses the removal | No finding |
| Language of git | Search in `src/`; scratch trial with German and Polish | The app does not fix the language. Git for Windows ships no translations and answered in English. A translated git on macOS would hide the warning from the parser, but the app's own walk comes first and refuses a folder that cannot be read | No finding |
| Files under a gitlink | Reading; `ls-files -v -s -z` in scratch | The record is `tag mode id stage TAB path`, as the code reads it, also for a name with a space. An initialized submodule is refused before | No finding |
| Parallel read of the cleanup list | Reading | Four at a time. The order of git stays. `Task.WhenAll` waits for every read before the slots are released. The questions are kept by worktree in a concurrent dictionary | No finding |
| Current folder: paths resolved later | Read every use of a relative path in `src/` | The data folder, the folder and the Start menu folder are absolute before the change. The icon and the installation use the program's own path. Git is searched only in absolute entries of `PATH` | No finding |
| Current folder: updates | Reading | An update replaces folders below the installation, not the installation folder. A restart passes absolute paths. A second start by the launcher gets the first folder again | No finding |
| Current folder: programs that the app opens | Reading | An editor or browser now inherits the installation folder instead of a worktree. This is better for the removal | No finding |
| Current folder: development build | Reading | It moves to its program folder, which its own running program holds already | No finding |
| Builds, suites, browsers, the app | Not performed | QA has them | By assignment |

## Findings

**No findings.** The IDs ANALYSIS-031 to ANALYSIS-040 are not used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-001 | `head=47ef93d` | `CheckEntryAsync` asks about git's folder before the rename, and before the entry of a missing folder is dropped. The message after a failure of git no longer says that nothing changed. The new test holds `index` and expects a worktree that still works. A program that takes a file in the short time after the check can still cause the fault; the message then says so | verified by reading |
| ANALYSIS-002 | `head=47ef93d` | The app leaves the start folder before the window and the server exist. The launcher leaves it too and gives it to each version | verified by reading; the start in a worktree is with qa-002 |
| ANALYSIS-003 | `head=47ef93d` | Both places clear the attribute only on Windows. The present test compares the attribute behind the link | verified by reading; not run on macOS |
| ANALYSIS-005 | `head=47ef93d` | The marks use the client of the open tab and the remotes of the snapshot. The read has four processes instead of six | verified by reading |
| ANALYSIS-007 | `head=47ef93d` | The unused hooks, three steps and the kind and folder of a refusal are gone. The two helpers stay, see below | verified by reading, with the agreed exception |
| ANALYSIS-008 | `head=47ef93d` | A branch without any reflog entry counts. The test of the marks has one with an expired reflog. My trial in analysis-001 showed that git ends with exit 0 then | verified by reading |
| ANALYSIS-009 | `head=47ef93d` | The known limitation is in `docs/architecture.md`. The item for the macOS checklist is still open in task 3.3 | verified for the document |

The reason for keeping the two helpers of ANALYSIS-007 holds. The shared helpers run in git's folder without `--git-dir`. In a normal repository both ways gave the same answer. In a bare repository with `safe.bareRepository=explicit`, git refuses the shared way and accepts `--git-dir`. The removal already uses the shared way for the upstream of a branch, so the difference is not complete. That needs no change for this user.

## Assessment and limitations

- Fix round 1 closes the seven rechecked findings. I see no new fault in the new code.
- This recheck is by reading, with small git trials in the scratch folder, which I deleted.
- Not performed: builds, suites, browsers, the app itself, and any run on macOS.
- Decisions needed: none. The PM adds the macOS item to the checklist in task 3.3.
