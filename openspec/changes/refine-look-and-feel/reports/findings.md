# Findings: refine-look-and-feel

Orchestrator-owned ledger. Preserve entries and dated history across rechecks, resumption and archive.

## Current orchestrator

- Client / version: Codex CLI 0.178.0
- Session identity: 01a28312-b5bf-75a3-9df4-413baeb0e755
- Since (UTC): 2026-12-17 08:20
- Previous owner: Codex CLI 0.178.0, 01a280a2-2623-7c31-900c-809d4a00cef9 (finished)

The user authorized resuming phase 3 through local commit. [handoff.md](handoff.md) has the current state.

## Gates

- Gate A: the user approved the plan on 2026-12-16 and asked for an implementation in phases. A phase is one task group.
- The user first asked to stop after the phase 3 commit, then requested an immediate wrap-up and preview at 9% usage remaining. Stop before phase 3 review.
- On 2026-12-17 the user reported a positive command panel trial and asked to proceed. Resume QA 6 and Analysis 4 on the unchanged Build 5 target. Stop after the phase 3 commit.
- Gate B, merge into the local `main`: not requested yet. Nothing is pushed (roadmap, GitHub builds and local commits).

## Assignments and reservations

Implementation identities use the paths `docs scripts src tests ui` against the baseline named in the row.

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | 1.1–1.4 | Developer handoff, `screenshots/dev-001-*.png` | None | Handed off |
| QA 1 | QA | Claude Code | none: role default | Milestone, 1.1–1.4 | `qa-001.md`, `screenshots/qa-001-*.png` | QA-001–020 | Received |
| Analysis 1 | Code analyzer | Claude Code | none: role default | Milestone, 1.1–1.4 | `analysis-001.md` | ANALYSIS-001–020 | Received |
| Build 2 | Developer | Claude Code, continued Build 1 session | none: role default | Fix round 1: ANALYSIS-001, 002, 007, 008, 010, QA-002, QA-004 | Developer handoff, `screenshots/dev-002-*.png` | None | Handed off |
| QA 2 | QA | Claude Code, continued QA 1 session | none: role default | Recheck of the Build 2 findings, full suites, hygiene | `qa-002.md`, `screenshots/qa-002-*.png` | QA-021–030 | Received |
| Build 3 | Developer | Claude Code, new session | none: role default | Phase 2: 2.1–2.5 with ANALYSIS-003, 004, 011 | Developer handoff, `screenshots/dev-003-*.png` | None | Handed off |
| QA 3 | QA | Claude Code, new session | none: role default | Milestone review of phase 2 | `qa-003.md`, `screenshots/qa-003-*.png` | QA-031–050 | Received |
| Analysis 2 | Code analyzer | Claude Code, new session | none: role default | Milestone review of phase 2 | `analysis-002.md` | ANALYSIS-021–040 | Received |
| Build 4 | Developer | Claude Code, continued Build 3 session | none: role default | Fix round 1 of phase 2: ANALYSIS-021 to 025 and 027, QA-032 | Developer handoff, `screenshots/dev-004-*.png` | None | Stopped part-way |
| Build 4 resumed | Developer | Codex, gpt-6-luna | role default | Finish the interrupted fixes for 2.1–2.5 against 27b5165 | Developer handoff, screenshots/dev-005-*.png | None | Partial, no checks or screenshots |
| Build 4 continued | Developer | Codex, gpt-6.3-astra | Generic agent with developer instructions. The default returned unfinished three times and the startup fix crosses the server and interface | Complete the same round including QA-034 against 27b5165 | Developer handoff, `screenshots/dev-006-*.png` | None | Handed off |
| QA 4 | QA | Codex, gpt-6-luna | none: role default | Recheck of the Build 4 findings, full suites, hygiene | `qa-004.md`, `screenshots/qa-004-*.png` | QA-051–060 | Received |
| Analysis 3 | Code analyzer | Codex, gpt-6.1-sol high | none: role default | Recheck of ANALYSIS-021 to 025 and 027, plus QA-034 | `analysis-003.md` | ANALYSIS-041–050 | Received |
| QA 5 | QA | Codex, gpt-6-luna | role default | Light review of the phase 2 evidence and visual hygiene, same Build 4 identity | `qa-005.md` | QA-061–065 | Received |
| Build 5 | Developer | Codex, gpt-6.3-astra | Continue the successful Build 4 developer after repeated early returns on the role default | Phase 3 tasks 3.1–3.5 and ANALYSIS-026 | Developer handoff, `screenshots/dev-007-*.png` | None | Handed off |
| QA 6 | QA | Codex, gpt-6.3-astra | Generic agent with QA instructions after repeated partial returns during QA 4 | Phase 3 milestone, tasks 3.1–3.5 | `qa-006.md`, `screenshots/qa-006-*.png` | QA-066–085 | Received |
| Analysis 4 | Code analyzer | Codex, gpt-6.1-sol high | role default | Phase 3 milestone, tasks 3.1–3.5 and ANALYSIS-026 | `analysis-004.md` | ANALYSIS-051–070 | Received |
| Build 6 | Developer | Codex, gpt-6.3-astra | Continue with the model used for Build 5 after repeated early returns on the role default | Phase 3 fix round 1 on Build 5, QA-066–070 and ANALYSIS-051 | Developer handoff | None | Handed off |
| QA 7 | QA | Codex, gpt-6.3-astra | Continue QA 6 with its existing probes | Build 6, QA-066–070, ANALYSIS-051 and regression | `qa-007.md`, `screenshots/qa-007-*.png` | QA-086–095 | Received |
| Analysis 5 | Code analyzer | Codex, gpt-6.1-sol high | role default | Build 6, ANALYSIS-051 and regression | `analysis-005.md` | ANALYSIS-071–080 | Received |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.4, Selecting a commit | warning | Yes: files lose their half with the specified co-authors | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.1, Consistent controls | warning | Yes: most themes of phase 2 would hide the pressed state | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 2.2, Readable in every theme | warning | Yes, in phase 2: that requirement arrives there | verified | Phase 2, task 2.2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 2.2, 2.3, Color themes | suggestion | Yes, in phase 2: a theme cannot correct the lanes otherwise | verified | Phase 2, tasks 2.2 and 2.3 | [Analysis 2](analysis-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.2 | suggestion | No | deferred | Follow-up | Pending |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | No | deferred | Follow-up | Pending |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 1.1, Consistent controls | suggestion | Yes: agreed acceptance asks for the same look | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 1.3 | suggestion | Yes: repository content is untrusted and can freeze the window | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-009 | [Analysis 1](analysis-001.md) | 1.4 | suggestion | No | deferred | Follow-up | Pending |
| ANALYSIS-010 | [Analysis 1](analysis-001.md) | 1.4 | suggestion | Yes for the comparison, which is missing evidence; no for the pictures | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-011 | [Analysis 1](analysis-001.md) | 2.2, 3.1 | suggestion | Yes, in phase 2: the mapping needs a defined meaning | verified | Phase 2, task 2.2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-021 | [Analysis 2](analysis-002.md) | 2.4, Color themes | warning | Yes: ordinary use leaves code in the wrong colors | verified | Build 4 | [Analysis 3](analysis-003.md) |
| ANALYSIS-022 | [Analysis 2](analysis-002.md) | 2.3, 2.4, Choosing a color theme | warning | Yes: phase 3 would show it at once | verified | Build 4 | [Analysis 3](analysis-003.md) |
| ANALYSIS-023 | [Analysis 2](analysis-002.md) | 2.4, Readable in every theme | warning | Yes: the requirement says that comments, strings and keywords still differ | verified | Build 4 | [Analysis 3](analysis-003.md) |
| ANALYSIS-024 | [Analysis 2](analysis-002.md) | 2.2, Readable in every theme | warning | Yes: text below 4.5:1 in 23 themes | verified | Build 4 | [Analysis 3](analysis-003.md) |
| ANALYSIS-025 | [Analysis 2](analysis-002.md) | 2.2, design decision 8 | suggestion | No, accepted as a simplification before phase 3 builds on the list | verified | Build 4 | [Analysis 3](analysis-003.md) |
| ANALYSIS-026 | [Analysis 2](analysis-002.md) | 3.4, Choosing a color theme | suggestion | No | verified | Build 5 | [Analysis 4](analysis-004.md) |
| ANALYSIS-027 | [Analysis 2](analysis-002.md) | 2.1–2.4 | suggestion | No, taken along in files that Build 4 opens | verified | Build 4 | [Analysis 3](analysis-003.md) |
| QA-031 | [QA 3](qa-003.md) | 2.2, Readable in every theme | warning | Yes | duplicate | See ANALYSIS-024 | [QA 4](qa-004.md) |
| QA-032 | [QA 3](qa-003.md) | 2.2, Readable in every theme | warning | Yes: initials below 4.5:1 in 15 light themes | verified | Build 4 | [QA 4](qa-004.md) |
| QA-033 | [QA 3](qa-003.md) | 2.4, Readable in every theme | warning | Yes | duplicate | See ANALYSIS-023 | [QA 4](qa-004.md) |
| QA-034 | [QA 3](qa-003.md) | 2.3, Color themes, Restart | warning | Yes, the user requested the fix in phase 2 | verified | Build 4 resumed | [QA 4](qa-004.md) |
| QA-001 | [QA 1](qa-001.md) | 1.4, Selecting a commit | warning | Yes | duplicate | See ANALYSIS-001 | [QA 2](qa-002.md) |
| QA-002 | [QA 1](qa-001.md) | 1.4, Selecting a commit and Stashes in the graph | warning | Yes: content that was shown before is lost | verified | Build 2 | [QA 2](qa-002.md) |
| QA-003 | [QA 1](qa-001.md) | 1.2, Merge node | suggestion | No | dismissed | None | Not needed |
| QA-004 | [QA 1](qa-001.md) | 1.1, Consistent controls | suggestion | Yes: the requirement asks for a name on hover | verified | Build 2 | [QA 2](qa-002.md) |
| QA-005 | [QA 1](qa-001.md) | 1.1 | suggestion | No | deferred | Follow-up | Not needed |
| QA-070 | [QA 6](qa-006.md) | 3.5, Menus for items | warning | Yes, mark and menu action can refer to different files | verified | Build 6 | [QA 7](qa-007.md) |
| QA-069 | [QA 6](qa-006.md) | 3.3, Finding an entry | warning | Yes, refresh can change which branch Enter chooses | verified | Build 6 | [QA 7](qa-007.md) |
| ANALYSIS-052 | [Analysis 4](analysis-004.md) | 3.3 and 3.5, worktree activation | suggestion | No, behavior matches | deferred | Step 9 | Pending |
| QA-068 | [QA 6](qa-006.md) | 3.1, Shortcuts behind a dialog | warning | Yes, Tab can move focus outside the dialog | verified | Build 6 | [QA 7](qa-007.md) |
| QA-066 | [QA 6](qa-006.md) | 3.3, No repository open | warning | Yes, the default Edge suite fails | verified | Build 6 | [QA 7](qa-007.md) |
| QA-067 | [QA 6](qa-006.md) | 3.5, Menus for items | warning | Yes, the old menu target stays marked | verified | Build 6 | [QA 7](qa-007.md) |
| ANALYSIS-051 | [Analysis 4](analysis-004.md) | 3.5, Keyboard use of menus | warning | Yes, the focused item can lose its keyboard menu | verified | Build 6 | [Analysis 5](analysis-005.md) |

## Finding details and history

### Build 1

Baseline `e3f8e2a`. Handed off as `head=e3f8e2a baseline=e3f8e2a files=26 diff=f4fe0833c55a untracked=4/ffae91c2a7ef`, confirmed by the PM. On Windows the developer reported 448 interface tests and the full Edge suite with 201 passed and 30 skipped. The machine's .NET SDK had moved to 10.0.116, so the developer built outside the pinned version and could not check the format. The PM repeated the Release build, format check and 311 .NET tests with the pinned SDK copy in the ignored folder `artifacts/sdk-10.0.115`; all passed. The PM looked at four of the screenshots and has no objection to the direction.

The developer left a text file with test output outside the repository, at the root of the same drive. Its deletion was refused, so the user is told about it.

### Analysis 1 triage

[Analysis 1](analysis-001.md) covers the unchanged Build 1 target. The PM read the cited code for ANALYSIS-003, 004 and 011 and confirms it.

- ANALYSIS-001: the analyzer's layout without an estimate is accepted. In a very low window the card scrolls instead of the whole panel. QA judges that at 800 by 500.
- ANALYSIS-002: the mixin marks the pressed state with the accent colors.
- ANALYSIS-003: the faint line numbers are older than this change, but the new requirement Readable in every theme covers them. Design decision 8 now asks for one table of color pairs and no opacity on text.
- ANALYSIS-004 and 011: design decision 8 now names the lane properties and the shadow. The design's number of lanes was wrong: the backend uses eight.
- ANALYSIS-005: the present rule is correct, also for shallow clones. Reconsider when the row data changes for another reason, for example in step 9 or 10.
- ANALYSIS-006 and 009: clearer code without a visible effect. Reconsider when the same files are open; Build 2 may take the unused classes and the unused case of 009 with it.
- ANALYSIS-008: raised above its severity, because a commit message of a cloned repository could freeze the window for seconds, and the fix is shorter code.
- ANALYSIS-010: the comparison check is required by task 1.4. Merging the two sets of review pictures is deferred.

### QA 1 triage

[QA 1](qa-001.md) passed all suites on Windows and the graph spec in WebKit for Windows, on the unchanged Build 1 target. Content hygiene passed.

- QA-001 is the same defect as ANALYSIS-001, found independently. QA measured the files at 40% with a subject of three lines and five badges.
- QA-003: git reports such a commit without parents, so the app cannot know that it is a merge. Dismissed.
- QA-005: the native checkboxes look the same everywhere, and ANALYSIS-007 gives their labels one style. A drawn checkbox is not needed. Reconsider in phase 2 if the native ones look wrong in a theme.

Build 2 takes the fixes of both reports. All of them are checked by QA 2; the structural ones are small, and the next milestone analysis covers them again.

### Build 2

Handed off as `head=e3f8e2a baseline=e3f8e2a files=28 diff=7e1e42c4fcb0 untracked=4/dd4a1f1f690e`, confirmed by the PM. The developer reported on Windows, with the pinned SDK: Release build, 311 .NET tests, 448 interface tests, the full Edge suite (201 passed, 36 skipped) and the format check, all passed. The PM read the main fixes and looked at four of the eight new pictures. It also removed the unused class and stash case named in ANALYSIS-009; the rest of that finding stays deferred.

### QA 2

[QA 2](qa-002.md) verified all rechecked findings on the unchanged Build 2 target, repeated the full suites on Windows and the graph spec in WebKit for Windows, and found nothing new. QA also rechecked the analyzer's findings, because this was a fix round with one reviewer. Phase 1 is accepted. macOS and the real window are not checked yet; task group 5 covers the window.

### Build 3

Phase 2 starts from the phase 1 commit `27b5165a6ed5b58b872a1d8708f6aa8a04b9a9f8`, which is also its review baseline.

Handed off as `head=27b5165 baseline=27b5165 files=43 diff=7887a8e0b9f5 untracked=14/a4a0aba31f68`, confirmed by the PM. The developer reported on Windows: Release build, 313 .NET tests, 653 interface tests and the format check passed. The full Edge suite (209 passed, 44 skipped) ran before a last line-ending fix in five C# files. The PM looked at six of the 24 pictures. Code in Nord is nearly one color, also on unchanged lines; both reviewers are asked about it.

Two plan changes: the browser test that recolors an open diff moved from task 2.4 to 3.4, because only the theme list can change the theme of a running window. The window sends theme files to the worker, instead of the worker loading its own copy. For step 13: the app has no place for third-party notices yet, and the theme package gives one MIT text without a license for each theme.

### Analysis 2 triage

[Analysis 2](analysis-002.md) covers the unchanged Build 3 target. It verified ANALYSIS-003, 004 and 011. The PM confirmed the early return of ANALYSIS-021 and the package's own list of ANALYSIS-025 in the code.

- ANALYSIS-023: the PM chose the analyzer's variant B. The worker returns the theme's own token colors, and the diff view corrects each part for the one background it stands on. Softer diff fills are not part of it.
- ANALYSIS-024: marked words in rendered Markdown use the main text color, and the lanes are checked on the backgrounds that graph rows really have.
- ANALYSIS-025: the app uses the list that `shiki/themes` exports. Design decision 8 changes accordingly.
- A theme request that never ends would hold the start back. Accepted: the file comes from the app's own local server, and the preferences request before it has the same exposure.


### QA 3 triage

[QA 3](qa-003.md) passed all suites on the unchanged Build 3 target, and the theme and highlighting specs in WebKit for Windows. A file that its own script had written into `ui/` was removed before the final identity.

- QA-031 and QA-033 are the same defects as ANALYSIS-024 and 023. For QA-033 the unit test also has to compare how far apart colors look, not only whether they are equal.
- QA-032: each lane gets the letter color with more contrast.
- QA-034: before the interface has loaded, the empty window has Switchyard's page color for 14 to 136 ms. No text or control ever shows in other colors. Hiding the page shows the browser's own blank background instead, so it does not help. A real fix stores the page color of the chosen theme and lets the local server write it into the page. The PM recommends that the user judges it in the trial of phase 5, in the real window, before that is built. The scenario Restart is not fully met until then.

### Build 4 resumption, 2026-12-16

The working files match the interrupted assignment (head=fc7634c baseline=27b5165 files=40 diff=b0e71c744e9d untracked=12/390e17a64076). The handoff commit contains only change artifacts. QA 4 and Analysis 3 were reserved but never started.

The user asked to work phase by phase so the completed work survives an interruption. Update the handoff and commit each reviewed phase locally before beginning the next one. For QA-034 the user chose to fix the short flash of the default background now. Include the empty document in the restart check, with both fixed and system modes. Both reviewers should recheck the change.

The first Codex developer updated the lane background table and Markdown marks, then returned without a handoff for review. The next developer continues the same attempt from `head=fc7634c baseline=27b5165 files=41 diff=c0c8efac38ac untracked=12/b017094c59e2`. No recheck has run yet.

Build 4 handed off as `head=fc7634c baseline=27b5165 files=49 diff=740fe35315a5 untracked=12/510fce17e0d5`, confirmed by the PM. The developer reported a successful Windows Release build, scoped formatting, 314 .NET tests, 578 interface tests and 20 targeted Edge tests. The PM looked at all 32 dev-006 images together and the Nord diff at full size. The graph, details, unified and side-by-side diffs and Markdown have the chosen colors in all eight themes. Nord distinguishes ordinary code from comments again, though its blues are close. Only an unused background property and test code changed after capture, so the images still cover those views. QA 4 and Analysis 3 recheck this target.

### Analysis 3

[Analysis 3](analysis-003.md) verified the assigned analyzer findings and the startup fix on the unchanged target. Probes covered both delayed-load orderings, plain text and cancelled requests before code, contrast in all 65 themes, and four cold starts in Edge with saved preferences. No new findings. QA 4 will check the rendered behavior and regression suites.

### QA 4

[QA 4](qa-004.md) verified the rendered Markdown, graph, syntax and startup fixes. On Windows the Release build, 314 .NET tests, 578 interface tests, Edge (214 passed, 44 opt-in cases skipped), WebKit (16 passed) and formatting passed. The PM also read both browser report totals and ran the format verification with the pinned SDK. No regressions. QA 4 relied on prior screenshot inspection for hygiene, so QA 5 will check the pictures directly. The QA 4 assignment specified gpt-6-luna. The native Windows trial is in phase 5 and a real Mac trial is due at milestone C.

### Phase 2 acceptance

[QA 5](qa-005.md) inspected all 93 images directly and passed the evidence and content hygiene checks on the same target. All phase 2 findings have a disposition. Tasks 2.1 to 2.5 are accepted for a local commit. The user-facing list and preserving the open diff through a live selection are due in task 3.4.

### Build 5

The phase 2 commit `5062d1a` is the phase 3 baseline. The starting review identity is `head=5062d1a baseline=5062d1a files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc`. This phase covers the overlay, tab-close question, action registry, command panel, live theme picker and context menus. Calm mode and mascot actions become available with the mascot in phase 4.

### Phase 3 preview, 2026-12-16

Build 5 handed off as `head=5062d1a baseline=5062d1a files=30 diff=d85e4187391a untracked=13/c283640dfa5a`. The developer reported a successful Windows Release build, format verification, 581 interface tests and 12 focused Edge cases. Mac shortcuts were simulated in Edge. The PM checked the browser report and inspected eight dev-007 pictures of the commands, themes, tab question and menu at normal and minimum sizes. The disposable path in the question is masked. The PM packaged the working tree with the pinned SDK and the self-contained Windows x64 build passed the native startup smoke test. This covers startup only.

At the user's request to wrap up, QA 6 and Analysis 4 remain reserved and have not started. The developer's changes for ANALYSIS-026 await verification. Phase 3 remains uncommitted with the full regression and WebKit checks outstanding. No new .NET run for this UI-only phase. The user can try the preview independently.

### Phase 3 review, 2026-12-17

The user tried the command panel on 2026-12-16 and liked the result. The previous session finished before independent review. The PM confirmed the Build 5 identity, checked all eight dev-007 pictures again and started QA 6 and Analysis 4. The command panel, theme list, menu and close question fit both the 800 by 500 light window and the 1440 by 900 dark window. In the menu pictures the outlined target is distinct from the selected commit.

### Analysis 4 triage

[Analysis 4](analysis-004.md) matched the Build 5 identity before and after the review.

- ANALYSIS-026 is verified. With the system setting changing from dark to light and back during preview, the list and the window shared the visible mode. Escape left both saved themes untouched.
- ANALYSIS-051 blocks keyboard use. The focused file in a 300-file list had scrolled out of the rendered rows, so Shift+F10 did nothing. Build 6 must reveal the original item and open the menu next to it without changing selection. Check the graph as well.
- ANALYSIS-052 is deferred to step 9. The sidebar and the commands make the same choice between switching to an existing worktree tab and opening its folder. Revisit the duplication when worktree handling changes.

### QA 6 triage

The following findings need a fix in phase 3. The PM also inspected both QA screenshots.

- QA-066. The empty view now has two additional controls. Check the two buttons that open a repository by name so adding a control does not break this test again.
- QA-067. A second right click can leave two commits marked. Keep only the most recent target marked and remove its outline when the menu closes.
- QA-068. Tab can leave the question or panel in both Edge and WebKit. Cycle focus inside each dialog in both directions. Keep shortcuts behind it inactive.
- QA-069. A working tree update can move the highlight to another branch even though the same matches are still available. Keep the chosen entry across refreshes so Enter runs the command the user picked.
- QA-070. When a list reuses a row after scrolling, an unrelated file can inherit the mark while the menu still opens the original file. Dismiss a menu whose target has scrolled away or changed.

### Build 6 assignment, 2026-12-17

[QA 6](qa-006.md) matched the Build 5 identity before and after review. The Windows Release build, format verification, 314 .NET tests, 581 UI tests and hygiene passed. Edge had 224 passes, 45 opt-in skips and QA-066. WebKit on Windows had 61 passes and five skips. Additional checks found QA-067 through QA-070. The Windows host and a real Mac remain unverified.

The developer investigated without edits while review ran. After both reports, the PM reconfirmed `head=5062d1a baseline=5062d1a files=30 diff=d85e4187391a untracked=13/c283640dfa5a` and assigned round one for QA-066 through QA-070 and ANALYSIS-051 in `ui/src/app` and `ui/e2e`. QA will verify the functional fixes and regression suites. The analyzer will recheck keyboard targeting in the virtual lists.

The first Build 6 session stopped before tests and handoff. The developer resumed the same round at `head=5062d1a baseline=5062d1a files=31 diff=8d910e346418 untracked=13/be20a56b23d1`. No reviewer was assigned to the partial edits.

### Build 6 handoff

The PM confirmed `head=5062d1a baseline=5062d1a files=31 diff=8d910e346418 untracked=13/065a6549af2d`. The developer reported a clean Windows Release build and format verification, 581 UI tests and 16 passes with one opt-in skip per engine for the app and overlay tests in Edge and WebKit on Windows. The keyboard handler waits up to 30 animation frames for the matching row and stops if focus or the active item changes. QA 7 and Analysis 5 will check the fixes on this target.

### Analysis 5

[Analysis 5](analysis-005.md) verified ANALYSIS-051 on the unchanged Build 6 target. Both keyboard routes revealed the original file and commit after scrolling, and focus returned to the list. Repeating QA-067 and QA-070 also left only the current item marked and cleared the mark on dismissal. No new findings.

### QA 7 and phase 3 acceptance, 2026-12-17

[QA 7](qa-007.md) and [Analysis 5](analysis-005.md) both matched the final Build 6 identity before and after review. QA verified QA-066 through QA-070 and ANALYSIS-051. The empty screen offers both open controls, a new menu clears the old target, Tab and Shift+Tab stay within each dialog, the highlighted branch survives external edits, and scrolling a target away closes its menu. An offscreen keyboard target returns to view with its own actions. No new findings.

The Windows Release build, format verification, 581 UI tests, Edge (227 passed, 45 optional skips), targeted WebKit (50 passed, five optional skips) and hygiene passed. QA 6's 314 .NET passes still apply because only UI files changed. QA 6 and Analysis 4 covered the Build 5 scenarios. Build 6 changed focus, menu targeting and command selection, with no change to styles or the theme mapping. The final Edge run covered the full suite, and WebKit repeated the affected app, overlay, sidebar and tab cases. The original eight pictures still show the same layout.

Tasks 3.1–3.5 are accepted for local commit. The user tried the earlier command panel. Native window checks remain in phase 5 and a real Mac trial in milestone C. The next session must wait for the user to start phase 4.

## Completion assessment

Not started.
