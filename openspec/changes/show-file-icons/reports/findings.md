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
| Build 1 | Developer | Claude Code | none: role default | Tasks 1.1, 1.2; then the `UiInput` list in the server project | inline handoff | none | Received |
| QA 1 | QA | Claude Code | none: role default | Milestone 1: tasks 1.1, 1.2; target `head=f7b79b5 baseline=f7b79b5 files=9 diff=2bdb0254fdf9 untracked=5/aba8b3fa41ee` | `qa-001.md` | QA-001–020 | Received |
| Analysis 1 | Code analyzer | Claude Code | none: role default | Milestone 1: tasks 1.1, 1.2; same target | `analysis-001.md` | ANALYSIS-001–020 (001–006 used) | Received |
| Build 2 | Developer | Claude Code | none: role default | Tasks 2.0–2.3 | inline handoff, `screenshots/dev-002-*.png` | none | Assigned |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [QA 1](qa-001.md) | 1.2, 204 path-style file-name rules of the icon set (such as `.github/workflows/...` or `.devcontainer/...`) can never match, because the resolver keeps only the base name | suggestion | No; taken into Build 2 because it is cheap and `.github` files are in most repositories | assigned | Build 2 (task 2.0) | Pending |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.2, parent-folder rules (257) never apply | warning | No | duplicate | QA-001 | Same gap, found in the code |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.2, a stateful core service injected by rows breaks shared decision 12 | warning | Yes: shared state rules | assigned | Build 2 (task 2.0) | Pending |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 2.3, with `no-store` on every response WebKit may fetch an icon more than once (hypothesis) | warning | Yes if confirmed: the spec says once | assigned | Build 2 (task 2.3) | Pending |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.1, a package update is guarded less than the design says | suggestion | No; taken, cheap | assigned | Build 2 (task 2.0) | Pending |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | Rare differences from VS Code (language by name pattern, one light tie) | suggestion | No | deferred | Task 3.2, known limitation | Recorded |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | The open-folder table could be derived, 153 kB less | suggestion | No | dismissed | PM | 50 kB gzipped in all, loaded once; clarity wins |

## Finding details and history

### Build 1

Build 1 pinned `material-icon-theme` 5.41.0 and added `ui/scripts/file-icons.mjs` (compact `rules.json` of 383 kB, 50 kB gzipped; the build fails on a language ID the rules lack), the copy of 1,261 icons, `LICENSE` and `NOTICE.txt` to `file-icons/` (1.42 MB in all; the 3.3 MB of the design was size on disk), the pure resolver `iconFor` and `FileIconService`. The initial bundle is byte-identical (769,113 B). Its language table has 6 entries from VS Code's built-in languages. The PM accepted its choices on 2026-12-19: 72 icons keep their `.clone` file names, so the resolver returns file names; the light table is checked at each step, as VS Code applies light associations; a leading dot counts as an extension separator; lookups use own properties (a file named `constructor`); the rules fetch fails once and for all per session; browser tests use the built output, as there is no development server. The PM extended the build to add `ui/scripts/*.mjs` to the server project's `UiInput`, so a change to the script rebuilds the interface. Developer checks on Windows: `npm run build`, interface 690, Release build with 0 warnings, format. No browser suite ran, by assignment.

### QA 1, Analysis 1 and triage

[QA 1](qa-001.md) and [Analysis 1](analysis-001.md) matched the target before and after (`diff=2bdb0254fdf9`). QA, on Windows: the build output, all 13,412 rule values naming an existing icon, 64 names from other stacks against the package's semantics with no difference, odd names, the one-time fetch, the script failure, the rebuild on a script change, no install script, and the package's embedded license and notice. Release build, format and interface 690 passed. Analysis compared the resolver with VS Code 1.151.0's matching in 28,828 cases and measured 250 to 900 ns per call. Triage by the PM on 2026-12-19: the resolver takes the path and tries parent-folder rules (QA-001, ANALYSIS-001, with a new spec scenario); the rules move into a `withFileIcons` store feature and rows get the icon name as an input (ANALYSIS-002, option a, keeping shared decision 12 rather than an exception); task 2.3 counts requests in both engines, and the server may send a cache lifetime for `file-icons/` only (ANALYSIS-003); the script checks and a test on the real rules (ANALYSIS-004); ANALYSIS-005 goes to the notes; ANALYSIS-006 is dismissed. The design's mention of a development server is removed. Tasks 1.1 and 1.2 are complete; the fixes are task 2.0.

## Completion assessment

Not started.
