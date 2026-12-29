Ledger format: 1

# Ledger: collapse-side-panels

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-29 22:10
- Stage: closed: merged into `main` and archived on 2026-12-29
- Target: the dirty tree on `d690996` against `6b5bc8d`: `files=32 diff=8702c738791b untracked=6/c5004109cab4`
- Waiting for the user: nothing
- Next: nothing in this change; step 10c moves onto `main`

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-29, after the release of 0.1.4
- Since (UTC): 2026-12-29 09:33
- Previous owner: Claude Code, PM session of 2026-12-26, continued in the night of 2026-12-27

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked for a way to collapse or minimize the panels on the left and on the right, to make room for the content under review | Roadmap step 10b |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | This plan; it waits for the user at gate A and is not approved by the PM |
| 2026-12-29 | The user asked to remove the leftover planning worktree first and then to revise the plans of steps 10b and 10c | The branch moved onto `main` with step 10a; the plan revised; gate A still open |
| 2026-12-29 | Gate A: the user approved the plan with every recommended choice (design decisions 1, 3, 4 and 6), and the build of steps 10b and 10c at the same time | The build starts; the build runs in the main checkout on `change/collapse-side-panels` |
| 2026-12-29 | The user decided: "Go to the uncommitted changes" and "Go back" from a diff open a collapsed details panel; the fix round also makes the two states of the panel buttons easier to tell apart | ANALYSIS-001 with QA-001 and QA-004 are assigned to the developer |
| 2026-12-29 | Gate B: the user saw the trial steps, said that it looks good, and so approved the push of the branch and its merge into `main` after the CI check | Stage 6: push, CI, merge, archive |
| 2026-12-29 | The user approved the merge into `main` and its push with no macOS run, then the archive and the removal of the branch and the trial folder; macOS is not a priority | The merge goes on; the roadmap's row says that the macOS check is open |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | developer | Claude Code / sonnet (role default) | none | Group 1: 1.1-1.3, 2.1-2.5, 3.1-3.4 | `3b080c9` | 2026-12-29 09:39 | 2026-12-29 09:41 | blocked: the saved flags need the backend, which the plan left out; no file changed | none | none |
| 2 | developer | Claude Code / sonnet (role default) | none | Group 1: 1.1-1.3, 2.1-2.5, 3.1-3.4, with the backend's preferences | `6b5bc8d` | 2026-12-29 09:41 | 2026-12-29 10:25 | done: all tasks of group 1; its checks passed on Windows | 32 changed and 6 new files; 8 pictures in `screenshots/` | none |
| 3 | qa | Claude Code / claude-sonnet-5-6 (role default) | none | Final review of the change; full .NET suite, full browser suite in Edge, changed views in WebKit | `6b5bc8d`, `diff=db3cf2b4a06b` | 2026-12-29 10:25 | 2026-12-29 11:01 | done: 1 warning, 3 suggestions; every check passed on Windows; identity unchanged | `reports/qa-001.md`, `screenshots/qa-001-*` | QA-001 to QA-020 |
| 4 | code-analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Final review of the change | `6b5bc8d`, `diff=db3cf2b4a06b` | 2026-12-29 10:25 | 2026-12-29 10:29 | done: 1 warning, 5 suggestions; identity unchanged | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |
| 5 | developer | Claude Code / sonnet (role default) | none | Fix round 1: ANALYSIS-001 with QA-001, QA-004, the comment of ANALYSIS-004 | `6b5bc8d`, `diff=db3cf2b4a06b` | 2026-12-29 17:28 | 2026-12-29 18:09 | done: the three fixes; its checks passed on Windows | 7 files changed again; 9 pictures taken again | none |
| 6 | qa | Claude Code / claude-sonnet-5-6 (role default) | none | Recheck of QA-001 and QA-004; full .NET suite, full browser suite in Edge, changed views in WebKit | `6b5bc8d`, `diff=8702c738791b` | 2026-12-29 18:09 | 2026-12-29 19:06 | done: QA-001 and QA-004 verified, 1 new suggestion; every check passed on Windows; identity unchanged | `reports/qa-002.md`, `screenshots/qa-002-button-states.png` | QA-021 to QA-030 |
| 7 | code-analyzer | Claude Code / claude-opus-5-6, effort high (role default) | none | Recheck of ANALYSIS-001 and the comment of ANALYSIS-004 | `6b5bc8d`, `diff=8702c738791b` | 2026-12-29 18:09 | 2026-12-29 18:22 | done: ANALYSIS-001 verified, the comment true, 1 new suggestion; identity unchanged | `reports/analysis-002.md` | ANALYSIS-021 to ANALYSIS-030 |

## Findings

Open 0 · deferred 9 · verified 2 · dismissed 0 · duplicate 1

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | analysis-001 | 2.4; "A collapsed panel opens when it is needed" | warning | yes: the code and the specs disagree | verified | PM | analysis-002, qa-002 |
| QA-004 | qa-001 | 2.1; "Collapse the side panels" | suggestion | no | verified | PM | qa-002 |
| ANALYSIS-002 | analysis-001 | 1.2 | suggestion | no | deferred | PM | |
| ANALYSIS-003 | analysis-001 | 2.1 | suggestion | no | deferred | PM | |
| ANALYSIS-004 | analysis-001 | 2.1 | suggestion | no | deferred | PM | |
| ANALYSIS-005 | analysis-001 | 2.3 | suggestion | no | deferred | PM | |
| ANALYSIS-006 | analysis-001 | tests | suggestion | no | deferred | PM | |
| QA-001 | qa-001 | 2.4; "A collapsed panel opens when it is needed" | warning | yes | duplicate of ANALYSIS-001, verified | PM | qa-002 |
| QA-002 | qa-001 | 1.2, 2.3; design decision 9 | suggestion | no | deferred | PM | |
| QA-003 | qa-001 | 2.2; design decision 3 | suggestion | no | deferred | PM | |
| QA-021 | qa-002 | main spec `keyboard-operation`, "Go in and go back" | suggestion | no: older than this change | deferred | PM | |
| ANALYSIS-021 | analysis-002 | 2.1 | suggestion | no | deferred | PM | |

## History

### 2026-12-27 01:22 · Plan written

- The PM read the workspace's grid, the saved widths, the global key handling and the main specs `app-shell` and `mascot`. The requirement "Mascot home" says that the mascot is at home whenever a repository is open; the plan limits it to an open sidebar by a new requirement.
- The plan adds five requirements to `app-shell` and one to `mascot`. `openspec validate --strict` passes.
- A visible check does not apply by the profile's rule, as long as the window host is not touched.
- Four choices are the user's: gone with a thin edge or a rail of icons; the shortcuts; one state for all tabs or one for each; where the raccoon is while the sidebar is collapsed.

### 2026-12-29 09:33 · Plan revised after step 10a

- The PM took the change over from the planning session of 2026-12-27, whose temporary worktree was clean and is removed. The branch was moved onto `main` at `47f322d` (version 0.1.4); the one conflict was the roadmap's table, where `main` had the finished row of step 10a.
- Step 10a changed what the plan stood on: every key is an entry of one key map and runs a command, one handler reads the keys, buttons show key hints, the user's key file changes keys, and the panels have keys of their own. The plan named the old key handling in the tab bar.
- Revised: the three collapse actions are commands with default keys in the key map (decision 3, still the user's choice); the buttons show their keys; the panel keys of a collapsed panel open it, the next and previous panel keys skip it, and a focus that the app itself would put into a collapsed panel goes to the main view (decision 8); the impact paths; a task for the README's key list; the brief's base commit. `app-shell` gets three scenarios more: the user's own key, the key of a collapsed panel, and the next panel.
- `openspec validate --strict` passes. The four choices for the user are unchanged.

### 2026-12-29 09:39 · Gate A passed, build assigned

- The user approved the plan with the recommended choices. The build runs in the main checkout on `change/collapse-side-panels`.
- Step 10c is built at the same time in its own worktree. Both changes add entries to `actions.ts`, `keymap.ts` and "The keyboard" of `docs/architecture.md`: the change that merges second is moved onto the result, and its affected checks run again.
- One developer run for the whole change, as the brief's one group says. Reviews come at the end, by the profile's setting.

### 2026-12-29 09:41 · The plan left out the backend's preferences

- Run 1 stopped before any edit: the backend holds the saved preferences as fixed fields, so two new values from the interface alone would be lost at a restart. The PM checked it in `LocalServer.cs` and `Preferences.cs`.
- The plan now names the three backend paths for the two flags, in the proposal, design decision 4, task 1.1 and the brief. No behavior changes, so the user's approval stands. The developer also runs the preferences tests of the .NET suite.
- Run 2 continues the same developer with the wider paths.

### 2026-12-29 10:25 · Build handed off, final review assigned

- The developer's identity line matches the PM's own run of the command.
- The developer updated one older test: End in the tab bar now lands on the new button of the details panel.
- The developer's reading of decision 8: only commands that put the focus into a collapsed panel open it; "Go to the uncommitted changes" and "Go back" from a diff leave it collapsed and put the focus in the main view. The reviewers judge it against the spec.
- Noted by the developer, for the reviewers and the trial: Ctrl+Alt+B is AltGr+B on some keyboard layouts; the two states of the buttons' picture differ only faintly; the window hosts were checked by reading only.
- No visible check applies: the window host, the startup and the packaging are not touched.
- QA runs the full suites; the code analyzer runs targeted tests only.

### 2026-12-29 10:29 · Analysis 1 triaged

- ANALYSIS-001: "Go to the uncommitted changes" and "Go back" from a diff leave a collapsed details panel collapsed. The main spec says that both put the focus into the changed files, and the new requirement says that such a command opens the panel. Way A opens the panel and removes code; way B keeps the behavior and writes two exceptions into the spec. The two feel different in use, so the user decides; the PM recommends A, which is what the approved text says.
- ANALYSIS-002 to 006 are suggestions and are deferred by the severity gate: an unneeded branch in the workspace's sizes (computed outside the repository, no measured gain in the app), titles of the buttons and commands written twice, a wrong comment on the order of the commands, safeguards in the handle for rare paths, one repeated unit test. ANALYSIS-004, the wrong comment, goes into the fix round of ANALYSIS-001 if there is one, because it costs one line.
- The analyzer found the keys, the state, the opening by need, the backend flags and the two changes of the browser tests good.

### 2026-12-29 11:01 · QA 1 triaged

- QA's checks on Windows, all through the quiet runs: the build; the .NET suite, 1,260 passed; the interface unit tests, 1,308 passed; the full browser suite in Edge with two workers, 714 passed and 127 skipped; the listed specs in WebKit for Windows, 178 passed and 18 skipped; the format check. The hygiene check of the changed files and of the report has no hit; the PM searched both reports again and read the new text.
- QA-001 is the same matter as ANALYSIS-001 and is its duplicate; the user's answer covers both.
- QA-002, deferred: a drag that collapses a panel in a window too narrow for both saved widths saves the shown width, not the saved one. It needs wide saved panels in a narrower window; a known limit for the completion note.
- QA-003, deferred: on a keyboard layout where AltGr with B types a character, that stroke collapses the details panel. Seen with a made event only. The user's key file can change the key; a known limit.
- QA-004: the two states of each button differ only by the filled strip of the small picture. The PM looked at QA's enlarged picture and agrees that it is faint. A suggestion, so it needs the user's word to go into the fix round; asked with ANALYSIS-001.
- QA found the changed older test right. Not verified: macOS, the real window, a real AltGr layout.

### 2026-12-29 17:28 · The user decided, fix round 1 assigned

- The user chose that "Go to the uncommitted changes" and "Go back" from a diff open a collapsed details panel, as the specs say. ANALYSIS-001, with its duplicate QA-001, goes to the developer; the specs do not change.
- The user asked for QA-004 too: the two states of each panel button become easier to tell apart. The severity gate would defer a suggestion; the user's word takes it into this round.
- The developer also writes the one comment of ANALYSIS-004, because it touches the same lines. The other suggestions stay deferred.

### 2026-12-29 18:09 · Fix round 1 handed off, rechecks assigned

- ANALYSIS-001 with QA-001: "Go back" from a diff, by Escape, Left or the command panel, and "Go to the uncommitted changes" now open a collapsed details panel. The developer checked the other commands that put the focus into a panel and found no further gap.
- The app's own move after a commit opens nothing: with the details panel collapsed the focus goes to the history, also when changes are left, as the first way of `analysis-001` proposes. The reviewers check it against the requirement that the app itself puts the focus in the main view.
- QA-004: a shown panel has a pressed button, with the accent's tint and ring and the panel's part of the picture filled; a collapsed panel has a plain button with an empty picture. The PM looked at `screenshots/panel-button-states.png`: the two states are clear to tell apart in both themes.
- The comment of ANALYSIS-004 is corrected; the order of the entries stays.
- The developer's checks on Windows: build (with the known warning on the bundle's size), 1,310 unit tests, format, `side-panels.spec.ts` 14 each in Edge and WebKit, three keyboard specs in Edge 33 passed. The two new unit tests fail on the old code; the new browser test was not run against the old code.
- The PM confirmed the identity line with the script.

### 2026-12-29 19:06 · Rechecks triaged, the change accepted

- ANALYSIS-001 verified by the analyzer: `SidePanels.open` is the one place that opens a panel, and each move into a panel calls it. The analyzer put the old behavior back in a copy outside the repository; the two new unit tests and the changed test for the move after a commit fail there.
- QA-001 and QA-004 verified by QA's own trial on Windows. The move after a commit matches the specs: with the details panel collapsed the history has the focus and the panel stays closed.
- Last full checks on this target, Windows, by QA: build, the full .NET suite 1,260 passed, 1,310 unit tests of the interface, format, the full browser suite in Edge 715 passed and 127 skipped, the WebKit specs of the first review 179 passed and 18 skipped, hygiene with no hit.
- QA-021, new, a suggestion, older than this change: with the details panel open, "Go back" from the command panel leaves the focus in the diff, because the closing panel gives the focus back; Escape works. ANALYSIS-021, new, a suggestion: the pressed look of the panel buttons repeats the mixin `switch-group`. Both are deferred by the severity gate.
- Acceptance by the PM: every task has evidence in the handoffs and reports; the PM looked at the pictures of the four states in both themes and at the button states. PM tasks 3.5 and 3.6 are done: the roadmap's row, and the three keys in the README, which are the keys of the key map (`Mod+B`, `Mod+Alt+B`, `Mod+Shift+B`).
- Not verified: macOS, the real window, a real forced-colors theme, a real keyboard layout with AltGr.
- The PM read both reports for private details; no hit.

### 2026-12-29 21:05 · The CI run: Windows passed, no macOS runner in two attempts

- Validate run 52602502813 on `7468824`. The Windows job passed every step, with the browser suite, the smoke tests and the release package.
- The macOS job was cancelled after 15 minutes with no step run: the host had no Mac runner for it. The PM restarted it once; the second attempt ended the same way at 21:04. This is not a failure of the change, and the PM starts no third attempt.
- The run counts as red, and the user's approval at gate B was for a merge after the CI check. The PM asks the user whether to merge with the note "no macOS run on this commit". No merge until the answer.

### 2026-12-29 21:30 · Merged and archived

- The user approved the merge with no macOS run. The branch is merged into `main` as `a887ff6`.
- The six new requirements are added to the main specs `app-shell` (five) and `mascot` (one); `openspec validate --specs` passes. The change is archived as `2026-12-29-collapse-side-panels`.
- The roadmap's row and the completion note of step 10b are written, with the follow-ups. The macOS checklist has a section for the step.
- No release is made in this close; a release needs its own approval.

### 2026-12-29 22:10 · Validate on `main` passed on both systems

- Validate run 52614370690 on `61d7a12`, the closing commit in `main`: the Windows job and the macOS job passed in the first attempt, with the full browser suite on both. This is the first macOS run of the step. A real Mac is still not tried; the checklist keeps the items.
- The branch, local and remote, and the trial folder are removed.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| QA-002 | A drag that collapses a panel in a narrow window saves the shown width in place of the kept one | the completion note of step 10b in `docs/roadmaps/v1.md` |
| QA-003 | On a layout where AltGr with B types a character, the key also collapses the details panel | the completion note of step 10b in `docs/roadmaps/v1.md` |
| QA-021 | "Go back" from the command panel leaves the focus in the diff when the details panel is open | the completion note of step 10b in `docs/roadmaps/v1.md` |
| ANALYSIS-002 to ANALYSIS-006, ANALYSIS-021 | Suggestions on the code's structure and tests | the completion note of step 10b in `docs/roadmaps/v1.md`, which links this ledger; no step of its own |

## Completion

- Current reports: `qa-002.md`, `analysis-002.md`
- Acceptance: accepted by the PM on 2026-12-29; gate B passed on 2026-12-29
- Findings: 2 verified, 1 duplicate, 9 deferred suggestions, none open
- Gaps not verified: macOS, the real window, a real forced-colors theme, a real keyboard layout with AltGr
- Commit: `bc99613` on `change/collapse-side-panels`, pushed with the record commits up to `7468824`. CI run 52602502813 on `7468824`: the Windows job passed; the macOS job got no hosted runner in two attempts and ran no step. Merge: `a887ff6` on `main`. CI run 52614370690 on the closing commit `61d7a12` in `main`: passed on Windows and on macOS
- Trial package: built from `bc99613` as a development build into a temporary folder; it is removed when the step closes
- OpenSpec tasks: all 14 done
