# Analysis report: protect-linked-folders / Analysis 2

## Review target

- Reviewer / role: Analysis 2 / code-analyzer
- Client / version / mode / model (resolved ID): Claude Code / 2.1.358 (from `claude --version`) / subagent, auto mode / `claude-opus-5-6`
- Date: 2026-12-26 16:33 UTC
- Change root / assignment: `openspec/changes/protect-linked-folders` / Analysis 2, recheck of ANALYSIS-005
- Task and requirement references: tasks 1.2 and 1.7 in [tasks.md](../tasks.md); the first goals and decision 3 of [design.md](../design.md); the last requirement of [spec.md](../specs/linked-folder-protection/spec.md)
- Scope: the uncommitted diff of `src/ZeusApps.Git.Core/Repositories/LinkGuard.cs` and `docs/architecture.md`, and the two planning texts above
- Baseline commit: `9272daf`
- Implementation identity before: `head=8a130f8 baseline=9272daf files=7 diff=fae34136b8ee untracked=0/e3b0c44298fc`
- Identity after: the same line. No unexpected change
- Prior reports / rechecked findings: [analysis-001.md](analysis-001.md) / ANALYSIS-005
- Out of scope: the wording of the refusal message (task 2.4). QA rechecks it

## Analysis performed

| Area | Method / command | Evidence | Outcome / limitation |
| --- | --- | --- | --- |
| Corrected text | Read the diff, the whole class, the section "Junctions over committed paths" and the planning texts | See "Re-verification" | One clause is not always true, and one sentence of the design is left over |
| Truth of "no content is read" | Read the public source of git for the installed version, tag `v2.51.0.windows.2`: `read-cache.c`, `diff-lib.c`, `builtin/diff-files.c` | `run_diff_files` calls `ie_match_stat` without the option that takes an unclear entry as changed. `ie_match_stat` then calls `ce_modified_check_fs`, which opens the file and hashes it | Source reading only. No probe was run |
| Behavior | Read the diff of `LinkGuard.cs` | For this finding only comments changed. The git calls and the looks are the same | No change of behavior |

## Findings

**No new findings.** ANALYSIS-005 stays open for the two points below. No ID of the range 021 to 025 is used.

## Re-verification

| Finding ID | Corrected target | Independent evidence | Outcome |
| --- | --- | --- | --- |
| ANALYSIS-005 | identity above | Reading of the texts and of git's source | still failing in part: the main correction is right, two small text points are left |

### What is right now

- `LinkGuard.cs:7-10` and `docs/architecture.md:588` say that the app itself goes through no link, that `diff-files` reads the size and the time of the committed files behind a junction, as `git status` does, and that nothing there is changed.
- The comment at `LinkGuard.cs:31-33` says the same at the call.
- No sentence in those two files or in the spec still says that nothing behind a link is looked at. The first goals of the design are right too.

### Point 1: "no content is read" is not always true

- Severity: suggestion
- Locations: `src/ZeusApps.Git.Core/Repositories/LinkGuard.cs:9`; `docs/architecture.md:588`; `specs/linked-folder-protection/spec.md:99` ("nothing SHALL read a file's content there")
- Observation: git reads the content of a file when its size and time match the index, but its time is not older than the index file. Then the time alone cannot prove that the file is unchanged. This is seldom: a file written at the same moment as the index, or a file with a time in the future. The committed files behind a junction can be such files. `git status` also reads content, and more often: when the time of a file differs and its size does not.
- Effect: none on the user's files. Reading changes nothing. But the spec has a SHALL that the check does not always meet.
- Proposed improvement: change the text, not the code. Drop the promise about content for git and keep it for the app:
  - Comment and document: "Git's `diff-files` reads the size and the time of committed files behind a junction, and seldom their content, as `git status` does on every refresh; nothing there is changed."
  - Spec: "The git commands of the check MAY read committed files behind a junction, as `git status` does; nothing SHALL change anything there."
- Behavior-preservation risks: none
- Evidence type: source observation in git's code. Not measured
- Source of the error: the proposal in Analysis 1 named only the size and the time. The acceptance text of this recheck also asks for "no content is read", so the PM must decide on it

### Point 2: decision 3 of the design keeps the old rule

- Severity: suggestion
- Location: `design.md:27`, "It never lists a folder of the disk and never goes through a link."
- Observation: "It" is the check, and `diff-files` is a part of the check. So the sentence contradicts the corrected goal at `design.md:16`.
- Proposed improvement: "The app's own looks never list a folder of the disk and never go through a link."
- Behavior-preservation risks: none
- Evidence type: source observation

## Assessment and limitations

- Both points are text only and block nothing. No code change and no test is needed.
- Decision needed: accept the words of point 1, or keep "no content is read" as a known simplification. The sentence in the spec is the one that matters most, because it is a SHALL.
- Not performed: tests, a build and a probe, as assigned.
