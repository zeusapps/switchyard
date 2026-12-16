# Findings for review-markdown-diffs

## Current orchestrator

- Claude Code 2.1.348, session dc57a3fc-04ab-40c4-8546-f60575a003b0
- Since 2026-12-16 08:25 UTC, taken over after the user asked to finish the change. The previous session had ended during QA 13, which left no report, and no other session or agent was running.
- Previous owner Claude Code 2.1.347, session bf1a401c-0748-46dc-bc62-cabff7f29b81, from 2026-12-15 16:44 UTC, taken over after the user said to carry on. The previous session had ended during Analysis 11, and no other session or agent was running.
- Previous owner Claude Code 2.1.347, session 7ded8109-bffe-4e10-81e5-a4777feac775, from 2026-12-15 08:35 UTC, taken over from the [handoff](handoff-2026-12-15.md) after the user said to continue. Paused on 2026-12-15 at the usage limit during Build 18, with a [second handoff](handoff-2026-12-15-b.md), and resumed by the same session.
- Before that Claude Code 2.1.347, session bda942d7-39be-4fe6-a680-f844c61e59b4, from 2026-12-14 21:12 UTC, released at the user's request at the end of the day after Build 14. Before that Codex CLI 0.177.4, session 01a274d3-0822-7be2-a091-732476a75827, paused and released at 20:53 UTC by user request. Before that 01a273f4-6e2b-7140-a094-03a1ddeb2821, stopped at the usage limit.

## Assignments and reservations

All implementation identities use baseline `810fe9d73612a3149a60aa317ba9f7698195568c` and paths `docs scripts src tests ui`. The initial tree matched the baseline in these paths. The combined milestone covers the preference, document model, reader and acceptance checks together because the browser exercises all three layers.

| Assignment | Role | Client / model | Override | Tasks and target | Report or evidence | Reserved IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer, integration | Codex gpt-6-luna | Role default | 1.1–1.3, dependencies, worker and reader, 4.2 checks, baseline | Developer handoff | None | Interrupted |
| Build 2 | Developer, model | Codex gpt-6-luna | Role default | 2.1–2.5 model and unit tests, initial preview file digest 945847e88884 | Developer handoff | None | Interrupted |
| Build 3 | Developer, browser | Codex gpt-6-luna | Role default | 3.1–3.5 browser cases and 4.1, initial diff a31d6a0ac897 | Developer handoff | None | Interrupted |
| Build 4 | Developer, model | Codex gpt-6-luna | Role default | 2.1–2.5 preview model and unit tests, resume target | 24 model tests and 10 source word tests passed, two-file identity `untracked=2/ba279fbbedd1` | None | Handed off |
| Build 5 | Developer, integration | Codex gpt-6-luna | Role default | 1.1–3.5 integration, 4.2 checks, resume target | Developer handoff | None | Handed off, refresh failure ANALYSIS-005 |
| Build 6 | Developer, browser | Codex gpt-6-luna | Role default | 3.1–3.5 browser tests and 4.1 measurements, resume target | Developer handoff | None | Handed off |
| QA 1 | QA | Codex gpt-6-luna | Role default | 1.1–4.2, combined milestone | [QA report](qa-001.md), screenshots `qa-001-markdown-{light,dark}-{normal,narrow}.png`, `qa-001-window.png` | QA-001–020 | Received |
| Analysis 1 | Code analyzer | Codex gpt-6.1-sol high | Role default | 1.1–4.2, combined milestone | [Analysis](analysis-001.md) | ANALYSIS-001–020 | Received |
| Build 7 | Developer, model | Codex gpt-6-luna | Role default | ANALYSIS-001–004, round 1, model and tests only | Handoff | None | Handed off |
| Build 8 | Developer, integration | Codex gpt-6-luna | Role default | ANALYSIS-005, PM-001, round 1, source and Markdown view and regression | Handoff | None | Handed off |
| QA 2 | QA | Codex gpt-6-luna | Role default | PM-001, ANALYSIS-005, regression and completion | Report number 002 retired, screenshots `qa-002-markdown-{light,dark}-{normal,narrow}.png`, `qa-002-window.png` | QA-021–040 | Interrupted, screenshots retained |
| Analysis 2 | Code analyzer | Codex gpt-6.1-sol high | Role default | ANALYSIS-001–005, regression and completion | [Analysis](analysis-002.md) | ANALYSIS-021–040 | Received |
| Build 9 | Developer, model | Codex gpt-6-luna | Role default | PM-002 round 1, model and regression tests | Handoff | None | Handed off |
| Build 10 | Developer, integration | Codex gpt-6-luna | Role default | PM-002 browser regression and final checks | Handoff | None | Handed off |
| QA 3 | QA | Codex gpt-6-luna | Role default | PM-001, PM-002, ANALYSIS-001–005 and full final assessment | [QA report](qa-003.md), screenshots `qa-003-markdown-{light,dark}-{normal,narrow}.png`, `qa-003-window.png` | QA-041–060 | Received |
| Analysis 3 | Code analyzer | Codex gpt-6.1-sol high | Role default | PM-002 and final assessment | [Analysis](analysis-003.md) | ANALYSIS-041–060 | Received |
| Build 11 | Developer, integration | Codex gpt-6-luna | Role default | PM-003 and PM-004 round 1, code block width, change highlighting and browser regressions | Developer handoff | None | Checks passed |
| QA 4 | QA | Codex gpt-6-luna | Role default | PM-003, PM-004 and completion | [QA report](qa-004.md), screenshots `qa-004-{wide,mixed,narrow}-{light,dark}.png` | QA-061–080 | Passed |
| Analysis 4 | Code analyzer | Codex gpt-6.1-sol high | Role default | PM-003, PM-004 and completion | [Analysis](analysis-004.md) | ANALYSIS-061–080 | Passed |
| Build 12 | Developer, integration | Codex gpt-6-luna | Role default | PM-005–007 round 1, rendered Markdown presentation and overview | Developer handoff | None | Stopped, partial edit carried into Build 13 |
| Build 13 | Developer, integration | Claude Code claude-sonnet-5-5 | Role default | PM-005–007, PM-009 and PM-010 round 1, tasks 2.3, 3.2, 3.3 and 4.2 checks, from the Build 12 partial edit | Developer handoff | None | Handed off |
| QA 5 | QA | Claude Code claude-sonnet-5-5 | Role default | PM-005–007, PM-009, PM-010 and completion | [QA report](qa-005.md), screenshots `qa-005-{table,mixed,added,narrow,lists,rewrite}-{light,dark}.png` | QA-081–100 | Received |
| Analysis 5 | Code analyzer | Claude Code claude-opus-5-5 | Role default | PM-005–007, PM-009, PM-010 and completion | [Analysis](analysis-005.md), saved by PM after a refused write | ANALYSIS-081–100 | Received |
| Build 14 | Developer, integration | Claude Code claude-sonnet-5-5, continued Build 13 session | Role default | ANALYSIS-081–085, ANALYSIS-090, QA-081, QA-083, PM-011, PM-012 round 1 | Developer handoff | None | Handed off |
| QA 6 | QA | Claude Code claude-sonnet-5-5 | Role default | Build 14 fix recheck and completion | [QA report](qa-006.md), screenshots `qa-006-{mixed,lists,rewrite,table}-{light,dark}.png` | QA-101–120 | Received |
| Analysis 6 | Code analyzer | Claude Code claude-opus-5-5 | Role default | Build 14 fix recheck and completion | [Analysis](analysis-006.md) | ANALYSIS-101–120 | Received |
| Build 15 | Developer, integration | Claude Code claude-sonnet-5-5 | Role default | ANALYSIS-101–104 and QA-103 and PM-013 round 1, ANALYSIS-082, ANALYSIS-084, PM-010 and PM-011 round 2 | Developer handoff | None | Handed off |
| QA 7 | QA | Claude Code claude-sonnet-5-5 | Role default | Build 15 recheck and completion | [QA report](qa-007.md), screenshots `qa-007-{lists,rewrite,table}-{light,dark}.png` | QA-121–140 | Received |
| Analysis 7 | Code analyzer | Claude Code claude-opus-5-5 | Role default | Build 15 pairing recheck | [Analysis](analysis-007.md) | ANALYSIS-121–140 | Received |
| Build 16 | Developer, integration | Claude Code claude-sonnet-5-5, continued Build 15 session | Role default | ANALYSIS-121 and ANALYSIS-122 round 1, ANALYSIS-104 and QA-103 round 2, PM-010 and ANALYSIS-082 round 3 | Developer handoff | None | Handed off |
| QA 8 | QA | Claude Code claude-sonnet-5-5 | Role default | Build 16 recheck and completion | [QA report](qa-008.md), screenshots `qa-008-{lists,rewrite}-{light,dark}.png` | QA-141–160 | Received |
| Analysis 8 | Code analyzer | Claude Code claude-opus-5-5 | Role default | Build 16 recheck | [Analysis](analysis-008.md) | ANALYSIS-141–160 | Received |
| Build 17 | Developer, integration | Claude Code claude-sonnet-5-5, continued Build 16 session | Role default | ANALYSIS-142 round 1 | Developer handoff | None | Handed off |
| Analysis 9 | Code analyzer | Claude Code claude-opus-5-5, continued Analysis 8 session | Role default | ANALYSIS-142 recheck, fix tier | [Analysis](analysis-009.md) | ANALYSIS-161–170 | Passed |
| Build 18 | Developer, integration | Claude Code claude-sonnet-5-5 | Role default | PM-014 and PM-015 round 1, tasks 3.2 and 3.3 | Developer handoff | None | Handed off |
| QA 9 | QA | Claude Code claude-sonnet-5-5 | Role default | PM-014 and PM-015 recheck, fix tier | [QA report](qa-009.md), screenshots `qa-009-signs-{light,dark}.png`, `qa-009-navigation.png` | QA-161–170 | Received |
| Build 19 | Developer, integration | Claude Code claude-sonnet-5-5 | Role default | QA-104, QA-142 and PM-016 round 1, tasks 2.3 and 2.4 | Developer handoff | None | Handed off |
| QA 10 | QA | Claude Code claude-sonnet-5-5 | Role default | QA-104, QA-142 and PM-016 recheck, and completion | [QA report](qa-010.md), screenshots `qa-010-{notes,numbers}-{light,dark}.png`, `qa-010-window.png` | QA-171–180 | Received |
| Analysis 10 | Code analyzer | Claude Code claude-opus-5-5 | Role default | Build 19 model and view, completion | [Analysis](analysis-010.md) | ANALYSIS-171–180 | Received |
| Build 20 | Developer, integration | Claude Code claude-sonnet-5-5, continued Build 19 session | Role default | ANALYSIS-171–177 round 1 | Developer handoff | None | Handed off, follow-up checked by the PM |
| Analysis 11 | Code analyzer | Claude Code claude-opus-5-5, new session after the first run was interrupted without a report | Role default | ANALYSIS-171–177 recheck and regression | [Analysis](analysis-011.md) | ANALYSIS-181–190 | Received |
| QA 11 | QA | Claude Code claude-sonnet-5-5 | Role default | Functional recheck of ANALYSIS-171–177, the excerpt gap, full suites and completion | [QA report](qa-011.md), screenshots `qa-011-fixes-{light,dark}.png`, `qa-011-window.png` | QA-181–190 | Received |
| Build 21 | Developer, integration | Claude Code claude-sonnet-5-5 | Role default | ANALYSIS-181 and 183 round 1, ANALYSIS-182 cases 1 and 2, PM-017–019, WebKit diagnosis | Developer handoff | None | Handed off |
| Analysis 12 | Code analyzer | Claude Code claude-opus-5-5, continued Analysis 11 session | Role default | ANALYSIS-181–183 and PM-017–021 recheck | [Analysis](analysis-012.md) | ANALYSIS-191–200 | Received |
| QA 12 | QA | Claude Code claude-sonnet-5-5, continued QA 11 session | Role default | Functional check of Build 21, full suites, hygiene and completion | [QA report](qa-012.md), screenshots `qa-012-fixes-{light,dark}.png`, `qa-012-window.png` | QA-191–200 | Received |
| Analysis 13 | Code analyzer | Claude Code claude-opus-5-5, continued Analysis 12 session | Role default | ANALYSIS-191 recheck, fix tier | [Analysis](analysis-013.md) | ANALYSIS-201–205 | Received |
| Build 22 | Developer, browser | Claude Code claude-sonnet-5-5, continued Build 21 session | Role default | CI-001 round 1, test only | Developer handoff | None | Handed off |
| QA 13 | QA | Claude Code claude-sonnet-5-5, continued QA 12 session | Role default | CI-001, light test-only review | None | None used | Interrupted |
| QA 14 | QA | Claude Code, new session | Role default | CI-001, light test-only review, replaces QA 13 | [QA report](qa-014.md) | QA-211–215 | Received |
| Build 23 | Developer, browser | Claude Code, new session | Role default | CI-002 round 1, test only | Developer handoff | None | Handed off |
| QA 15 | QA | Claude Code, continued QA 14 session | Role default | CI-002, light test-only review | [QA report](qa-015.md) | QA-221–225 | Received |
| Build 24 | Developer, browser | Claude Code, continued Build 23 session | Role default | QA-221, one wait, test only | Developer handoff | None | Handed off |
| QA 16 | QA | Claude Code, continued QA 15 session | Role default | QA-221 recheck, light | [QA report](qa-016.md) | QA-231–235 | Received |

Build 1 handed off the model prototype to Build 2 and retains the worker and store. Build 3 owns browser cases except the existing preference fixture in `app.ts`, measurement scripts and architecture notes. No implementation file has concurrent owners.

Resume target for builds 4–6 is `head=810fe9d baseline=810fe9d files=26 diff=9f3de4e70815 untracked=8/74eff69bc170` over the same paths. Build 4 owns the two model files, Build 6 the Markdown browser spec, measurement scripts and architecture notes. Build 5 owns the remaining implementation files and the release build.

Builds 5 and 6 were resumed after an interruption at `head=810fe9d baseline=810fe9d files=32 diff=4c15fc2d21fa untracked=13/64f744717904`. After the Build 4 handoff, Build 5 can switch the model to the shared preview limits. The 270-test Windows interface run included preference persistence, recovery, independent tab selection, eligibility, filter selection, cancellation and blank line reconstruction. The worker stayed lazy in the subsequent release build.

Build 4 resumed on its two files at `head=810fe9d baseline=810fe9d files=2 diff=e3b0c44298fc untracked=2/3e4e1095e6a5` after shared limit imports landed. Formatting-only changes must preserve visible text and reveal the actual source differences. The PM identified a generic message that replaced the paragraph during the pre-review check.

The follow-up passed with visible wording and concise markup excerpts. The rebuilt Release passed all 20 targeted Markdown browser tests on Windows Edge. The comparison test follows the existing image comparison behavior, reopening the same file after changing direction or selecting the merge base.

QA 1 and Analysis 1 target `head=810fe9d baseline=810fe9d files=32 diff=b8f2f06ccaf4 untracked=13/7b5b3b199b9c` across `docs scripts src tests ui`. The final integration run passed 311 .NET tests, 276 interface tests, formatting and the Release build. The full browser run passed 174 tests and failed only the ordinary diff refresh case. Eighteen screenshot probes and two measurement probes were skipped because their opt-in settings were absent. The baseline and current package lock audits reported the same 14 moderate and two high advisories.

The two reviewers saw four temporary screenshot files under an unintended UI output path, and the PM also saw two disposable capture files. QA cleared those temporary paths. All implementation hashes returned to the original target before the final comparison.

## Summary

| ID | Source | Task | Severity | Blocking decision | Status | Owner | Verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 2.2 | warning | Yes | verified | PM | [Analysis 2](analysis-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 2.2, 3.3 | warning | Yes | verified | PM | [Analysis 2](analysis-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 2.4 | warning | Yes | verified | PM | [Analysis 2](analysis-002.md) |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 2.2 | warning | Yes | verified | PM | [Analysis 2](analysis-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 3.4, 4.2 | warning | Yes | verified | PM | [Analysis 2](analysis-002.md) |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 2.3 | suggestion | No | deferred | PM | Revisit when changing word alignment |
| PM-001 | [Light capture](../screenshots/qa-001-markdown-light-normal.png) | 2.4, 3.2 | warning | Yes | verified | PM | [Analysis 2](analysis-002.md) |
| PM-002 | [Dark capture](../screenshots/qa-002-markdown-dark-normal.png) | 2.2, 2.4, 3.2 | warning | Yes | verified | PM | [Analysis 3](analysis-003.md) |
| PM-003 | Windows trial on `b7b0b18` | 3.2, 4.2 | warning | Yes | verified | PM | [QA 4](qa-004.md) and [Analysis 4](analysis-004.md) |
| PM-004 | Windows trial on `b7b0b18` | 3.2, 4.2 | warning | Yes | verified | PM | [QA 4](qa-004.md) and [Analysis 4](analysis-004.md) |
| PM-005 | Windows trial on `3eb2b87` | 3.2 | warning | Yes | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| PM-006 | Windows trial on `3eb2b87` | 3.3 | warning | Yes | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| PM-007 | Windows trial on `3eb2b87` | 3.2 | warning | Yes | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| PM-008 | Windows trial on `3eb2b87` | 3.2, 3.3 | warning | No | dismissed | PM | User confirmed the active selection |
| PM-009 | Windows trial on `3eb2b87` | 3.2 | warning | Yes | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| PM-010 | Windows trial on `3eb2b87` | 2.3, 3.2 | warning | Yes | verified | PM | [QA 8](qa-008.md), [Analysis 8](analysis-008.md) |
| QA-081 | [QA 5](qa-005.md) | 3.2 | suggestion | Yes, within PM-007 | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| QA-082 | [QA 5](qa-005.md) | 2.2, 3.2 | suggestion | Duplicate of ANALYSIS-083 | duplicate | PM | ANALYSIS-083 |
| QA-083 | [QA 5](qa-005.md) | 3.3 | suggestion | Yes, narrow regression from PM-005 | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| QA-084 | [QA 5](qa-005.md) | Spec | suggestion | No | verified | PM | Spec wording corrected by PM |
| PM-011 | [Mixed capture](../screenshots/qa-005-mixed-light.png) | 2.2, 2.4 | warning | Yes, smallest meaningful unit | verified | PM | [QA 7](qa-007.md), [Analysis 7](analysis-007.md) |
| PM-012 | [Mixed capture](../screenshots/qa-005-mixed-light.png) | 3.2 | warning | Yes, PM-005 readability | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| PM-013 | Build 15 handoff, confirmed by PM in the pairing code | 2.2, 2.4 | warning | Yes, unchanged context once and smallest changed unit | verified | PM | [QA 7](qa-007.md), [Analysis 7](analysis-007.md) |
| PM-014 | Third Windows trial on `821accd` | 3.2 | warning | Yes | verified | PM | [QA 9](qa-009.md) |
| PM-015 | Third Windows trial on `821accd` | 3.3 | critical | Yes, change navigation does not work | verified | PM | [QA 9](qa-009.md) |
| PM-016 | PM review of Build 19 | 2.4, 3.2 | warning | Yes, the new numbers must be true | verified | PM | [QA 10](qa-010.md) |
| ANALYSIS-081 | [Analysis 5](analysis-005.md) | 2.2, 2.3, 3.3 | warning | Yes, regression | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| ANALYSIS-082 | [Analysis 5](analysis-005.md) | 2.2, 2.3 | warning | Yes, unchanged context once | verified | PM | [QA 8](qa-008.md), [Analysis 8](analysis-008.md) |
| ANALYSIS-083 | [Analysis 5](analysis-005.md) | 2.2, 2.4, 3.2 | warning | Yes, unchanged context once and nested task state | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| ANALYSIS-084 | [Analysis 5](analysis-005.md) | 2.3, 3.3 | warning | Yes, single stop required | verified | PM | [QA 7](qa-007.md), [Analysis 7](analysis-007.md) |
| ANALYSIS-085 | [Analysis 5](analysis-005.md) | 3.2 | warning | Yes, PM-007 rule | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| ANALYSIS-086 | [Analysis 5](analysis-005.md) | 3.3 | suggestion | No | deferred | PM | Follow-up |
| ANALYSIS-087 | [Analysis 5](analysis-005.md) | 3.2, 3.3 | suggestion | No | deferred | PM | Follow-up |
| ANALYSIS-088 | [Analysis 5](analysis-005.md) | 2.5, 4.1 | suggestion | No | deferred | PM | Follow-up |
| ANALYSIS-089 | [Analysis 5](analysis-005.md) | 2.3 | suggestion | No | deferred | PM | Follow-up |
| ANALYSIS-090 | [Analysis 5](analysis-005.md) | 2.3 | warning | Yes, never silently omit a change | verified | PM | [QA 6](qa-006.md), [Analysis 6](analysis-006.md) |
| ANALYSIS-101 | [Analysis 6](analysis-006.md) | 2.2, 2.4 | critical | Yes, invented task changes and duplicated context | verified | PM | [QA 7](qa-007.md), [Analysis 7](analysis-007.md) |
| ANALYSIS-102 | [Analysis 6](analysis-006.md) | 2.2, 2.4 | warning | Yes, removed passages in place | verified | PM | [QA 7](qa-007.md), [Analysis 7](analysis-007.md) |
| ANALYSIS-103 | [Analysis 6](analysis-006.md) | 2.2, 2.3, 3.3 | warning | Yes, remaining part of ANALYSIS-084 | verified | PM | [QA 7](qa-007.md), [Analysis 7](analysis-007.md) |
| ANALYSIS-104 | [Analysis 6](analysis-006.md) | 2.3, 2.4 | warning | Yes, changed destination must be shown | verified | PM | [QA 8](qa-008.md), [Analysis 8](analysis-008.md) |
| ANALYSIS-105 | [Analysis 6](analysis-006.md) | 2.3 | suggestion | No | deferred | PM | Next change to the rendered model |
| ANALYSIS-106 | [Analysis 6](analysis-006.md) | 2.3, 2.4 | suggestion | No | deferred | PM | Next change to the rendered model |
| ANALYSIS-107 | [Analysis 6](analysis-006.md) | 2.2, 2.5 | suggestion | No | deferred | PM | Next change to the rendered model |
| ANALYSIS-108 | [Analysis 6](analysis-006.md) | 2.2, 2.3, 3.2 | suggestion | No | deferred | PM | Next change to the rendered model |
| ANALYSIS-109 | [Analysis 6](analysis-006.md) | 2.3, 2.4, 3.2 | suggestion | No | deferred | PM | Next change to the rendered model |
| ANALYSIS-121 | [Analysis 7](analysis-007.md) | 2.2, 2.4, 3.3 | warning | Yes, unaffected siblings unmarked | verified | PM | [QA 8](qa-008.md), [Analysis 8](analysis-008.md) |
| ANALYSIS-122 | [Analysis 7](analysis-007.md) | 2.2 | warning | Yes, removed passages in place | verified | PM | [QA 8](qa-008.md), [Analysis 8](analysis-008.md), side effect in ANALYSIS-142 |
| ANALYSIS-141 | [Analysis 8](analysis-008.md) | 2.2, 2.4 | warning | Before merge, not for the trial build | deferred | PM | Accepted by the user, next change to the rendered model |
| ANALYSIS-142 | [Analysis 8](analysis-008.md) | 2.2 | warning | Yes, removed passages in place | verified | PM | [Analysis 9](analysis-009.md) |
| ANALYSIS-171 | [Analysis 10](analysis-010.md) | 2.3, 2.4 | critical | Yes | verified | PM | [Analysis 11](analysis-011.md), remainder ANALYSIS-181 and 182 |
| ANALYSIS-172 | [Analysis 10](analysis-010.md) | 2.4 | critical | Yes | verified | PM | [Analysis 11](analysis-011.md), rare remainder ANALYSIS-182 |
| ANALYSIS-173 | [Analysis 10](analysis-010.md) | 2.3 | warning | Yes | verified | PM | [Analysis 11](analysis-011.md) |
| ANALYSIS-174 | [Analysis 10](analysis-010.md) | 2.3, 2.4 | warning | Yes | verified | PM | [Analysis 11](analysis-011.md) |
| ANALYSIS-175 | [Analysis 10](analysis-010.md) | 2.4, 3.2 | warning | No, fixed in the same round | verified | PM | [Analysis 11](analysis-011.md) |
| ANALYSIS-176 | [Analysis 10](analysis-010.md) | 2.3 | warning | No, fixed in the same round | verified | PM | [Analysis 11](analysis-011.md), code blocks in ANALYSIS-183 |
| ANALYSIS-177 | [Analysis 10](analysis-010.md) | 2.3 | suggestion | No, fixed in the same round | verified | PM | [Analysis 11](analysis-011.md) |
| ANALYSIS-178 | [Analysis 10](analysis-010.md) | 2.2, 2.5 | suggestion | No | deferred | PM | Next change to the rendered model |
| ANALYSIS-181 | [Analysis 11](analysis-011.md) | 2.3, 2.4 | critical | Yes | verified | PM | [Analysis 12](analysis-012.md) |
| ANALYSIS-182 | [Analysis 11](analysis-011.md) | 2.3, 2.4 | warning | No, cases 1 and 2 fixed with ANALYSIS-181 | verified | PM | [Analysis 12](analysis-012.md), cases 3 and 4 are a known limitation, rare remainder ANALYSIS-193 |
| ANALYSIS-183 | [Analysis 11](analysis-011.md) | 2.3, 2.4 | critical | Yes | verified | PM | [Analysis 12](analysis-012.md) |
| ANALYSIS-191 | [Analysis 12](analysis-012.md) | 2.3 | warning | Yes, remainder of PM-018 | verified | PM | [Analysis 13](analysis-013.md), rare remainder for the next change to the rendered model |
| ANALYSIS-192 | [Analysis 12](analysis-012.md) | 2.3, 2.4 | warning | Yes, scenario Renumbered list | deferred | PM | Accepted by the user for this merge, next change `pair-renumbered-list-items` |
| ANALYSIS-193 | [Analysis 12](analysis-012.md) | 2.3 | warning | No, rare path | dismissed | PM | Known limitation, named in the architecture note |
| ANALYSIS-194 | [Analysis 12](analysis-012.md) | 3.3 | suggestion | No | verified | PM | Corrected in design decision 4 |
| ANALYSIS-195 | [Analysis 12](analysis-012.md) | 2.3 | suggestion | No | deferred | PM | Next change to the rendered model |
| ANALYSIS-201 | [Analysis 13](analysis-013.md) | 2.3 | suggestion | No | deferred | PM | Next change to the rendered model |
| PM-017 | [QA 11](qa-011.md) observation | 2.3, 2.4 | warning | Yes, Spacing only | verified | PM | [Analysis 12](analysis-012.md) |
| PM-018 | PM review of Build 21 captures | 2.3 | warning | Yes, explained changes | verified | PM | [Analysis 12](analysis-012.md), lists and quotes in ANALYSIS-191 |
| PM-019 | PM review of Build 21 captures | 2.4, 3.2 | warning | Yes, code with indentation intact | verified | PM | [Analysis 12](analysis-012.md) |
| PM-020 | Build 21 WebKit diagnosis | 3.3 | warning | Yes, next and previous by keyboard | verified | PM | [Analysis 12](analysis-012.md) and WebKit on Windows, Validate on macOS outstanding |
| PM-021 | Build 21 WebKit diagnosis | 3.3 | warning | Yes, keyboard use | verified | PM | [Analysis 12](analysis-012.md) and WebKit on Windows, Validate on macOS outstanding |
| CI-001 | Validate 49636257552 | 3.2, 4.3 | warning | Yes, Validate must pass | verified | Build 22 | [QA 14](qa-014.md) and macOS in Validate 49754824667 |
| CI-002 | Validate 49754824667 | 4.3 | warning | Yes, Validate must pass | verified | PM | [QA 15](qa-015.md), [QA 16](qa-016.md) and Windows in Validate 49775866066 |
| QA-221 | [QA 15](qa-015.md) | 4.3 | suggestion | Yes, part of CI-002 | verified | PM | [QA 16](qa-016.md) |
| QA-001 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Baseline and category check |
| QA-002 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Baseline and category check |
| QA-003 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Baseline and category check |
| QA-004 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Baseline and category check |
| QA-005 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Word context check |
| QA-006 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Word context check |
| QA-101 | [QA 6](qa-006.md) | 2.2, 2.4 | warning | Yes, same cause as ANALYSIS-101 | duplicate | PM | ANALYSIS-101 |
| QA-102 | [QA 6](qa-006.md) | 2.3, 3.2 | suggestion | No | deferred | PM | Next change to the rendered model |
| QA-103 | [QA 6](qa-006.md) | 2.3 | warning, raised from suggestion by PM | Yes, unchanged words appear once | verified | PM | [QA 8](qa-008.md), [Analysis 8](analysis-008.md) |
| QA-104 | [QA 6](qa-006.md) | 2.3, 2.4 | suggestion | No | verified | PM | [QA 10](qa-010.md), side effects ANALYSIS-171 to 173 |
| QA-121 | [QA 7](qa-007.md) | 2.2, 2.4, 3.3 | warning | Yes, same cause as ANALYSIS-121 | duplicate | PM | ANALYSIS-121 |
| QA-141 | [QA 8](qa-008.md) | 2.2, 2.4 | warning | No for the trial build | duplicate | PM | ANALYSIS-141 |
| QA-142 | [QA 8](qa-008.md) | 2.3, 2.4 | warning | No for the trial build | verified | PM | [QA 10](qa-010.md) |
| QA-161 | [QA 9](qa-009.md) | 3.2 | warning | No for the trial build | deferred | PM | Accepted by the user, next change to the rendered model |
| QA-171 | [QA 10](qa-010.md) | 2.3 | warning | Yes | duplicate | PM | ANALYSIS-173 |

## Finding details and history

2026-12-14. Analysis 1 reported the following issues against the combined milestone. The first five violate the required reading behavior. The final suggestion can wait until the alignment code changes next.

- ANALYSIS-001. Removal at the end moved to the beginning after a new opening paragraph.
- ANALYSIS-002. One paragraph with edits in separate Git ranges became two stops.
- ANALYSIS-003. A nested task gave its parent a checkbox.
- ANALYSIS-004. An inserted paragraph was labeled Changed.
- ANALYSIS-005. Ordinary Source lost the top line on a working tree refresh.
- ANALYSIS-006. Redundant alignment helpers and conditions.
- PM-001. The first line of fenced code is offset by template indentation even for flush-left source. The screenshot and the preformatted template show the added spacing. Preserve literal indentation in the displayed code, including the first line.

On 2026-12-14 Builds 7 and 8 take the first fix round at the reviewed target `head=810fe9d baseline=810fe9d files=32 diff=b8f2f06ccaf4 untracked=13/7b5b3b199b9c`. The verification criteria are the real Git examples in Analysis 1, the failing ordinary Source refresh scenario and visible code indentation. Keep the existing word matching limits, ambiguity fallback, layout controls and stale response guards.

Build 7 supplied the four model regressions. Its two files had identity `untracked=2/89022d8cdb8e`. All 38 model and source word checks passed. QA 1 separately recorded the same full-suite refresh failure as ANALYSIS-005. The PM reviewed the real Windows window and both themes, including narrow table and list layout. The earlier scenario map remains useful for unchanged functionality, with the six corrections and related regression tests requiring new evidence.

### Hygiene triage on 2026-12-14

- QA-001, QA-002 and QA-004 matched the standard loopback address in architecture and roadmap diagrams and descriptions. All three lines are byte-for-byte unchanged from the baseline text and do not identify a machine.
- QA-003 matched a documented query parameter followed by a placeholder on an unchanged architecture line. No credential appears there.
- QA-005 and QA-006 matched the end of an ordinary English word in hyphenated phrases on lines 104 and 153 of Analysis 1. Neither occurrence is a key. The PM verified both contexts. No redaction was needed.
- The PM dismissed each false positive and requested an independent final hygiene check over the current files, including all new reports and screenshots.

Build 8 restored ordinary Source refresh and separated code labels from preformatted text. The release build, format verification, 311 .NET tests, 280 interface tests and all 38 Markdown and refresh browser checks passed on Windows. The reviewed implementation for QA 2 and Analysis 2 is `head=810fe9d baseline=810fe9d files=32 diff=83b1b824894c untracked=13/6da4c4e05c6a` over `docs scripts src tests ui`. The functional recheck covers the six fixes, including source position and literal code indentation. Analysis rechecks its five warnings. Both reports incorporate unaffected evidence from the first review and assess the final target.

On 2026-12-14 Analysis 2 independently verified ANALYSIS-001–005 and PM-001 with real Git examples and two browser cases. PM-002 is a distinct case seen when inspecting QA 2. A fenced code block with its closing fence unchanged and a deleted paragraph immediately after it showed the new code above the old. The source change is a single replacement inside one surviving block. The following deletion must remain after the block. When pairing is ambiguous the old version must precede the new.

The full suite for Build 8 passed 175 cases with the same 20 optional skips and no failures. QA 2 confirmed PM-002 in all four clean captures. Builds 9 and 10 take that first correction round from the QA 2 target over the same paths. Only Build 9 edits the model and its unit tests. Build 10 owns browser evidence and final measurement updates.

The Codex usage limit interrupted QA 2 after its stable before and after identities, 38 passing focused browser checks and five captures. No QA 2 report was written. Its report number and finding allocation are retired. QA 3 will review the full corrected target including the previous fixes. The interruption preceded Build 9 and 10 edits. Both developer assignments resumed at the same identity after the limit reset.

Build 9 corrected half-open boundaries and ordering within the same changed group. All 41 model and source word checks passed. Build 10 added the original screenshot example to the browser suite. Windows Release build, 311 .NET tests, 283 UI tests, formatting and all 21 Markdown browser cases passed. QA 3 and Analysis 3 review the complete final implementation at `head=810fe9d baseline=810fe9d files=32 diff=0a472ae90150 untracked=13/32004c789a5a` over `docs scripts src tests ui`.

On 2026-12-14 [Analysis 3](analysis-003.md) verified PM-002 using the original example and two boundary cases. The earlier five analyzer warnings and PM-001 passed independent regression checks. The PM inspected all four corrected screenshots. At both widths the [light view](../screenshots/qa-003-markdown-light-normal.png) and [dark view](../screenshots/qa-003-markdown-dark-narrow.png) show the old code before the replacement in one block, with the removal below. The unchanged table cell stays plain and the nested task keeps its own state.

### Windows trial on 2026-12-14

The user showed a wider code block below a narrower paragraph in an added Markdown file and requested alignment. The code block overrode the shared width limit. PM-003 reopens 3.2 and 4.2 for that case. Top-level paragraphs, headings and code blocks should share both edges at wide sizes. Long code must remain locally scrollable. Build 11 starts at `b7b0b1824f4985e7a888cdc07b6deda22f4117b5` with `head=b7b0b18 baseline=b7b0b18 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc` over `docs scripts src tests ui`.

The user also found the overlapping green backgrounds and left borders distracting. PM-004 adds a neutral reading surface to the same trial correction. Use concise change labels, reserve word highlighting for edits inside changed passages, and keep the current change distinct. Verify an entirely added document and a mix of edits in both themes, including nested content.

Build 11 reproduced a 66 px difference in left edges at a window width of 1800 px. The rebuilt Windows release passed the new test of both edges, local overflow and highlighting in both themes. QA 4 and Analysis 4 review `head=b7b0b18 baseline=b7b0b18 files=3 diff=ed330047440a untracked=0/e3b0c44298fc`, covering the two Markdown stylesheets and the browser test.

On that target Release built with no warnings or errors. Format verification, 311 .NET tests and 283 UI tests passed on Windows. The first Markdown run passed 21 cases and failed in teardown of the preview measurement when the shared Playwright trace files were missing. All 22 passed with a separate output directory. The earlier full browser run covers unrelated UI paths. Only rendered Markdown styles and their test changed since that run.

[Analysis 4](analysis-004.md) passed four independent browser cases. The additional nested-content probe measured minimum label contrast of 5.72:1 in light mode and 8.17:1 in dark mode, with a single neutral outline on the current change. The PM also ran both capture cases with disposable repositories and inspected the six images at widths of 1800, 1440 and 720 px. Whole additions read as normal text. Code shares the heading and paragraph edges. The mixed example highlights the replaced day and the modified table entry, while removed rows and tasks retain labels without a colored fill.

### Second Windows trial

The user requested three changes and queried the selected row after reviewing the assignments table on `3eb2b87`. Build 12 reopens 3.2, 3.3 and 4.2 on `3eb2b871a8a1ada5387ab06e7aa608a91f733770` with `head=3eb2b87 baseline=3eb2b87 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc` over `docs scripts src tests ui`.

- PM-005 replaces the repeated visible status words with the single code-diff background and compact signs. Preserve accessible labels, the current status by the count and inline edits. This supersedes the neutral whole-passage surface in PM-004. Keep the prohibition on layered tints, whole-word paint and status rails.
- PM-006 adds a code-style overview alongside the rendered scrollbar that follows actual change positions through reflow.
- PM-007 fits the eight-column report table to the available pane by wrapping content. Keep a local scrollbar when columns cannot fit legibly, and keep code overflow local.
- PM-008 was initially assigned as a possible grid defect. The user recognized the first row as the current selection and withdrew the concern before implementation. Keep the existing selection outline.

At the user's request work paused before Build 12 was complete. Only `diff-view.ts` has a partial product edit, diff `c57c8c1c5896`. No Build 12 checks or reviews have run. Resume from the [handoff](handoff-2026-12-14.md).

On 2026-12-14 at 21:12 UTC the user resumed the work in Claude Code and reported two more issues from the same trial with a screenshot of a modified specification in their own repository. The screenshot is not stored here.

- PM-009. List markers are not visually aligned, which interrupts reading. The bullets sit left of the prose edge, the item text starts at slightly different indents, and the visible status word in a changed item pushes its text. Markers at each level must share one column on the item's first line, independent of change state. The spec adds the List alignment scenario.
- PM-010. A paragraph with many word edits is unreadable. Removed and added fragments alternate word by word with short shared words such as "the" between them. Nearby edits must merge into one removed run followed by one added run, and a mostly rewritten paragraph must show as the whole old paragraph then the whole new one at one stop. The PM chose this approach as the routine fix and updated the Passages requirement, design decision 2 and task 2.3. The spec adds the Heavily rewritten paragraph scenario.

Build 13 continues from the Build 12 partial edit at `head=3eb2b87 baseline=3eb2b87 files=1 diff=c57c8c1c5896 untracked=0/e3b0c44298fc` over `docs scripts src tests ui`. It reopens 2.3. Reproduce both issues with synthetic content in disposable repositories.

Build 13 handed off at `head=3eb2b87 baseline=3eb2b87 files=13 diff=852d626968fa untracked=2/d20475bfad60`. The PM confirmed the identity. Release, format, 311 .NET tests, 288 interface tests and the full browser suite passed on Windows Edge: 182 passed and 20 optional skips. Thresholds for PM-010: merge gaps of up to two words of up to four characters, and show a paragraph of at least eight words as a whole rewrite when it keeps less than 40% of its characters. The developer also fixed an older model defect. A table, list or quote with an item added or removed at its end was not paired with its old version. Reviewers should examine that pairing change.

Before review the PM inspected the developer's captures. Colours, signs, the status next to the count and the overview strip look right. Two corrections went back to Build 13 under the same findings:

- PM-009. An added list item shows its sign but no bullet.
- PM-007. Table cells split ordinary words and dates mid-word at 1440 px. Only tokens longer than their column may break, preferably at path separators.

The Build 13 follow-up split list items whose own text is unrelated, so an added item gets its own marker. Unchanged nested children of such a pair now appear under both the old and the new item. Table cells wrap at word boundaries, short values stay on one line and long paths break only after separators. Format, Release, 289 interface tests and 64 Markdown, code diff and refresh browser cases passed. The .NET tests and the remaining browser cases were not rerun because no C# changed. The PM checked the refreshed captures and found no split words, and every list item has a marker in its column. QA 5 and Analysis 5 review `head=3eb2b87 baseline=3eb2b87 files=15 diff=e901583f538e untracked=2/d20475bfad60` over `docs scripts src tests ui`.

### Analysis 5 triage

The client refused the analyzer's own report write with "Subagents should return findings as text, not write report files. Include this content in your final response instead." This happened in Claude Code 2.1.347, subagent in auto mode, claude-opus-5-5. The PM saved the returned text verbatim at [Analysis 5](analysis-005.md) under a header that records the refusal. Before and after identities match the target.

The presentation for PM-005, PM-006, PM-007 and PM-009 is structurally sound. Repository content still reaches the DOM only as text. Triage:

- ANALYSIS-081 blocks acceptance. It is a regression from the Build 13 pairing rule: an unchanged list becomes Added when the block after it is removed, and the removal moves above the list.
- ANALYSIS-082 blocks acceptance. Edits at a block edge still show unchanged text twice or as Added. The analyzer's route anchors blocks by shared surviving context lines, as design decision 2 already states. It replaces the end rules and `sameItemText`, and a scratch prototype supports it. The PM adopts it as the fix route for 081, 082 and 083.
- ANALYSIS-083 blocks acceptance. The PM no longer accepts the duplicated nested children. The spec requires unchanged context once, and the split also lost a nested task's state change. A relabelled item pairs by context and shows its old and new first line in one item under one marker: inline edits, or old then new for a rewrite. PM-009's marker column must hold.
- ANALYSIS-084 blocks acceptance. The spec requires a heavily rewritten paragraph to be one stop. A gap with exactly one changed old and one changed new block of the same leaf kind pairs regardless of score.
- ANALYSIS-085 blocks acceptance. Separator break points must apply only to table cells and link destinations, never to prose.
- ANALYSIS-090 blocks acceptance. A changed link destination must stay visible when other words in the paragraph change too.
- ANALYSIS-086 to 089 are suggestions, deferred as follow-ups for the next change that touches the rendered model or overview. ANALYSIS-088 is the most valuable: it measured 2.2 s near the line limit against a 5 s budget. Reconsider it if a later measurement on slower hardware approaches the budget.
- ANALYSIS-006 remains a nonblocking deferral. The developer may remove its dead code where the fix for ANALYSIS-082 already rewrites those functions.

The fix round waits for QA 5 so that both reports go to the developer together.

### QA 5 triage

[QA 5](qa-005.md) passed format, Release, 311 .NET tests, 289 interface tests and the full browser suite: 182 passed and 20 optional skips. All of these ran on Windows Edge. Its probes confirm PM-005, PM-006, PM-007, PM-009 and PM-010 on the target. They also cover a headed Edge scrollbar drag, and the table fits at panes of 902 px and wider. Before and after identities match. Content hygiene passed over the change root, the implementation, docs, the report and the 12 screenshots. The native window, macOS and CI were not performed.

- QA-081 goes into the fix round as part of PM-007, because the user asked for the table to fit at desktop widths. The table overflows by 4–9 px at a 1440 px window. Expected: the fixture fits at a 1440 px window by trimming padding or column spacing. Local scrolling at 1366 px and narrower stays acceptable.
- QA-082 duplicates ANALYSIS-083. The PM chose to fix it rather than document an exception.
- QA-083 goes into the fix round. It is a narrow-width regression caused by the new status word: the count must not wrap at 720 px.
- QA-084 is corrected by the PM. The Passages requirement and the deletion scenario now describe colors, signs and assistive status in place of visible Removed labels. `openspec validate --strict` was rerun.
- PM-011, from the PM's review of the mixed capture. A changed item and a task state change, sharing a gap with an added sibling, render as all the old items followed by all the new ones. Expected: unrelated additions do not block pairing. An item whose text or task state changed pairs with its counterpart, and the edit shows inline under one marker. Only items with no counterpart show as added or removed. QA did not confirm whether the baseline behaves the same way. Either way the Structured blocks requirement applies.
- PM-012, from the PM's review of the mixed capture. A wholly removed code block is struck through, unlike a wholly removed paragraph and unlike the code view. Its signs, like the added code block's, sit below the first line. Expected: whole removed passages use the fill and sign only, and strikethrough stays for removed words inside edits. Every sign sits on its passage's first line.

Build 14 takes ANALYSIS-081 to 085, ANALYSIS-090, QA-081, QA-083, PM-011 and PM-012, round 1.

### Build 14

Build 14 handed off at `head=3eb2b87 baseline=3eb2b87 files=15 diff=34d2f7ef9e0f untracked=2/d20475bfad60`. The PM confirmed the identity before and after stopping the developer's leftover background work.

The changes:

- Blocks pair by shared surviving context lines. The container end rules and `sameItemText` are removed.
- Exactly one changed old block and one changed new block of the same leaf kind pair regardless of score.
- List items and table rows pair in order by similarity when unrelated additions or removals share the gap.
- A changed link destination stays visible.
- Break points apply only to long table cells and destinations.
- Whole code passages have no strikethrough, and their signs sit on the first line.
- Table padding now applies, and the count does not wrap.
- The ANALYSIS-006 dead code is removed.

Checks reported by the developer, all on Windows Edge:

- Format, Release and 297 interface tests passed.
- The full browser suite passed with 202 passed and 2 skipped. Screenshot probes were enabled, so the skip count differs from the usual 20.
- The .NET tests were not rerun because nothing outside `ui/` and `docs/` changed.

The PM inspected the mixed and relabel captures. Beta shows the single-word change under one bullet, Task one shows the checkbox change, and only Gamma is added. The relabel shows Foo to Bar under one bullet with its children once, and the nested task change is visible. The under-30% rewrite is one stop, old then new.

Points for QA 6 and Analysis 6:

- Any lone changed paragraph pairs with its counterpart, so an unrelated deletion and addition in the same place read as one old-then-new paragraph.
- Monotone pairing covers only list items and table rows.
- The changed task's old box and arrow sit left of the bullet column.

The work paused at the user's request before QA 6 and Analysis 6 started.

On 2026-12-15 the PM confirmed the same diff and untracked hashes. HEAD is now `4efdacb`, which added only change artifacts. QA 6 and Analysis 6 review `head=4efdacb baseline=3eb2b87 files=15 diff=34d2f7ef9e0f untracked=2/d20475bfad60` over `docs scripts src tests ui`. QA owns the builds and test runs in the checkout.

### Analysis 6 triage

[Analysis 6](analysis-006.md) was written by the analyzer itself. The client did not refuse the write this time. Before and after identities match the target. The PM confirmed ANALYSIS-101 to 104 by reading the cited code against the spec and design decision 2, and did not rerun the probes.

- ANALYSIS-101 blocks acceptance and stays critical. The old fingerprint pass runs before context pairing and gives every list item the same key, so a line added under one task shifts the pairing of its untouched siblings and shows task changes that never happened. Expected: unchanged and changed blocks pair by surviving context lines, with one stop for the added line.
- ANALYSIS-102 blocks acceptance. A removed item or row must keep its place relative to its paired siblings.
- ANALYSIS-103 blocks acceptance and is round 2 of ANALYSIS-084. The guard on shared words is removed. The PM accepts changing the test "keeps ambiguous reordered paragraphs in source order within their diff hunk": its two edits sit in separate gaps with one old and one new paragraph each, so they are not ambiguous and become two paired stops. The two-by-two ambiguity test stays as it is.
- ANALYSIS-104 blocks acceptance although it predates this change round, because the Formatting or destination only scenario and design decision 2 cover it.
- ANALYSIS-105 to 109 are suggestions and are deferred. The cost in ANALYSIS-107 needs a single run of 200 long items replaced by 200 others to approach the five-second limit, and the fallback to Source is safe.

The developer starts after QA 6 finishes, so the reviewed target stays unchanged and both reports go into one round.

### QA 6 triage

[QA 6](qa-006.md) passed format, Release, 311 .NET tests, 297 interface tests and the full browser suite with 202 passed and 2 skipped, all on Windows Edge. Before and after identities match the target and content hygiene passed. The native window, macOS and CI were not performed. The two delta specs hold 46 scenarios, not the 44 recorded earlier. The PM counted them again. The PM inspected one capture of each QA 6 document: mixed and table in dark, lists and rewrite in light.

- QA-101 duplicates ANALYSIS-101. Removing a nested item makes the old parent changed and the new parent unchanged, so the fingerprint pass pairs the parent's sibling with the parent. The lists capture shows it. Its input joins the recheck.
- QA-103 is raised to a blocking warning. Adding a line to a short paragraph strikes out and repeats its unchanged text, as the rewrite capture shows. Nothing was rewritten, so the Passages requirement applies: shared words appear once. Expected: a paragraph that only gains or only loses text always shows inline edits.
- QA-102 is deferred. A link with both label and destination changed repeats its destination, which is noisy but loses nothing.
- QA-104 waits for the user. Inserting an item at the top of a numbered list marks every later item, because its number changed in the source. The PM recommends not marking an item whose only difference is its list number. This changes what the spec requires to be marked, so it does not enter Build 15 without an answer.
- The PM accepts QA's three judgements, including the extra marker gutter in a list that contains a changed task.

Findings verified here get regression cover in QA 7 and Analysis 7, because Build 15 changes the pairing again. ANALYSIS-082, ANALYSIS-084, PM-010 and PM-011 are in round 2. If one of them fails again it goes to the user.

Build 15 starts at `head=4efdacb baseline=3eb2b87 files=15 diff=34d2f7ef9e0f untracked=2/d20475bfad60`.

### Build 15

Build 15 handed off at `head=4efdacb baseline=3eb2b87 files=15 diff=1d50c0c7eda0 untracked=2/d20475bfad60`, and the PM confirmed the identity. It deleted the fingerprint pass and the shared-word guard, bounded the place of a removal by its paired siblings, compared link destinations in table cells, and measured the kept share of a paragraph against its shorter side. The developer reported that Release, 303 interface tests and the default browser suite passed on Windows Edge, with 184 passed and 20 skipped. Only the test named in the Analysis 6 triage was replaced. The .NET tests were not run.

PM-013, from the developer's handoff. A list item whose own text is edited while it gains or loses nested items shows as the whole old item removed and the whole new item added. The score divides shared words by the larger side including children, so new children push it under 0.3. The PM read the code and confirmed the cause. It predates this build. Editing a task and adding subtasks is a common change in OpenSpec files, so it blocks acceptance. Expected: one item under one marker, its own text with inline edits or old then new, and only the new children Added. It went back to the same developer before review. The related case of a whole list that shrinks with no surviving line may stay as old then new unless the same rule covers it.

The Build 15 follow-up handed off at `head=4efdacb baseline=3eb2b87 files=15 diff=11d4f2b5887e untracked=2/d20475bfad60`, and the PM confirmed the identity. A pair now scores as the better of two shares, with and without its nested lists. The developer reported that format, Release, 305 interface tests and the default browser suite passed on Windows Edge, with 184 passed and 20 skipped. In 3,000 generated documents, problem documents fell from 641 to 5. Four of those are allowed rewrites in quotes and one is the shrinking list. The .NET tests were not run. A whole list that shrinks with no surviving line still shows old then new, and very short items can pair on one shared word, as before.

QA 7 and Analysis 7 review this identity over `docs scripts src tests ui`. QA owns the builds and test runs in the checkout.

### Analysis 7 triage

[Analysis 7](analysis-007.md) was written by the analyzer itself, and its identities match the target. The PM bundled a scratch copy of the model and reproduced PM-010, ANALYSIS-104, ANALYSIS-122 and the first and third inputs of ANALYSIS-121.

- PM-010 failed its second round. The QA-103 fix measures the kept share against the shorter side, so a short paragraph replaced by a longer unrelated one alternates fragments again. Under the two-round rule it goes to the user. The PM recommends a third round, because the analyzer prototyped a rule that satisfies both PM-010 and QA-103: judge by the longer side, except when the shorter side survives almost whole.
- ANALYSIS-121 blocks acceptance. The parser counts the blank line after a list item as part of the item, so adding or removing a section after a list marks the untouched last item. It is the open part of ANALYSIS-082, which is in its second round, so it goes to the user in the same question.
- ANALYSIS-122 blocks acceptance. A removal moves below its neighbors when a neighbor has no unique partner. The first input is a regression from Build 15.
- ANALYSIS-104 goes to round 2 for links inside bold or emphasis in a cell.
- ANALYSIS-107 stays deferred although it became worse. Two hundred items of 600 words each, all changed at once, now exceed the five-second limit in Node and fall back to Source. Gaps of 200 items with 40 words stay under a second. The developer's 25 ms figure did not reach the ordered pairing.

### QA 7 triage

[QA 7](qa-007.md) passed format, Release, 311 .NET tests, 305 interface tests and the full browser suite on Windows Edge, with 184 passed and 20 skipped by default and 202 passed and 2 skipped with screenshot probes. Identities match and content hygiene passed. The native window, macOS and CI were not performed.

- QA-121 duplicates ANALYSIS-121. QA found it independently and also recommends fixing it before the trial build. Its inputs join the recheck, including an item appended to a loose list.
- QA 7 verified PM-010 and ANALYSIS-104 on its own inputs, which were long rewrites and plain links. Analysis 7 failed both on other inputs, and the PM reproduced those failures. Both stay open.
- Tasks 2.3, 3.2, 3.3 and 4.2 stay open.

The user was asked whether to run a third round for PM-010 and ANALYSIS-121 or to try the build with the known faults. ANALYSIS-104 and ANALYSIS-122 wait for the same answer, because any fix changes the target the user might choose to try.

### Build 16

On 2026-12-15 the user approved one more fix round before the trial build. It covers the third round for PM-010 and ANALYSIS-082. The plan the user approved: the developer fixes the four open problems, both reviewers recheck only these fixes and regression, then the PM commits locally and packages the trial build with a list of anything minor still open. The numbered list question (QA-104) is still unanswered.

Build 16 starts at `head=4efdacb baseline=3eb2b87 files=15 diff=11d4f2b5887e untracked=2/d20475bfad60`.

Build 16 handed off at `head=4efdacb baseline=3eb2b87 files=15 diff=c9809dd9fde7 untracked=2/d20475bfad60`, and the PM confirmed the identity.

- A block ends at its last non-blank line, so a changed blank separator no longer marks an untouched item.
- Removals are placed by surviving context lines as well as by pairs.
- A paragraph counts as rewritten when it keeps under 40% of its longer side and under 65% of its shorter side.
- Link destinations in cells are compared inside bold and emphasis.

The developer reported that format, Release, 310 interface tests and the default browser suite passed on Windows Edge, with 184 passed and 20 skipped. The .NET tests were not run. In 3,000 generated documents with sections added and removed beside lists, empty stops fell from 1,020 to 0.

The PM accepts one known limitation from the handoff. A short paragraph with one changed word next to another short word, plus a long addition, shows as the whole old text then the whole new text. The same happens in a short quote with an edited word and an inserted line. Both versions are readable and nothing is lost. A threshold that covers these cases would break PM-010 again. The trial notes will mention it.

QA 8 and Analysis 8 review this identity over `docs scripts src tests ui`. QA owns the builds and test runs in the checkout.

### QA 8 and Analysis 8 triage

[QA 8](qa-008.md) passed format, Release, 311 .NET tests, 310 interface tests and the full browser suite on Windows Edge, with 202 passed and 2 skipped. Content hygiene passed. [Analysis 8](analysis-008.md) ran its probes on Windows. Identities match in both. All findings assigned to Build 16 are verified for their reported inputs. The PM inspected the light lists capture and the dark rewrite capture.

- ANALYSIS-142 gets a fix before the trial build. It is a regression from the ANALYSIS-122 fix, with a one-condition correction that the PM reproduced and tried on a scratch bundle. The fix tier applies: one recheck by the analyzer, with the interface and browser suites run by the developer.
- ANALYSIS-141, with its duplicate QA-141, does not hold the trial build. It needs a list to be split or merged and edited in one commit, it shows the old list and then the new one, and nothing is lost. The user was told it would be listed. The analyzer's correction is about 17 lines in the pairing core and still leaves some merged lists. The user decides after the trial whether it must be fixed before merge.
- QA-142 also waits for the trial. A change of spacing only in a table, quote or list is marked without an excerpt, which the Formatting or destination only scenario asks for.
- Trial notes also mention that a blank line added or removed between two untouched items can go unmarked when another item in the list changed. ANALYSIS-105 and ANALYSIS-106 became slightly worse and stay deferred.

### Build 17 and the trial target

Build 17 handed off at `head=4efdacb baseline=3eb2b87 files=15 diff=2b4170e6fd23 untracked=2/d20475bfad60`. The PM compared scratch bundles and confirmed that the deleted condition is the only logic change. The developer reported that format, Release, 311 interface tests and the default browser suite passed on Windows Edge, with 184 passed and 20 skipped. [Analysis 9](analysis-009.md) verified ANALYSIS-142 with no regression.

QA 8 covered the target one condition earlier. Its coverage is carried forward, because the only later product change is in `contextEnd`, which only places removed blocks, and Analysis 9 rechecked that placement. No C# file changed, so its 311 .NET tests still apply.

Tasks 3.2 and 3.3 are complete on this evidence. Task 2.3 stays open until the user decides on QA-142, and task 4.2 until the window is checked on the packaged build. The PM scanned every file in the commit for private data. The only hits are loopback addresses, the documented `token=` parameter and reports that quote pattern names.

Known limitations for the trial notes:

- A short paragraph or quote with an edited word and a long addition can show the whole old text, then the whole new text.
- A heading removed between two lists that merge shows directly after the merged list.
- A whole list that shrinks with no surviving line shows old then new.
- A list that is split or merged and edited in the same commit shows old then new, with unchanged items twice (ANALYSIS-141).
- A spacing-only change in a table, quote or list has no explanation, and a blank line between untouched items can go unmarked (QA-142, ANALYSIS-106).
- Items in a numbered list are marked when only their number changed (QA-104).

### Third Windows trial

The implementation is committed locally as `821accd` on `change/review-markdown-diffs`. The PM packaged it with `scripts/build.ps1` under `artifacts/review-markdown-diffs-821accd`, version `0.1.0 (821accd)`. `scripts/smoke-test.ps1` opened its window and passed on Windows. No wider check of the packaged window was made. The build waits for the user at gate B, with the decisions on ANALYSIS-141, QA-142 and QA-104. Push, Validate, merge and macOS are outstanding.

The user tried `821accd` on 2026-12-15 and reported two problems. They did not answer the questions on push and merge, ANALYSIS-141, QA-142 or QA-104, so those stay open.

- PM-014. The plus sign looks better than before but sits in the wrong place. The PM sees it in the QA 8 lists captures: the sign has a fixed offset from the top of the block, while a heading's text starts lower and has its own line height. In list items the sign almost touches the bullet. Expected: the sign is vertically centered on the first text line of every passage kind, with a visible gap to the text or marker.
- PM-015. Next change conflicts with scrolling: the jump triggers a scroll and the selection switches to the top paragraph. The PM read the cause in `markdownScrolled` in `diff-view.ts`. A jump centers its target, the resulting scroll event selects the first change below the top edge, and that is a different change whenever several fit in the view. Earlier reviews missed it because the browser cases have only one change in view after a jump. Expected: the current change stays current while it is in view.

The spec gains two scenarios and the sign position, for 48 scenarios in all. Design decision 4 and task 3.3 are updated, and tasks 3.2 and 3.3 are open again. Build 18 starts from a clean tree at `efe773b` in `docs scripts src tests ui`.

Build 18 first handed off at `head=efe773b baseline=efe773b files=7 diff=d40526a3ed2d untracked=0/e3b0c44298fc`, and the PM confirmed the identity. The current change now stays current while any part of it is in view. After it leaves, the nearest change on the side it left by becomes current. Both new navigation tests failed on the old code. The developer reported that format, Release, 311 interface tests and the default browser suite passed on Windows Edge, with 188 passed and 20 skipped.

The PM inspected the captures before review and returned PM-014 within round 1. The signs are vertically centered, but they are squeezed against the fill edge on headings, paragraphs, code and tables, do not share a column with list signs, and sit outside the fill for a paragraph inside a list item. The follow-up gives every passage one shared sign gutter.

The follow-up was stopped at the usage limit before its report, with `head=efe773b baseline=efe773b files=7 diff=492fef59d9b0 untracked=0/e3b0c44298fc` in the tree. That state has no reported checks. The same session resumed the follow-up from it.

Build 18 handed off at `head=f1c425b baseline=efe773b files=7 diff=492fef59d9b0 untracked=0/e3b0c44298fc`, and the PM confirmed the identity. The interrupted edit was already complete. One 20 px gutter now drives every passage, changed or not, with the sign 4 px inside the fill. The developer reported on Windows Edge that format, Release and 311 interface tests passed. The full browser suite passed with 188 passed and 20 skipped by default, and 206 passed and 2 skipped with screenshot probes. The .NET tests were not run because no C# file changed.

The PM inspected three final captures: added in dark, removed in light, and the narrow view in dark. Signs share one column, sit inside their fills and clear the text. Quoted text sits 2 px right of prose because of the quote's border, which the PM accepts. QA 9 reviews this identity as a fix-tier recheck.

### QA 9 triage

[QA 9](qa-009.md) passed format, Release, 311 interface tests and the full browser suite on Windows Edge, with 206 passed and 2 skipped. Identities match and content hygiene passed. PM-015 and PM-014 are verified, so tasks 3.2 and 3.3 are complete. The .NET tests were not rerun because no C# file changed since QA 8. Not covered: a real scrollbar drag, the packaged window, macOS and WebKit.

- QA-161 does not hold the trial build. A list item that starts with a heading, `- ## Title`, has its sign and bullet about 15 px above the heading text. Such items are very rare. The sign rule covers them, so the user decides with the other open points. The PM recommends leaving it.
- The PM accepts the observation that the current change stays selected in a stretch with no changes in view. After a jump straight into such a stretch, Next can lead back up. Ordinary scrolling updates the selection on the way. The trial notes mention it.

### Fourth Windows trial

The fixes for PM-014 and PM-015 are committed locally as `c683f97`. The PM packaged them under `artifacts/review-markdown-diffs-c683f97`, version `0.1.0 (c683f97)`, and the smoke test opened the window and passed on Windows. The build waits for the user at gate B, with the open decisions on QA-104, QA-142, ANALYSIS-141 and QA-161. Push, Validate, merge and macOS are outstanding.

The user tried `c683f97` on 2026-12-15, said it looks good and told the PM to go ahead. The PM had recommended an answer to each open question and takes this as agreement with all of them:

- QA-104: numbered items stay unmarked when only their number changed. To keep the rule that no change is omitted, a list whose numbers are its only difference is still marked.
- QA-142: spacing-only changes get a short source note. The same rule covers the first two cases of ANALYSIS-106, a fence language and a table alignment.
- ANALYSIS-141 and QA-161 are left as they are. The specification names the exception for list items that open with a heading.
- Push and merge are approved, after the two fixes are reviewed and once Validate passes on Windows and macOS.

Build 19 starts from `2a9c648`, whose product files equal `c683f97`. QA 10 reviews it as a fix-tier recheck.

Build 19 first returned `head=2a9c648 baseline=2a9c648 files=6 diff=9512e14a0c7c untracked=0/e3b0c44298fc`. The developer reported 336 interface tests, 208 browser tests passed and 2 skipped, and 4,000 generated documents with no lost change and no unexplained mark. The PM inspected five captures and returned it within round 1 for two reasons:

- The source note prints a whole table or list in one quoted line with `\n` codes, its first line is indented by mistake, and the note of a list sits outside the outline. It must show the old and new lines as lines.
- PM-016: every numbered list is drawn from 1, whatever its source says. Steps interrupted by a code block all show 1. This predates Build 19, but unmarked renumbered items now rely on the drawn numbers.

The follow-up returned `head=2a9c648 baseline=2a9c648 files=7 diff=250a9d79796f untracked=0/e3b0c44298fc`. The note now shows old and new source as lines inside the outline of its change, centered on the first difference, and numbers count from the source's first number. The PM inspected five captures and accepted the design. The developer reported 343 interface tests passed. The full browser run ended after the handback with 208 passed, 2 skipped and 1 failed. The failed list alignment test reads the marker from generated content that numbered items no longer use, and its capture shows a correct layout. The PM returned it to the developer for a test that measures the new number element as strictly, and for numbers that screen readers can still read.

Build 19 handed off at `head=2a9c648 baseline=2a9c648 files=7 diff=6749d3b6ff9e untracked=0/e3b0c44298fc`, and the PM confirmed the identity. Three tests that read the old generated number now measure the number element, and numbers are no longer hidden from screen readers. The developer reported on Windows Edge that format, Release, 343 interface tests and the full browser suite passed, with 209 passed and 2 skipped. This target is the one to merge, so QA 10 and Analysis 10 both review it. Both cover only the change since `c683f97` and regression. QA 8, QA 9 and Analysis 9 still cover the rest.

### QA 10 and Analysis 10 triage

[QA 10](qa-010.md) passed format, Release, 311 .NET tests, 343 interface tests and the full browser suite on Windows Edge, with 209 passed and 2 skipped, and opened the Release window. It mapped all 51 scenarios. It verified QA-104, QA-142 and PM-016 and saw no reason to block. [Analysis 10](analysis-010.md) found hidden changes with inputs that QA 10 did not try, so the PM holds the push.

- ANALYSIS-171 and ANALYSIS-172 are critical. Both give a changed document zero changes, which breaks design decision 2. `c683f97` marks both, so they come from the QA-104 fix.
- ANALYSIS-173 and ANALYSIS-174 break the excerpt and smallest-unit rules and enter the same round. QA-171 is a duplicate of ANALYSIS-173.
- ANALYSIS-175 makes the accepted ANALYSIS-141 worse, ANALYSIS-176 loses an explanation that existed, and ANALYSIS-177 is the rest of QA-142. Each is small, so Build 20 takes them too.
- ANALYSIS-178, more than 200 renumbered or re-aligned siblings in one run, existed before and is deferred.
- QA 10 lists WebKit risks for Validate, mainly copied text. Build 20 checks that the numbers and notes carry the prefix that WebKit needs.

Build 20 starts from the Build 19 target. Analysis 11 rechecks it, and the developer runs the full suites.

Build 20 returned `head=2a9c648 baseline=2a9c648 files=7 diff=e3aa0d6c9acd untracked=0/e3b0c44298fc` with ANALYSIS-171 to 177 fixed. The developer reported on Windows Edge that format, Release, 400 interface tests and the full browser suite passed, with 210 passed and 2 skipped. A fixed table of 46 hard inputs now guards the rule that no change is hidden, and a wider generator found no lost line in 4,500 documents. The PM inspected captures of the tab-indented code, the bold cell and the delimiter change.

The PM saw that the short inline excerpt runs into the text before it, which QA-104 had already mentioned. Build 20 adds a gap in the style sheets and corrects a wrong reference in a test comment. Analysis 11 reviews the model, the block view and the docs at the same time. Those files do not change in this follow-up.

The session ended before the follow-up was handed back and before Analysis 11 wrote a report. The new orchestrator found the gap in `markdown-inline-view.scss` with a browser assertion, and recorded `head=2a9c648 baseline=2a9c648 files=8 diff=68a3af590965 untracked=0/e3b0c44298fc` over `docs scripts src tests ui`. On Windows the format check and 400 interface tests passed on it. The browser suite had no recorded run after the gap was added. QA 11 runs it.

This is the target to merge and the correction touches critical findings, so both roles review it. Both cover the change since Build 19 and regression. QA 10 and Analysis 10 still cover the rest.

### Analysis 11 triage

[Analysis 11](analysis-011.md) verified the reported inputs of ANALYSIS-171 to 177 on an unchanged target, and found three further defects. The PM read both blocking causes in the code and holds the push.

- ANALYSIS-181 is critical and a regression from Build 19. The comparison gives every line without text an indentation of zero, so a commit that only trims trailing spaces can show zero changes. It shares its root cause with ANALYSIS-171, so the PM counts this as the second round of that problem. If it fails again, the user decides.
- ANALYSIS-183 is critical and existed before. The final-newline note takes the place of the code in an added or removed code block.
- ANALYSIS-182 cases 1 and 2 are fixed by the correction for ANALYSIS-181. Case 3, a task box in code that starts on the first line of a list item, and case 4, `[x]` to `[X]`, stay as a known limitation under the project rule for rare paths. The PM tells the user at the next report.

Build 21 starts after QA 11, because both use this checkout.

### QA 11 triage

[QA 11](qa-011.md) passed format, Release, 311 .NET tests, 400 interface tests and the full browser suite on Windows Edge, with 210 passed and 2 skipped. It opened the Release window, and content hygiene passed. It found no defect. Its documents did not include the inputs of ANALYSIS-181 and 183, so those stay open. The PM inspected the dark capture and the window.

- PM-017 comes from a QA observation. A code block whose only difference is invisible whitespace shows two versions that look the same. The specification requires a note there, and the correction for ANALYSIS-181 makes the case reachable more often. Build 21 takes it.
- QA 11 predicts that WebKit drops the excerpt gap because of `:has()` inside `:host()`. The PM read the built style: Angular compiles it to an attribute selector, so that reason does not apply. A WebKit build for Windows is installed with the test tools, so Build 21 tries the Markdown browser cases on it. That run is early evidence and does not replace Validate on macOS.

### Build 21

Build 21 first returned `head=2a9c648 baseline=2a9c648 files=8 diff=0a995d40805f untracked=0/e3b0c44298fc`, and the PM confirmed the identity. The developer reported on Windows that format, Release, 407 interface tests and the full Edge suite passed, with 193 passed and 20 skipped. The skips are the 18 optional screenshot cases and the two measurement suites. On WebKit for Windows the Markdown spec had 36 passed and 2 failed. The PM inspected three captures and returned the build within round 1:

- PM-018: when text is appended to a file without a final newline, the old last paragraph is marked Changed without an explanation, and the ending note is a separate stop.
- PM-019: the first line of a new code version is drawn 0.3em to the right when the old code ends and the new code starts with a word character, so the code looks indented. `c683f97` already had this rule.
- Both WebKit failures concern keys: Enter on Next change, and End in the document. The developer called them specific to Windows without isolating a cause, which the PM did not accept. The follow-up finds the cause before the push.

The follow-up returned `head=2a9c648 baseline=2a9c648 files=10 diff=f698fac437e8 untracked=0/e3b0c44298fc`, and the PM confirmed the identity. `diff-view.ts` and `diff-view.html` joined the target with the PM's permission. Both WebKit failures were product defects that only WebKit showed:

- PM-020: a late scroll event from an earlier press moved the selection back, so rapid Next presses lost steps. The view now ignores a scroll event at the position that it scrolled to itself.
- PM-021: WebKit does not make the scrolling document focusable, so End and Home did nothing until the user clicked it. It now has a tab stop, which Chromium already gave it.

The developer reported on Windows that format, Release, 409 interface tests and the full Edge suite passed, with 193 passed and 20 skipped, and that after test-only edits the Markdown spec passed again on Edge with 38 cases. WebKit for Windows had 37 passed and 1 failed. The remaining failure reads the unprefixed `user-select` style, which came back empty while the prefixed one was correct. The PM asked for a prefixed read in the test with the same expectation. The PM inspected the new captures and accepted PM-018 and PM-019 for review.

The prefixed read returned `head=2a9c648 baseline=2a9c648 files=10 diff=53c2d8be0f52 untracked=0/e3b0c44298fc` and did not help: 4 of 5 repeated WebKit runs failed. The PM's explanation was wrong. The note element is detached when the test reads it, so something draws the document again. The developer called this a test issue without knowing the trigger, and the PM found no expected second render in the code. The developer now probes the trigger. An eight-column table case also failed once on WebKit without a recorded reason, then passed three times alone, and is repeated in the same round.

Analysis 12 runs at the same time on the product files, `head=2a9c648 baseline=2a9c648 files=9 diff=427de97fd21f untracked=0/e3b0c44298fc` over `docs scripts src tests ui/src`. If the probe leads to a product fix, the affected part is reviewed again.

### Analysis 12 triage

[Analysis 12](analysis-012.md) verified both critical corrections on an unchanged target. None of 19,961 distinct generated documents lost its change. It also corrects the counts of Analysis 11, whose generator repeated itself; those findings stand on direct inputs.

- ANALYSIS-192 needs the user. The scenario Renumbered list fails when blank lines separate the items. The PM reproduced it with the current model and a real Git diff: one item inserted at the top of five gives 7 stops and shows false replacements, while the same list without blank lines gives 1. Nothing is hidden, and the trial build does the same. The analyzer's earlier check of QA-104 covered only lists without blank lines. The PM recommends merging now and fixing it as the next small change, because the known correction changes how all list items are paired.
- ANALYSIS-191 is the rest of PM-018. The ending note can land on an edited paragraph when the last shared passage is a list or quote. The correction is two conditions, so the Build 21 follow-up takes it.
- ANALYSIS-193 is a rare path and becomes a known limitation in the architecture note, with the same follow-up.
- ANALYSIS-194 was a sentence in design decision 4. The PM corrected it.
- ANALYSIS-195 is deferred. Both versions are shown and marked, only the note is missing.

### WebKit probe and last follow-up

The probe returned `head=2a9c648 baseline=2a9c648 files=10 diff=768321dcc0c1 untracked=0/e3b0c44298fc`, with only the browser spec changed. Each open file is drawn once, and no request or redraw follows. On WebKit for Windows the page lags behind a file switch followed by a resize, so the tests read the previous note or an unfinished layout. Four places now wait for the real condition. The PM read the waits: no expectation is weaker, and there is no fixed delay or retry of a whole check. The Markdown spec passed twice in full on WebKit for Windows and once on Edge, with 38 cases each. The developer could not capture a failing run with the instrumentation in place, so a rare failure in Validate on macOS is not ruled out.

The last follow-up of Build 21 takes ANALYSIS-191 and the sentence for ANALYSIS-193, then runs all suites on the final tree. ANALYSIS-192 stays out of it until the user decides.

Build 21 handed off at `head=2a9c648 baseline=2a9c648 files=10 diff=62a8d5d23ce6 untracked=0/e3b0c44298fc`, and the PM confirmed the identity. The developer reported on Windows that format, Release, 410 interface tests and the full Edge suite passed, with 193 passed and 20 skipped, and that the Markdown spec passed on WebKit for Windows with 38 cases. QA 12 covers this target as the one to commit. Analysis 13 covers only the last model edit, and Analysis 12 still covers the rest, because no other product file changed since.

[Analysis 13](analysis-013.md) verified ANALYSIS-191 on an unchanged target and saw no reason to block. The note was shown exactly once in all 28,907 generated documents whose final newline changed.

- A rare remainder of ANALYSIS-191 stays: the note can still sit on an edited paragraph when the last passage is rewritten so far that it counts as removed and added. Nothing is hidden. The next change to the rendered model takes the one-line condition from the report.
- ANALYSIS-201 is deferred to the same change. The architecture sentence on the third accepted difference is too narrow, because it also applies to quotes and only while both sides of the `>` keep a space.

[QA 12](qa-012.md) passed on the same target with no findings. On Windows, format, Release, 311 .NET tests, 410 interface tests and the full Edge suite passed, with 211 passed and 2 skipped. The Markdown spec passed on WebKit for Windows with 38 cases. QA opened the Release window, and content hygiene passed over all committable files, Analysis 13 included. QA 10, 11 and 12 together cover all 51 scenarios. Only Renumbered list fails, for lists with blank lines between the items (ANALYSIS-192). The PM inspected the light capture and the window.

Task 4.2 is complete. Task 2.3 stays open until the user decides on ANALYSIS-192. The PM commits this target locally, so that the reviewed state is fixed. The push waits for that decision. macOS is unverified until Validate runs.

### Decision on renumbered lists and approval to merge

On 2026-12-15 the user approved the push and merge with ANALYSIS-192 as a known limitation, and asked for those lists to be fixed next. The PM narrowed the requirement and the scenario Renumbered list to lists without blank lines between the items, and added `pair-renumbered-list-items` to the roadmap before step 5. That change also takes the remainder of ANALYSIS-191 and the sentence from ANALYSIS-201. With this decision task 2.3 is complete.

The reviewed target is committed as `35d951e`. Only planning files, reports and the roadmap change after it. Push, Validate on Windows and macOS, and merge follow.

### Validate 49636257552

[Validate 49636257552](https://github.com/zeusapps/switchyard/actions/runs/49636257552) ran on `9caec2d64949855730fa14c0355a3b7c863c1165`. Both systems passed 311 .NET tests and 410 interface tests. Windows passed 193 browser tests with 20 skipped. macOS WebKit passed 192 with 20 skipped and failed one, so the PM holds the merge. All cases for the keyboard, notes, renumbering and whitespace passed on macOS.

CI-001: the eight-column fixture is 17 px wider than its pane at a 1440 px window on macOS. The PM read the failure screenshot. The macOS system font is wider, the columns cannot fit without splitting words, and the table scrolls locally as the rule says. The product is correct and the assertion was tuned for the Windows font. Build 22 makes the test check the rule on every platform and keeps the exact fit on Windows. QA 13 was to review it as a test-only correction, but its session ended without a report, so QA 14 replaced it.

[QA 14](qa-014.md) passed with no findings on the unchanged target `head=9caec2d baseline=9caec2d files=1 diff=8ecd37172685 untracked=0/e3b0c44298fc`. On Windows the Markdown spec passed on Edge with 38 cases, and the changed case passed 15 times on WebKit for Windows. With a simulated wider font the new rule passed where the old assertion would have failed. Tables made wider than necessary by a percentage, fixed or max-content width fail the new rule; a minimum width or a ban on wrapping is caught by the older check at 1800 px. Content hygiene passed.

- QA suggested waiting for the resized layout before this measurement. A late resize cannot cause a false failure, so the PM defers it to `pair-renumbered-list-items`.
- CI-001 stays open until Validate passes on macOS. The fix is pushed under the approval of 2026-12-15, which the user confirmed on 2026-12-16 by asking to finish the change.

### Validate 49754824667

[Validate 49754824667](https://github.com/zeusapps/switchyard/actions/runs/49754824667) ran on `fe6f28f9eb6f8cfc596e369e2a303ca3ca8c0a68`. macOS passed in full, with 311 .NET tests, 410 interface tests and 193 browser tests with 20 skipped, so CI-001 is verified. Windows passed the .NET and interface tests and 190 browser tests, and failed three. The PM holds the merge.

CI-002: three step 3 browser tests, whose files this change does not touch, act before the page has shown the previous step. The PM read the traces and the failure screenshots:

- `changed-files.spec.ts`, arrow keys in the tree: the key is pressed 8 ms after the click on Tree. The list ignores Left until it is a tree. The screenshot shows the tree open and waiting.
- `code-diff-view.spec.ts`, Show more: the loop counts the button, then clicks it. The 20th click had revealed the last lines, the count still saw the button, and the next click waited for it until the test ended. The screenshot shows every line revealed.
- `highlighting.spec.ts`, unrecognized file: the check for no colors read the first line of the previous file, 4 ms after the click. The screenshot shows the new file being read.

The product is correct in all three. Build 23 makes these tests wait for the visible result of the previous step, without fixed delays, retries or weaker checks, and corrects the same three patterns elsewhere in the browser tests.

Build 23 handed off `head=fe6f28f baseline=fe6f28f files=3 diff=5d4a1d30d53c untracked=0/e3b0c44298fc`, and the PM confirmed the identity and read the diff. The developer reported on Windows that the three tests passed 30 times at normal speed and 30 times with a processor slowed six times, and that the full Edge suite passed with 193 passed and 20 skipped. The old failures were not reproduced locally, so QA 15 tries to demonstrate them.

[QA 15](qa-015.md) confirmed on an unchanged target that each of the three waits closes its race, that no expectation is weaker and that a user cannot hit these. It could not reproduce the old failures either, because a delayed response clears the view at once, so the causes rest on the CI traces and the code.

- QA-221: the second loop of the Show more test reads a button of short.txt without waiting for that file. It is the pattern that Build 23 was asked to find, so the PM takes the one-line wait now instead of deferring it as a suggestion.
- On WebKit for Windows the Show more test sometimes hangs on a click, in the old form as well. It passed on macOS in both Validate runs. The PM records it as a limitation of that local engine and acts only if macOS shows it.

Build 24 added the wait for short.txt and one for fold.txt at `head=fe6f28f baseline=fe6f28f files=3 diff=3c1234f6d8bf untracked=0/e3b0c44298fc`. [QA 16](qa-016.md) verified QA-221 on the unchanged target with no new findings.

One of the developer's runs failed with the processor slowed six times while another run competed for it, and its error was not kept. QA 16 did not reproduce it in 26 slowed runs, 16 of them with competing runs. The test took about 9 seconds at normal speed and up to 60 seconds, its limit, with three competing runs. A timeout from load is therefore likely but not proven. CI runs one test at a time at normal speed.

## Completion assessment

- The original assignment used diff `012c28035138`. The architecture note changed at 14:49:52 UTC before either reviewer began. Both reviewers and PM confirmed corrected diff `b8f2f06ccaf4` and identical untracked hashes. No product file changed between captures.
- The final Windows browser run passed 176 cases with no failures. The 20 optional skips comprise 18 screenshot probes and two measurement suites from prior steps. Separate QA captures and the new Markdown performance cases ran. The final targeted five-run medians are recorded in [architecture](../../../../../docs/architecture.md).
- [Analysis 3](analysis-003.md) verifies the seven blocking corrections. The six content scan alerts were false positives. ANALYSIS-006 remains a nonblocking cleanup for future work on word alignment.
- The PM verified a single active outline, clear separation of word edits, table column alignment, nested checkboxes, literal indentation and old/new order in all four final browser captures. No user trial was claimed.
- [QA 3](qa-003.md) and [Analysis 3](analysis-003.md) agree on the final 32-file target. Both reviews found no new defects. The PM reviewed the [final Windows window](../screenshots/qa-003-window.png) and confirmed the visible replacement. QA independently checked the scan alerts and the two additional natural-language matches in Analysis 2 and Analysis 3. Content hygiene passed.
- The Windows trial identified PM-003 and PM-004. [QA 4](qa-004.md) and [Analysis 4](analysis-004.md) independently verified both corrections against the same three files. Both reported no findings. QA confirmed content hygiene and reviewed the six [wide](../screenshots/qa-004-wide-dark.png), [mixed](../screenshots/qa-004-mixed-dark.png) and [narrow](../screenshots/qa-004-narrow-light.png) captures across both themes. QA 3 and Analysis 3 still cover the unchanged model, source view, application state, backend and window host.
- The second Windows trial used `3eb2b87` on `change/review-markdown-diffs`. Before the trial, tasks 1.1–4.2 were complete, covering all 13 requirements and 44 scenarios. Tasks 4.3 and 4.4 require the approved push, Validate run, merge and roadmap update. Record the branch commit and Validate run at closure.
- Push, Validate on Windows and macOS, merge and roadmap closure await user approval. The physical Mac trial belongs to milestone C.

### Completion, 2026-12-16

[Validate 49775866066](https://github.com/zeusapps/switchyard/actions/runs/49775866066) passed on `8fb250f67df0189605bbc105e391f7e88afaa5c7`. Windows and macOS each passed 311 .NET tests, 410 interface tests and 193 browser tests with 20 skipped, and their desktop checks. This completes 4.3 and verifies CI-002 on the system where it failed. CI-001 passed again on macOS.

The user approved push and merge on 2026-12-15 and asked on 2026-12-16 to finish the change. The PM fast-forwarded `main` to that commit and pushed it. The roadmap is updated, the two specifications are synced and the change is archived, which completes 4.4. All 17 tasks are complete, and no blocking finding is open. ANALYSIS-192 is the one accepted gap and is the next change.

Not verified: a real Mac, which waits for milestone C. The causes of CI-002 rest on the CI traces and the code, because nobody could reproduce the failures locally.
