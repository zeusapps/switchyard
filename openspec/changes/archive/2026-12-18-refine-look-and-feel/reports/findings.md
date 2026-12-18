# Findings: refine-look-and-feel

Orchestrator-owned ledger. Preserve entries and dated history across rechecks, resumption and archive.

## Current orchestrator

- Client / version: Claude Code 2.1.352
- Session identity: 34600cc8-e160-42ff-b16f-c6627b7385c9
- Since (UTC): 2026-12-17 18:56
- Previous owner: Codex CLI 0.178.0, 01a28312-b5bf-75a3-9df4-413baeb0e755 (hand-off confirmed by the user on 2026-12-17)

The user authorized phase 4 on 2026-12-17. [handoff.md](handoff.md) has the current state.

## Gates

- Gate A: the user approved the plan on 2026-12-16 and asked for an implementation in phases. A phase is one task group.
- The user first asked to stop after the phase 3 commit, then requested an immediate wrap-up and preview at 9% usage remaining. Stop before phase 3 review.
- On 2026-12-17 the user reported a positive command panel trial and asked to proceed. Resume QA 6 and Analysis 4 on the unchanged Build 5 target. Stop after the phase 3 commit.
- On 2026-12-17 the user approved the revised mascot plan (home in the bottom left corner, moves in steam, raccoon icon) and lifted the hold on the animation fixes.
- On 2026-12-17 the user postponed their trial of step 5 and asked for overnight work: phase 5 without the user's trial, then steps 5a and 6. Gate B waits for the user.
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
| Build 7 | Developer | Codex, gpt-6-luna | Role default | Phase 4 tasks 4.1–4.5 from `aacae86` | Developer handoff and `screenshots/dev-009-*.png` | None | No edits after two failed starts |
| Build 7 resumed | Developer | Codex, gpt-6.2-sol | Generic developer after two failed starts on the default model | Phase 4 tasks 4.1–4.5 from `aacae86` | Developer handoff and `screenshots/dev-010-*.png` | None | Handed off |
| QA 8 | QA | Claude Code | none: role default | Phase 4 milestone, 4.1–4.5 | `qa-008.md`, `screenshots/qa-008-*.png` | QA-096–115 | Received, art check stopped by the PM |
| Analysis 6 | Code analyzer | Claude Code | none: role default | Phase 4 milestone, 4.1–4.5 | `analysis-006.md` | ANALYSIS-081–100 | Received as text, saved by the PM |
| Build 8 | Developer | Claude Code, new session | none: role default | Revised phase 4, tasks 4.2–4.7, with ANALYSIS-081 to 085, 087, 088 and QA-096, on the Build 7 tree | Developer handoff, `screenshots/dev-011-*.png` | None | Handed off |
| QA 9 | QA | Claude Code | none: role default | Revised phase 4 milestone, tasks 4.2–4.7 | `qa-009.md`, `screenshots/qa-009-*.png` | QA-116–135 | Received |
| Analysis 7 | Code analyzer | Claude Code | none: role default | Revised phase 4 milestone, tasks 4.2–4.7 | `analysis-007.md` | ANALYSIS-101–120 | Received as text, saved by the PM |
| Build 9 | Developer | Claude Code, new session | none: role default | Fix round 1 of Build 8: ANALYSIS-101, 103, 104, 105, 108, QA-116, 117 | Developer handoff, `screenshots/dev-012-*.png` | None | Handed off |
| QA 10 | QA | Claude Code | none: role default | Fix recheck: ANALYSIS-101, 104, QA-116, 117 and regression | `qa-010.md`, `screenshots/qa-010-*.png` | QA-136–145 | Received |
| Analysis 8 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-103, 105, 108 | `analysis-008.md` | ANALYSIS-121–130 | Received as text, saved by the PM |
| Build 10 | Developer | Claude Code | none: role default | 5.2 notes, ANALYSIS-121, packaged size; QA-120 cause | inline handoff | none | Received |
| QA 11 | QA | Claude Code | none: role default | Completion: 5.1 suites and scenario map, 5.3 packaged window; recheck QA-120, ANALYSIS-121 | `qa-011.md`, `screenshots/qa-011-*.png` | QA-146–165 | Received, partial: real input not possible |
| Analysis 9 | Code analyzer | Claude Code | none: role default | Completion: whole change against `e3f8e2a`, focus on phase 5 and cross-phase consistency; recheck ANALYSIS-121 | `analysis-009.md` | ANALYSIS-131–145 | Received as text, saved by the PM |
| Build 11 | Developer | Claude Code | none: role default | ANALYSIS-131, 132, 134; QA-146 | inline handoff | none | Received |
| Analysis 10 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-131, 132, 133, 134 | `analysis-010.md` | ANALYSIS-146–155 | Received as text, saved by the PM |
| QA 12 | QA | Claude Code | none: role default | Fix recheck: QA-146 and regression of the two style edits | `qa-012.md` | QA-166–175 | Received |
| Build 12 | Developer | Claude Code | none: role default | ANALYSIS-131, two sentences | inline handoff | none | Received |
| QA 13 | QA | Claude Code | none: role default | Docs tier: ANALYSIS-131 and hygiene before the commit | `qa-013.md` | QA-176–180 | Received |
| QA 14 | QA | Claude Code | none: role default | Recheck of Build 10 (TRIAL-002, 003) and the checks before the merge | `qa-014.md` | QA-181–200 | Received |
| Build 11 | Developer | Claude Code | none: role default | ANALYSIS-156–158, QA-181 and two misplaced comments | inline handoff | none | Received |
| QA 15 | QA | Claude Code | none: role default | Recheck of QA-181 and the theme and mascot specs | `qa-015.md` | QA-201–210 | Received |
| Analysis 12 | Code analyzer | Claude Code | none: role default | Recheck of ANALYSIS-156–158 | `analysis-012.md` | ANALYSIS-176–185 | Received |
| Analysis 11 | Code analyzer | Claude Code | none: role default | Recheck of Build 10 in the code | `analysis-011.md` | ANALYSIS-156–175 | Received |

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
| ANALYSIS-081 | [Analysis 6](analysis-006.md) | 4.5, design decision 6 (Motion) | warning | Yes: the design keeps the mascot mostly still, and the nap runs all day in an idle window | verified | Build 8 | [Analysis 7](analysis-007.md) |
| ANALYSIS-082 | [Analysis 6](analysis-006.md) | 4.2, Small reactions | warning | Yes: the ear perk, which marks an outside change, is drawn broken | verified | Build 8 | [QA 9](qa-009.md) |
| ANALYSIS-083 | [Analysis 6](analysis-006.md) | 4.4, Back from a terminal | warning | Yes: the history notice must stay for 10 seconds | verified | Build 8 | [QA 9](qa-009.md) |
| ANALYSIS-084 | [Analysis 6](analysis-006.md) | 4.4, Nothing found | warning | Yes: the shrug must come once | verified | Build 8 | [QA 9](qa-009.md) |
| ANALYSIS-085 | [Analysis 6](analysis-006.md) | 4.2 | suggestion | Yes, with 082: the second ear inside is part of the broken ear perk | verified | Build 8 | [QA 9](qa-009.md) |
| ANALYSIS-086 | [Analysis 6](analysis-006.md) | 4.2, 4.3 | suggestion | No, the new design has no small head | dismissed | None | Pending |
| ANALYSIS-087 | [Analysis 6](analysis-006.md) | 4.5 | suggestion | No, taken along in files that Build 8 rewrites | verified | Build 8 | [Analysis 7](analysis-007.md) |
| ANALYSIS-088 | [Analysis 6](analysis-006.md) | 4.3 | suggestion | No, the new placement rewrites these call sites | verified | Build 8 | [Analysis 7](analysis-007.md) |
| ANALYSIS-089 | [Analysis 6](analysis-006.md) | 4.3 | suggestion | No | deferred | Step 6, design decision 6 (store limit) | Pending |
| ANALYSIS-090 | [Analysis 6](analysis-006.md) | 4.4 | suggestion | No | verified | Build 8 | [Analysis 7](analysis-007.md) |
| ANALYSIS-091 | [Analysis 6](analysis-006.md) | 4.1 | suggestion | No | dismissed | None | Not needed |
| ANALYSIS-092 | [Analysis 6](analysis-006.md) | 4.4 | suggestion | No, unless the suite fails from it | deferred | Follow-up | Pending |
| QA-096 | [QA 8](qa-008.md) | 4.4, Notice of outside changes | suggestion | No, taken along with ANALYSIS-083 in the same function | verified | Build 8 | [QA 9](qa-009.md) |
| ANALYSIS-101 | [Analysis 7](analysis-007.md) | 4.4, Notice of outside changes | warning | Yes: part of the notice is lost | verified | Build 9 | [QA 10](qa-010.md) |
| ANALYSIS-102 | [Analysis 7](analysis-007.md) | 4.6, Motion | suggestion | No: smooth motion is what the user asked for | deferred | User trial | Pending |
| ANALYSIS-103 | [Analysis 7](analysis-007.md) | 4.6, architecture notes | suggestion | Yes: task 4.6 asks for correct notes | verified | Build 9 | [Analysis 8](analysis-008.md) |
| ANALYSIS-104 | [Analysis 7](analysis-007.md) | 4.5, Moving in steam | suggestion | No, one line taken along | verified | Build 9 | [QA 10](qa-010.md) |
| ANALYSIS-105 | [Analysis 7](analysis-007.md) | 4.6, tests of calm mode and background | suggestion | Yes: the required evidence cannot fail | verified | Build 9 | [Analysis 8](analysis-008.md) |
| ANALYSIS-106 | [Analysis 7](analysis-007.md) | 4.3, tests | suggestion | No | deferred | Follow-up | Pending |
| ANALYSIS-107 | [Analysis 7](analysis-007.md) | 4.2, screenshot spec | suggestion | No | deferred | Step 8, with the next poses | Pending |
| ANALYSIS-108 | [Analysis 7](analysis-007.md) | 4.3, Mascot home | suggestion | No, taken along: it prevents the floating that the user saw | verified | Build 9 | [Analysis 8](analysis-008.md) |
| ANALYSIS-109 | [Analysis 7](analysis-007.md) | 4.5, 4.6 | suggestion | No | deferred | Follow-up | Pending |
| QA-116 | [QA 9](qa-009.md) | 4.2, hygiene of pictures | warning | Yes: the next picture round would write a home-folder path | verified | Build 9 | [QA 10](qa-010.md) |
| QA-117 | [QA 9](qa-009.md) | 4.5, Moving in steam | suggestion | No, taken along: he should not fall asleep while he leaves | verified | Build 9 | [QA 10](qa-010.md) |
| QA-118 | [QA 9](qa-009.md) | 4.2, pictures in motion | suggestion | No | duplicate | See ANALYSIS-107 | Pending |
| QA-119 | [QA 9](qa-009.md) | 4.6, architecture notes | suggestion | Yes | duplicate | See ANALYSIS-103 | Pending |
| QA-120 | [QA 9](qa-009.md) | Tests of the theme preview in WebKit | suggestion | No: it failed before this phase too | verified | Build 10 | [QA 11](qa-011.md) |
| ANALYSIS-121 | [Analysis 8](analysis-008.md) | 4.6, architecture notes | suggestion | No, one word taken along with task 5.2 | verified | Build 10 | [Analysis 9](analysis-009.md) |
| ANALYSIS-131 | [Analysis 9](analysis-009.md) | 5.2, packaged size | warning | Yes: task 5.2 asks for the step's size, and 5.4 copies it | verified | Build 12 | [QA 13](qa-013.md) |
| ANALYSIS-132 | [Analysis 9](analysis-009.md) | 5.2, development notes | suggestion | No, one clause taken along | verified | Build 11 | [Analysis 10](analysis-010.md) |
| ANALYSIS-133 | [Analysis 9](analysis-009.md) | design decisions 4 and 6 | suggestion | No, taken along before the archive | verified | PM (design.md is a planning file) | [Analysis 10](analysis-010.md) |
| ANALYSIS-134 | [Analysis 9](analysis-009.md) | 1.1, 3.5, 4.3, styles | suggestion | No, two lines taken along | verified | Build 11 | [Analysis 10](analysis-010.md) |
| QA-146 | [QA 11](qa-011.md) | Color themes: Unknown language | suggestion | No, one assertion taken along | verified | Build 11 | [QA 12](qa-012.md) |
| QA-147 | [QA 11](qa-011.md) | Consistent controls: Same kind of control | suggestion | No | dismissed | PM | Covered by the pictures of earlier rounds; a visual rule has no useful automated assertion |
| TRIAL-001 | User trial, 2026-12-18 | Uncommitted changes: the graph's row says 4 changed files while the file list says the working tree has no changes | warning | No: older than this step (the list and the count come from step 3, `e41324b` and earlier) | deferred | Step 6 | Fixed and verified on step 6's branch (QA 8, Analysis 9 and 10 there) |

### User trial, 2026-12-18

The user started the trial of step 5 with `artifacts/trial-step5` (build of `efd5a47`) and the script in [trial-script.md](trial-script.md). TRIAL-001, seen on the main checkout: the row "Uncommitted changes" counts 4 files, and the file list beside it says the working tree has no changes. The PM checked with read-only git commands: `git status` and `git diff-files` list the four files as modified, while `git diff` shows no difference in content, so the index holds stale file sizes for unchanged files. The count follows one git command and the list another. The bug is older than this step, does not block the trial, and is fixed on step 6's branch, where staging such a file also clears it. The PM leaves the main checkout's index as it is, so the case stays reproducible.
| TRIAL-002 | User trial, 2026-12-18 | 2.5: in dark mode, the list of light themes does not preview, and choosing one does not switch to it | suggestion | Yes: the user decided the new behavior | verified | Build 10 | [QA 14](qa-014.md), [Analysis 11](analysis-011.md) |


TRIAL-002 (item 2.5): the user found it counterintuitive that a light theme chosen in dark mode only applies later. Decided by the user: moving through the light list previews each theme, and choosing one switches the app to it. The PM updated the spec scenarios Choose for the other mode (with a new one for system mode, where choosing switches the mode to light or dark) and Preview and cancel, design decision 8 and task 5.5. The fix is built after the trial, with the other trial findings.
| TRIAL-003 | User trial, 2026-12-18 | 5.2: show the raccoon in the question about closing a tab | suggestion | Yes: the user asked for it | verified | Build 10 | [QA 14](qa-014.md), [Analysis 11](analysis-011.md) |


TRIAL-003 (item 5.2): the user suggested showing the raccoon in the question about closing a tab. The PM added the requirement Mascot in questions: the question is a third place, the raccoon moves there and back in steam, the question never waits for it, calm mode has no steam, and a dialog without room leaves him out. It applies to every question the app asks, so step 6's discard and amend questions get him too. The command panel and menus are not questions.

The user passed the rest of the trial on 2026-12-18. The PM takes that as the approval for gate B once TRIAL-002 and TRIAL-003 are built and rechecked: the merge into the local `main` follows, and the user can see both fixes in step 5a's trial build.


### Build 10: trial fixes

Build 10 (task 5.5) made both theme lists preview, with a choice of the other kind switching the mode (also from system), Escape restoring theme and mode (TRIAL-002), and made the open question a third place of the raccoon: he steams from home into the question beside its text, rests there, is not focusable, and goes back in steam to the place that applies; the question never waits for him; calm mode and reduced motion have no steam; a window under 480 by 320 leaves him out, which the app's minimum size of 800 by 500 never reaches (TRIAL-003). Developer checks on Windows: Release build with 0 warnings, format, .NET 316, interface 600, full Edge suite 254 passed, 54 skipped, 1 failed (a new test of its own, fixed after the run started; `mascot` and `overlays` then 41 passed, 2 skipped), the new tests in WebKit for Windows passed. The PM looked at `dev-010-question-dark` (the raccoon beside the question, the lantern alone on the rail) and `dev-010-dark-mode-previewing-light` (dark mode, the window previewing Solarized Light; the mode switch shows the saved mode until Enter). Handed off at `head=789b031 baseline=789b031 files=19 diff=b02b301a9657 untracked=0/e3b0c44298fc`, confirmed by the PM; the four stale-stat files of TRIAL-001 are counted in it with no content change.
| TRIAL-004 | User trial, 2026-12-18 | Diff view: no scrollbar marks after Show more or Show all | suggestion | No: older than this step | deferred | Step 6 | Built on step 6's branch (task 3.4) |
| TRIAL-005 | User trial, 2026-12-18 | Diff view: the buttons of the row of hidden lines fit badly | suggestion | No: older than this step | deferred | Step 6 | Built on step 6's branch (task 3.4) |
| ANALYSIS-156 | [Analysis 11](analysis-011.md) | 5.5, the rule for a dialog without room is written twice and never applies at the minimum window | suggestion | No, taken | verified | Build 11 | [Analysis 12](analysis-012.md) |
| ANALYSIS-157 | [Analysis 11](analysis-011.md) | 5.5, two browser tests check that choosing the other kind ends system mode | suggestion | No, taken | verified | Build 11 | [Analysis 12](analysis-012.md) |
| ANALYSIS-158 | [Analysis 11](analysis-011.md) | 5.5, each way of closing the panel ends the preview itself | suggestion | No, taken: a missed path would leave the window in the other mode | verified | Build 11 | [Analysis 12](analysis-012.md) |


[Analysis 11](analysis-011.md) found no defect in Build 10: one raccoon at a time across every move it traced, the hold after a confirmed close always ends, the preview of the other kind restores theme and mode, focus and accessibility of the question are unchanged. ANALYSIS-156 to 158 and two misplaced doc comments go to Build 11 once QA 14 has reported.
| QA-181 | [QA 14](qa-014.md) | 5.5, `overlays.spec.ts:255` reads the saved theme once before the 300 ms save; fails 5 of 14 runs | warning | Yes: the merge gate needs a green suite | verified | Build 11 | [QA 15](qa-015.md): 15 of 15 runs passed; the failure no longer reproduces even with a single read, so the cause is not proven, and the test now polls as it should |
| QA-182 | [QA 14](qa-014.md) | 5.5, during a preview the mode switch and the Current mark show the saved state | suggestion | No | dismissed | PM | The switch and the mark show what Escape returns to, and both change on Enter; the window itself shows the preview. The user can raise it in step 5a's trial |


[QA 14](qa-014.md) verified TRIAL-002 and TRIAL-003 by hand in Edge on Windows: both lists preview, Enter and Escape and system mode behave as specified, the choice survives a restart; the question appears at once with its focus, a frame-by-frame sampler never saw two raccoons, Cancel, Escape, last tab, one of two tabs, calm mode, Tab order and the 800 by 500 window are right in both themes. Release build, format, .NET 316, interface 600, WebKit for Windows 74 passed; full Edge suite 254 passed, 54 skipped, 1 failed (QA-181, a test of Build 10 that reads a debounced save too early). QA-181 goes into Build 11 with ANALYSIS-156 to 158.


### Build 11

Build 11 removed the rule for a question without room with its test (ANALYSIS-156), one of two duplicate browser tests (157), ended the preview once when the command panel is destroyed (158), made the flaky test wait for the save with `expect.poll` (QA-181), and moved two doc comments. Developer checks on Windows: Release build with 0 warnings, format, interface 600, full Edge suite 253 passed, 54 skipped, 0 failed; `overlays.spec.ts` ten times: 150 passed, 20 skipped. Handed off at `head=789b031 baseline=789b031 files=20 diff=e0f89b537174 untracked=0/e3b0c44298fc`, confirmed by the PM.


[Analysis 12](analysis-012.md) verified ANALYSIS-156 to 158 and the moved comments with no new finding. It noted two assertions in `overlays.spec.ts` that look for the removed text "No preview" and can no longer fail; they are left for the next change to that file.


### Closure, 2026-12-18

[QA 15](qa-015.md) ran `overlays.spec.ts` 15 times in Edge with no failure, ran the theme and mascot specs in WebKit for Windows, and found every way of closing the panel during a preview restores theme and mode. Tasks 5.3 to 5.5 are complete: the user's trial in the native window replaced the PM's, and the user passed it with the fixes of TRIAL-002 and TRIAL-003, now built and verified. TRIAL-001, 004 and 005 are older than this step and are fixed on step 6's branch. Final checks on Windows at `e0f89b537174`: Release build with 0 warnings, format, .NET 316, interface 600, full Edge suite 253 passed and 54 skipped (Build 11), the changed specs in WebKit for Windows (QA 15). Not verified: macOS. Staging the step's files refreshed the main checkout's index, so the four stale entries of TRIAL-001 are gone there; the case stays covered by step 6's tests. Merged into the local `main` as a fast-forward, with no push.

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

### Build 7, 2026-12-17

The user asked to start the raccoon phase after the phase 3 commit `aacae86`. Initial target `head=aacae86 baseline=aacae86 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc`. Build 7 covers tasks 4.1 through 4.5. Use the existing sketches, verify motion and stills, and measure processor time and bundle size. Stop after the local phase commit.

### Build 7 progress

Two attempts with the default developer ended without implementation edits. The next developer started from the same clean baseline. The Windows build and initial 316 .NET and 586 UI tests passed. A browser check caught the nap animation overriding calm mode after restart. The developer corrected the styles and repeated the focused browser checks. Edge passed 19 and WebKit on Windows passed nine. The PM opened the empty view in Edge with disposable data and inspected the dark pose sheet and the five-file outside-change notice. Native processor measurements, final handoff and independent review are still due.

### Build 7 handoff

The PM confirmed `head=aacae86 baseline=aacae86 files=39 diff=3d2f6b25a115 untracked=9/d3d6eb90dd5f`. The eight dev-010 images have identity `head=aacae86 baseline=aacae86 files=8 diff=e3b0c44298fc untracked=8/918e198481fd` for the screenshots directory. The PM also reviewed the head at actual size across all eight theme samples. Windows Release and 587 UI tests passed. The developer measured median native process-tree CPU times of 516, 78 and 31 ms over roughly 15.6 seconds with motion, still and absent respectively. Initial assets grew by 18,559 bytes, or 2.71%. See `docs/architecture.md`.

QA 8 and Analysis 6 have not started. Check the milestone including gesture repetition, notices, actual-size art, motion, idle processor cost, full regression, WebKit Windows, and hygiene. Preserve all untracked files. Tasks remain open pending independent evidence.

### Phase 4 review, 2026-12-17

The user confirmed the hand-off to Claude Code and asked to start the reviews. The PM reconfirmed `head=aacae86 baseline=aacae86 files=39 diff=3d2f6b25a115 untracked=9/d3d6eb90dd5f`. No report file existed for QA 8 or Analysis 6, so both reservations were kept and moved to Claude Code. QA runs the builds and suites. The analyzer reads the code and does not build in the shared checkout at the same time.

### Analysis 6 triage

[Analysis 6](analysis-006.md) matched the target identity before and after. It returned its report as text without attempting the write, because its client instructions forbid report files. The PM saved the text unchanged under a header. The PM checked the pivots and the notice and shrug logic in the source, and saw the detached small ear and the hidden large ear in the analyzer's comparison picture. The earlier PM look at the dev-010 pose sheets missed this.

- ANALYSIS-081: fix. The recorded measurement covers only the small head. PM decision: idle motion comes in short gestures with still pauses at every size. The nap breathes now and then and does not stop for good. Reading and searching may keep moving, because they end with the work. Measure the nap in the desktop window too.
- ANALYSIS-082 and 085: fix together, then look at every pose again at all sizes in both themes.
- ANALYSIS-083 and 084: fix, each by extending the unit test the report names.
- ANALYSIS-086: deferred. Task 4.2 asks for the poses in three sizes, so the art stays.
- ANALYSIS-087, 088, 089, 090 and 092: deferred, optional simplifications without a visible fault. Consider 088 and 089 before step 6 adds a mascot state.
- ANALYSIS-091: dismissed. Task 4.1 asks for the invalid value case, and a wrong calm mode value should not reset the other preferences.

Nothing is assigned yet. The developer gets one fix round after QA 8 reports.

### Hold on animation fixes, 2026-12-17

After the triage the user asked not to fix the raccoon animations yet. ANALYSIS-081, 082, 084 and 085 are on hold, and so is any QA 8 finding about the drawing, motion or reactions. Do not assign them until the user lifts the hold. The findings stay open and are not deferred, so phase 4 cannot be accepted yet. ANALYSIS-083 concerns the text of the notice and is not part of the hold. QA 8 continues, because it changes no code.

### New mascot design from the user, 2026-12-17

The user supplied an updated mascot handoff and asked the PM to look at it. It makes a strip at the bottom of the sidebar the mascot's home, adds walking and travel between places, redraws the git poses and the nap, smooths the reactions, and adds two sets of app icons. It conflicts with the built placement in the status bar and the details panel. The files are not in the repository yet. The scope is awaiting the user's decision, and no plan, code or assignment has changed. The hold on animation fixes stays.

### QA 8 triage

[QA 8](qa-008.md) reviewed the committed plan of `aacae86` on the unchanged product files. The PM added one roadmap line during the review, so the closing identity leaves that file out and matches. On Windows the Release build, format verification, 316 .NET tests, 587 UI tests and Edge (236 passed, 45 optional skips) passed. WebKit on Windows passed 58 of the affected tests with one skip. QA's own probes of the notice, timing, focus, preferences and the minimum window passed, and so did hygiene. The PM stopped the art check because a new design is pending. The real window and macOS were not tested.

QA-096: the notice names "0 files have uncommitted changes" after a commit or a clean-up. Optional, taken along with ANALYSIS-083.

The user then explained the new design on 2026-12-17: the raccoon's home is the bottom left corner of the window, and a move to another place shows steam. The PM proposes the revised plan to the user before editing the planning files. Nothing is assigned.

### Revised plan and Build 8, 2026-12-17

The user approved the revised plan, confirmed the raccoon as the app icon and lifted the hold on the animation fixes. The PM updated the proposal, design decisions 6 and 9, the mascot and app-shell specs, tasks 4.2 to 4.7 and the roadmap. `openspec validate --strict` passed. Task 4.1 is complete: QA 8 verified the calm mode preference, and the new design does not change it.

Build 8 starts on the uncommitted Build 7 tree: product files `files=39 diff=3d2f6b25a115 untracked=9/d3d6eb90dd5f` without the roadmap. ANALYSIS-086 is dismissed, because the cropped head goes away and the remaining art is all used. ANALYSIS-087 and 088 are taken along, because Build 8 rewrites those files.

While Build 8 was running, the user saw in a test window that the raccoon and the lantern left behind float above the rails. The PM passed it to the developer as part of the same build and added the scenario "On the rail" to the mascot spec. QA 9 checks it.

### Build 8 handoff

The PM confirmed `head=aacae86 baseline=aacae86 files=50 diff=f12d69a676a8 untracked=15/6c7f550bc26d`. The developer reports on Windows: Release build without warnings, 316 .NET tests, 594 UI tests, Edge 247 passed with 53 optional skips, and WebKit 55 passed with five skips and one timeout in the theme preview test, which passed when repeated alone. The full Edge run came before the last change to the pauses between gestures. Median processor time for samples of 18 to 19 seconds: resting 781 ms moving, 156 ms still, 141 ms absent; napping 1,391, 234 and 203 ms. The startup bundle grew by 4.7% against `aacae86`.

The PM looked at the pose sheets, the corner in the themes, the rail close-ups, the steam, the long list at the minimum window, the problem view and the top bar. Feet and lantern stand on the rail. Questions for QA: the raccoon already shows the nap while he leaves the corner, and the ear perk pictures taken in motion do not show a raised ear.

Hygiene: five uncommitted screenshots showed a path in the user's home folder, two of dev-011 and three of qa-008, which the QA 8 check had missed. The PM covered the path in each of them on 2026-12-17. This is the one permitted edit to earlier evidence.

### Analysis 7 triage

[Analysis 7](analysis-007.md) matched the target before and after and returned its report as text, which the PM saved unchanged. It verified ANALYSIS-081, 086, 087, 088 and 090. The move between places held in 3,000 random steps.

- ANALYSIS-101: fix. It is the remaining path of ANALYSIS-083.
- ANALYSIS-103 and 105: fix. Notes and tests are part of task 4.6.
- ANALYSIS-104 and 108: taken along, one small change each. Both touch what the user sees: the steam, and the place on the rail.
- ANALYSIS-102: no change now. The cost is about 3.5% of one core at rest and 6% in the nap, only while the window is active and on displays of 180 and 240 Hz. Stepped motion would save about 70% but look less smooth. Reconsider after the user's trial.
- ANALYSIS-106, 107 and 109: deferred.

The fix round waits for QA 9.

### QA 9 triage and Build 9, 2026-12-17

[QA 9](qa-009.md) matched the Build 8 target before and after. On Windows: Release build, format verification, 316 .NET tests, 594 UI tests, Edge 247 passed with 53 optional skips, and WebKit 56 passed with five optional skips in the five mascot and layout specs. QA verified ANALYSIS-082 to 085 and QA-096. Feet and lantern touch the rail within 0.01 px at scale factors 1, 1.25 and 1.5. The moves never showed two raccoons or a stuck state. The icon is in the program file and the published folder. QA confirmed the five covered pictures. The title bar and taskbar, a real loss of focus, and macOS were not tested.

- QA-116: fix before the next picture round.
- QA-117: taken along. He keeps the pose he had while he leaves.
- QA-118: duplicate of ANALYSIS-107. Seeked frames show the raised ear, so the drawing is right.
- QA-119: duplicate of ANALYSIS-103.
- QA-120: the theme preview test failed 2 of 20 times on `aacae86` too. Deferred to task 5.1.

Build 9 takes the fixes of both reports in one round. QA 10 and Analysis 8 recheck them.

### Build 9 handoff

The PM confirmed `head=aacae86 baseline=aacae86 files=50 diff=dd851c80dba7 untracked=15/36c002d0a4c1`, which includes the PM's roadmap note about the night. The developer reports on Windows: Release build, 594 UI tests, Edge 247 passed with 53 optional skips, WebKit 40 passed with four skips in the mascot, layout and sidebar specs, and format verification. Removing the guard made the calm mode unit test fail, and restoring it made it pass. No .NET file changed. The PM looked at the leaving steam at 100 to 550 ms and at the problem view: he keeps his pose, the steam fades out, and the path is masked. QA 10 and Analysis 8 recheck the findings.

### Analysis 8

[Analysis 8](analysis-008.md) matched the Build 9 target before and after and returned its report as text, which the PM saved unchanged. It verified ANALYSIS-103, 105 and 108. Removing either condition of the gesture guard made the unit test fail. The move held in 15,000 random steps, and the held pose exists only while leaving. ANALYSIS-121: one word in the notes, taken along with the documentation task 5.2.

### QA 10

[QA 10](qa-010.md) matched the Build 9 target before and after and verified ANALYSIS-101, 104, QA-116 and QA-117 in Edge with no new finding. The notice keeps both parts after a return, the steam is gone when each phase ends, he keeps his pose while leaving and naps only after arriving, and the problem pictures cover the folder path. Release build with 0 warnings, 594 interface tests, the full Edge suite (247 passed, 53 skipped) and the WebKit mascot, layout and sidebar tests (40 passed, 4 skipped) passed. The .NET suite and format were not run, because no .NET file changed since QA 9. The PM looked at the four pictures and checked the address that QA flagged at `qa-002.md:34`: it is the test address `sam@example.test`. Phase 4 has no open blocking finding; ANALYSIS-121 goes with task 5.2.

### Build 10

Build 10 updated the architecture notes (task 5.2, ANALYSIS-121, the pose order, the overlay, command panel, actions and menus) and recorded the packaged size: +135,126 bytes (0.12%) against `aacae86` with `scripts/build.ps1`, mostly the icon and the interface bundle. QA-120: after the reload the test waited for a color that the startup style gives before the app runs, then pressed Ctrl+P before the tab bar listened. The test now waits for the Commands button; no product change. The failure was not reproduced before the fix (20 of 20 passed twice), and a probe showed the lost key in 6 of 6 presses made right after a reload. Handed off at `head=aaaeca6 baseline=aaaeca6 files=3 diff=e102ee07d1a6 untracked=0/e3b0c44298fc`, which includes the PM's roadmap edit; confirmed by the PM.

### Analysis 9

[Analysis 9](analysis-009.md) matched the target before and after and returned its report as text, which the PM saved unchanged. It verified ANALYSIS-121 and found no drift or dead code across the four phases beyond two style lines. It measured the interface at five commits: startup 535.37 → 716.49 kB over the step, most of it phase 3's menu and overlay, which design decision 5 chose; it recommends recording that, not changing it. Triage: ANALYSIS-131 blocks, because task 5.2 asks for the size of the step and not only of phase 4; 132 and 134 are taken along in Build 11, which waits until QA 11 has finished on the current target. The PM corrected the four sentences of ANALYSIS-133 in `design.md` itself, because it is a planning file; the Build 11 recheck verifies them. ANALYSIS-089 is now due: the store is at the limit of 15 features, so step 6's design decision 6 tells its developer how to stay within it.

### QA 11

[QA 11](qa-011.md) matched the target before and after. Task 5.1 passed: Release build with 0 warnings, format, .NET 316, interface 594, Edge 247 passed and 53 skipped, WebKit for Windows 161 passed and 12 skipped in the 13 spec files of this change, and a scenario-to-evidence map that leaves no scenario without evidence. QA-120 passed 20 of 20 in WebKit. The package folder matched the notes exactly. Task 5.3 was only partly possible: the Windows session was locked, so no real keyboard or mouse input reached the window. Through UI Automation and window capture QA verified the theme after a restart, the close question, the steam moves, the nap, the lantern and the icon in the title bar, the taskbar and Explorer; the PM looked at the pictures. Not possible and moved into the user's trial: Ctrl+P without printing, right click on a commit, branch and file, Shift+F10, Ctrl+W and middle click, Tab inside dialogs, and the icon in Alt+Tab. QA-146 is taken along in Build 11; QA-147 is dismissed.

### Build 11

Build 11 measured the package at `e3f8e2a` with `scripts/build.ps1`: the step adds 1,627,606 bytes to the folder (1.43%) and 358,904 to the zip (0.70%), mostly the interface embedded in the server DLL (+1,527,808), plus the icon. Startup on the current tree is 716,477 bytes. ANALYSIS-132 removed the old workaround. ANALYSIS-134: the tab bar's margin was still used by the close button, so the rule was split instead of deleted; a probe found the same button boxes and the same menu outline before and after. QA-146: the assertion now runs after highlighting has proven itself, and it failed when pointed at a highlighted file. Handed off at `head=aaaeca6 baseline=aaaeca6 files=7 diff=f6944ce383d6 untracked=0/e3b0c44298fc`, confirmed by the PM.

### Analysis 10

[Analysis 10](analysis-010.md) matched the target before and after and returned its report as text, which the PM saved unchanged. It verified ANALYSIS-132, 133 (the PM's design corrections) and 134; the tab bar split was right, because the close button still uses the margin. ANALYSIS-131: the baseline, the table and the startup bytes are right, but the transfer estimate should read 165.17 kB, and the sentence that explains the growth counts the startup bundle twice and states the icon's cost as "64 kB twice over" (it is about 96 kB in three copies). Build 12 corrects the two sentences after QA 12 has finished on the current target.

### QA 12

[QA 12](qa-012.md) matched the target before and after and verified QA-146: forcing a theme color on an unknown language made only the new assertion fail. The tab bar's buttons measured the same as at `aaaeca6` in both schemes, and the mascot keeps its outline. Release build, format, 594 interface tests, the full Edge suite (247 passed, 53 skipped) and four spec files in WebKit for Windows (66 passed, 1 skipped) passed. No new finding.

### QA 13

[QA 13](qa-013.md), a docs-tier review, matched the target before and after and verified ANALYSIS-131: a fresh build prints 165.17 kB, and the rewritten sentence agrees with the table. The hygiene search over the 25 files to commit found only known harmless patterns. No new finding.

## Completion assessment

Phase 5, the PM's part, is done on 2026-12-18 at `head=aaaeca6 baseline=aaaeca6 files=7 diff=3c541d80ebb1 untracked=0/e3b0c44298fc`. No finding is open except the deferred ones. Tasks 5.1 and 5.2 are complete. Task 5.3 is done as far as automation could reach a locked session; the real-input checks listed in the handoff go to the user's trial. Task 5.4, the merge into the local `main` and the roadmap result, waits for the user's trial and approval (gate B). Not verified: macOS (WebKit for Windows is not a Mac check) and real keyboard and mouse input in the native window.
