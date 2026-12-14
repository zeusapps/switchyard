# Findings for review-markdown-diffs

## Current orchestrator

- Codex CLI 0.177.4, session 01a274d3-0822-7be2-a091-732476a75827
- Since 2026-12-14 13:54 UTC
- Previous owner 01a273f4-6e2b-7140-a094-03a1ddeb2821, stopped at the usage limit. Builds 1–3 were interrupted. Their edits remain in place.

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
| QA-001 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Baseline and category check |
| QA-002 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Baseline and category check |
| QA-003 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Baseline and category check |
| QA-004 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Baseline and category check |
| QA-005 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Word context check |
| QA-006 | [QA 1](qa-001.md) | Hygiene | critical | No, false positive | dismissed | PM | Word context check |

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

## Completion assessment

- The original assignment used diff `012c28035138`. The architecture note changed at 14:49:52 UTC before either reviewer began. Both reviewers and PM confirmed corrected diff `b8f2f06ccaf4` and identical untracked hashes. No product file changed between captures.
- The final Windows browser run passed 176 cases with no failures. The 20 optional skips comprise 18 screenshot probes and two measurement suites from prior steps. Separate QA captures and the new Markdown performance cases ran. The final targeted five-run medians are recorded in [architecture](../../../../docs/architecture.md).
- [Analysis 3](analysis-003.md) verifies the seven blocking corrections. The six content scan alerts were false positives. ANALYSIS-006 remains a nonblocking cleanup for future work on word alignment.
- The PM verified a single active outline, clear separation of word edits, table column alignment, nested checkboxes, literal indentation and old/new order in all four final browser captures. No user trial was claimed.
- [QA 3](qa-003.md) and [Analysis 3](analysis-003.md) agree on the final 32-file target. Both reviews found no new defects. The PM reviewed the [final Windows window](../screenshots/qa-003-window.png) and confirmed the visible replacement. QA independently checked the scan alerts and the two additional natural-language matches in Analysis 2 and Analysis 3. Content hygiene passed.
- The Windows trial identified PM-003 and PM-004. [QA 4](qa-004.md) and [Analysis 4](analysis-004.md) independently verified both corrections against the same three files. Both reported no findings. QA confirmed content hygiene and reviewed the six [wide](../screenshots/qa-004-wide-dark.png), [mixed](../screenshots/qa-004-mixed-dark.png) and [narrow](../screenshots/qa-004-narrow-light.png) captures across both themes. QA 3 and Analysis 3 still cover the unchanged model, source view, application state, backend and window host.
- The updated step 4 build is ready for a second Windows trial on `change/review-markdown-diffs`. Tasks 1.1–4.2 are complete, covering all 13 requirements and 44 scenarios. Tasks 4.3 and 4.4 require the approved push, Validate run, merge and roadmap update. Record the branch commit and Validate run at closure.
- Push, Validate on Windows and macOS, merge and roadmap closure await user approval. The physical Mac trial belongs to milestone C.
