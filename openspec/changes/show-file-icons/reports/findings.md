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
| Build 2 | Developer | Claude Code | none: role default | Tasks 2.0–2.3 | inline handoff, `screenshots/dev-002-*.png` | none | Received |
| QA 2 | QA | Claude Code | none: role default | Milestone 2: tasks 2.0–2.3 and the 3.1 checks; rechecks of QA-001, ANALYSIS-003; target `head=978c038 baseline=978c038 files=29 diff=74fae48c4ef3 untracked=10/50fee41312bb` | `qa-002.md`, `screenshots/qa-002-*.png` | QA-021–040 (021–023 used) | Received |
| Build 3 | Developer | Claude Code | none: role default | ANALYSIS-021 (with QA-021), 022, 023 (with QA-023), QA-022; task 3.2 | inline handoff | none | Assigned |
| Analysis 2 | Code analyzer | Claude Code | none: role default | Milestone 2: tasks 2.0–2.3; rechecks of ANALYSIS-002, 003, 004 and QA-001 in the code; same target; no browser suite while QA 2 runs | `analysis-002.md` | ANALYSIS-021–040 (021–023 used) | Received |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [QA 1](qa-001.md) | 1.2, 204 path-style file-name rules of the icon set (such as `.github/workflows/...` or `.devcontainer/...`) can never match, because the resolver keeps only the base name | suggestion | No; taken into Build 2 because it is cheap and `.github` files are in most repositories | verified | Build 2 (task 2.0) | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.2, parent-folder rules (257) never apply | warning | No | duplicate | QA-001 | Same gap, found in the code |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.2, a stateful core service injected by rows breaks shared decision 12 | warning | Yes: shared state rules | verified | Build 2 (task 2.0) | [Analysis 2](analysis-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 2.3, with `no-store` on every response WebKit may fetch an icon more than once (hypothesis) | warning | Yes if confirmed: the spec says once | verified | Build 2 (task 2.3) | [QA 2](qa-002.md), [Analysis 2](analysis-002.md): confirmed in Edge, fixed by the cache header |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.1, a package update is guarded less than the design says | suggestion | No; taken, cheap | verified | Build 2 (task 2.0) | [Analysis 2](analysis-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | Rare differences from VS Code (language by name pattern, one light tie) | suggestion | No | deferred | Task 3.2, known limitation | Recorded |
| ANALYSIS-021 | [Analysis 2](analysis-002.md) | 2.3, the rules never load when the first list shows only unchanged entries (All files of an empty commit or a comparison with no differences); trigger at `details-panel.ts:145` | warning (raised after QA 2) | Yes: rows show blank boxes | assigned | Build 3 | Confirmed by [QA 2](qa-002.md) in Edge and WebKit for Windows |
| ANALYSIS-022 | [Analysis 2](analysis-002.md) | The spec's naming examples are tested three times; `iconFor` strips trailing slashes no caller passes | suggestion | No; taken, cheap | assigned | Build 3 | Pending |
| ANALYSIS-023 | [Analysis 2](analysis-002.md) | 2.3, the 20,000-file request count probably cannot catch the re-fetch it guards against (no mode switch, bound counts cache hits); the header test would pass if widened to every `.svg` | suggestion | No; taken: the test guards a spec requirement | assigned | Build 3 | Supported by [QA 2](qa-002.md)'s probe in Edge |
| QA-021 | [QA 2](qa-002.md) | All files as the first list on an empty commit: 15 unchanged rows with empty boxes and no icon request | warning | Yes | duplicate | ANALYSIS-021 | Same trigger, seen in Edge and WebKit for Windows |
| QA-022 | [QA 2](qa-002.md) | The cache header is also sent with a 404 for an unknown icon name | suggestion | No; taken, cheap | assigned | Build 3 | Pending |
| QA-023 | [QA 2](qa-002.md) | The request-count test needs a List/Tree/List switch to catch a missing header | suggestion | No | duplicate | ANALYSIS-023 | Probe: 3 repeats with `no-store`, 0 with the header |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | The open-folder table could be derived, 153 kB less | suggestion | No | dismissed | PM | 50 kB gzipped in all, loaded once; clarity wins |

## Finding details and history

### Build 1

Build 1 pinned `material-icon-theme` 5.41.0 and added `ui/scripts/file-icons.mjs` (compact `rules.json` of 383 kB, 50 kB gzipped; the build fails on a language ID the rules lack), the copy of 1,261 icons, `LICENSE` and `NOTICE.txt` to `file-icons/` (1.42 MB in all; the 3.3 MB of the design was size on disk), the pure resolver `iconFor` and `FileIconService`. The initial bundle is byte-identical (769,113 B). Its language table has 6 entries from VS Code's built-in languages. The PM accepted its choices on 2026-12-19: 72 icons keep their `.clone` file names, so the resolver returns file names; the light table is checked at each step, as VS Code applies light associations; a leading dot counts as an extension separator; lookups use own properties (a file named `constructor`); the rules fetch fails once and for all per session; browser tests use the built output, as there is no development server. The PM extended the build to add `ui/scripts/*.mjs` to the server project's `UiInput`, so a change to the script rebuilds the interface. Developer checks on Windows: `npm run build`, interface 690, Release build with 0 warnings, format. No browser suite ran, by assignment.

### QA 1, Analysis 1 and triage

[QA 1](qa-001.md) and [Analysis 1](analysis-001.md) matched the target before and after (`diff=2bdb0254fdf9`). QA, on Windows: the build output, all 13,412 rule values naming an existing icon, 64 names from other stacks against the package's semantics with no difference, odd names, the one-time fetch, the script failure, the rebuild on a script change, no install script, and the package's embedded license and notice. Release build, format and interface 690 passed. Analysis compared the resolver with VS Code 1.151.0's matching in 28,828 cases and measured 250 to 900 ns per call. Triage by the PM on 2026-12-19: the resolver takes the path and tries parent-folder rules (QA-001, ANALYSIS-001, with a new spec scenario); the rules move into a `withFileIcons` store feature and rows get the icon name as an input (ANALYSIS-002, option a, keeping shared decision 12 rather than an exception); task 2.3 counts requests in both engines, and the server may send a cache lifetime for `file-icons/` only (ANALYSIS-003); the script checks and a test on the real rules (ANALYSIS-004); ANALYSIS-005 goes to the notes; ANALYSIS-006 is dismissed. The design's mention of a development server is removed. Tasks 1.1 and 1.2 are complete; the fixes are task 2.0.

### Build 2, phase A

Build 2 phase A implemented tasks 2.0 to 2.3 with unit tests and wrote the browser tests without running them, by assignment. The changes: the resolver takes the path and tries `parent/name` first; a fetch-only service; a `withFileIcons` feature joined with `withColorThemes`, because the store was at its 15-feature limit, as search is joined with the overlay; a presentational `app-file-icon` component; placement in the file list, with the details panel passing the store's function, and in the diff header; the script checks with 13 Node tests; the boundary check forbids the fetch service outside `core/` and `state/`. Loading starts from an effect once a file row or a diff exists. The initial bundle grew by 3.06 kB (769.11 to 772.17 kB). Developer checks on Windows: `npm test` (13 script tests and 696 interface tests), `npm run build`, Release build with 0 warnings, format, and the rules test against the built output (8). Identity `head=978c038 baseline=978c038 files=26 diff=e7455f2fd1b4 untracked=10/71c994fd037c`. The cache header waits for the request counts of phase B.

### Build 2, phase B

Phase B ran the browser tests after step 6's reviews freed the machine. ANALYSIS-003 was confirmed in Edge: with `no-store` on everything, switching List, Tree and back fetched icons again. The server now sends `Cache-Control: private, max-age=86400` for `/file-icons/*.svg` only, with a .NET test that every other response, `rules.json` included, stays `no-store`. The 24-hour lifetime means an app update cannot leave old icons for longer than a day. Request counts, scrolling 20,000 files of 30 types in All files: Edge made 34 page requests for 33 icons, and the server answered each icon and `rules.json` once; WebKit for Windows made 33 requests, none repeated. There were no icon requests at startup or before a row is drawn. WebKit without the header was not measured. `ui/playwright.config.ts` gained `SWITCHYARD_BROWSER=webkit` to run the suite in WebKit on any system. The browser tests were corrected after their first run: `ReadMe.md` has the readme icon, and the dark icons are pinned with a color scheme. The multiple-selection check was replaced by a single choice, because a commit's files cannot be marked together; QA 2 checks multiple selection in the working tree. Developer checks on Windows: Release build with 0 warnings, format, .NET 446, `npm test` (13 script tests, 696 interface tests), the new specs 18 passed in Edge and in WebKit for Windows after the last edit, full Edge suite 369 passed, 66 skipped, 0 failed (before the last test-only edit), WebKit for Windows on the icon specs, `all-files`, `code-diff-view`, `changed-files` and `stage-and-commit-files` 107 passed, 1 skipped, 1 failed (a scroll helper of the new test, fixed and rerun). Sizes: the initial bundle is 772.17 kB (+3.06 kB), `dist/ui/browser` 5.66 MB, `file-icons/` 1.42 MB of which `rules.json` 383 kB. Sixteen pictures `dev-002-*`. The PM looked at `dev-002-tree-dark-plus` and `dev-002-list-light`: distinct icons for C#, Java, Python, Go, Rust, PHP, Ruby, Docker and Angular files, special folder icons for `.github/workflows`, `.devcontainer`, `docs` and `src`, and the badge kept. Handed off at `head=978c038 baseline=978c038 files=29 diff=74fae48c4ef3 untracked=10/50fee41312bb`, confirmed by the PM.

### Analysis 2

[Analysis 2](analysis-002.md) matched the target before and after (`diff=74fae48c4ef3`). Verified in the code: QA-001 and ANALYSIS-001 (parent-folder rules first, light first; a probe on the built rules gives `container.clone`, `folder-gh-workflows`, `github-sponsors`; no rule order can differ from VS Code in 5.41.0), ANALYSIS-002 (fetch-only service, rules in store state, the join with `withColorThemes` follows the real dependency on the color mode), ANALYSIS-003's header (only `/file-icons/*.svg`; the server's port changes at each launch, so nothing cached outlives a run), ANALYSIS-004 (six broken rules files all fail the build). Icon names cost about 0.6 to 0.8 µs per drawn row per change detection; not worth changing. `SWITCHYARD_BROWSER` is safe for default runs and CI; it goes into `docs/development.md` with task 3.2. Multiple selection stays covered by `stage-and-commit-files.spec.ts`, whose lists now draw icons. No macOS defect found by reading. Checks on Windows: `npm test` (boundary check, 13 script tests, 696 interface tests), `LocalServerAccessTests` 26 of 26, Node probes. No browser suite, by assignment. New: ANALYSIS-021, 022, 023, all suggestions.

### QA 2 and triage

[QA 2](qa-002.md) matched the target before and after (`diff=74fae48c4ef3`). On Windows: Release build with 0 warnings, .NET 446, `npm test` (13 and 696), format, full Edge suite 369 passed, 66 skipped, 0 failed, WebKit for Windows on the icon specs, `all-files`, `changed-files`, `code-diff-view`, `stage-and-commit-files` and `overlays` 123 passed, 13 skipped, 0 failed. QA-001 verified, including all 2,158 file-name rules behind a folder. ANALYSIS-003 verified: QA read the headers itself, and a session with 6 layout switches, 2 commits and a mode switch fetched `rules.json` once and each of 32 icons once, in both engines. Every spec scenario is mapped to evidence. In the working tree, Ctrl, Shift and keyboard selection, the context menu, a 26 px row height and the accessible names are the same with icons and without the rules. 58 names of other stacks (Java, Kotlin, Gradle, Python, Go, Rust, Swift, Ruby, PHP, C/C++, Terraform, Helm, shell, Jenkinsfile, special names and path rules) match the package in both modes. Rules that fail to load: one request, empty 16 px boxes, names in place; icons answered 404 leave no broken image. Sizes confirmed: initial bundle 772,167 B, `file-icons/` 1,421,666 B; the license and notice are served. Twenty pictures `qa-002-*`. New: QA-021 (ANALYSIS-021 confirmed), QA-022, QA-023 (ANALYSIS-023 supported by a probe). Not checked: macOS, a screen reader.

Triage by the PM on 2026-12-19: ANALYSIS-021 is raised to a warning and gated, because unchanged rows show blank boxes; QA-021 is its duplicate. ANALYSIS-023 with QA-023 is taken, because the test guards a spec requirement; it also covers the header test passing if widened to every `.svg`. ANALYSIS-022 and QA-022 are taken because they are cheap. Tasks 2.0 to 2.2 are complete; 2.3 waits for ANALYSIS-021. Before Build 3 the PM commits milestone 2 and moves the branch onto step 6's final commit `3128cd9`. Build 3 also does task 3.2.

## Completion assessment

Not started.
