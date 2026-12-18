# Findings: show-file-icons

Orchestrator-owned ledger. Preserve entries and dated history across rechecks, resumption and archive.

## Current orchestrator

- Client / version: Claude Code 2.1.352
- Session identity: 34600cc8-e160-42ff-b16f-c6627b7385c9
- Since (UTC): 2026-12-19 00:00
- Previous owner: none

## Gates

- Gate A: on 2026-12-18 the user asked for step 6a to be built overnight with the whole icon set, the PM approving the plan. The PM approved this plan on 2026-12-19 after `openspec validate --strict` passed.
- Gate B, merge into the local `main`: waits for the user, after step 6.
- Nothing is pushed. The branch `change/show-file-icons` is built in the worktree `D:/Code/ZeusApps.Git.6a` and starts at step 6's commit `2da6869`; it moves onto step 6's final commit before the trial.
- Two milestones: task group 1 (icon set and rules), then task group 2 (interface), each reviewed by QA and the code analyzer.

## Choices for the user's review

The PM made these choices in place of the user. Each can change after the trial.

1. The icon sits between the status badge and the name; the badge stays.
2. Folder rows get Material's folder icons, with open and closed forms and special icons for names such as `src`, `docs` and `test`.
3. In light mode, icons with a light variant use it.
4. The icon set's default settings: the Angular pack is on, and no other pack or folder color is changed.
5. A name's icon: exact file name, then the longest extension, then the language the extension stands for, otherwise the generic icon. Case does not matter.
6. No setting to turn icons off, and no choice of icon set.
7. Icons only in the file list and the diff header: not in the graph, the sidebar, the command panel or the tab titles.
8. Unchanged files in All files dim their icon with the row.

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Finding details and history

## Completion assessment

Not started.
