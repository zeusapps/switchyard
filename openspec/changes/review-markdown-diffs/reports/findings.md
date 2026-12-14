# Findings for review-markdown-diffs

## Current orchestrator

- Claude Code 2.1.347, session bda942d7-39be-4fe6-a680-f844c61e59b4
- Since 2026-12-14 21:12 UTC, taken over from the [handoff](handoff-2026-12-14.md) after the user said to continue. Released at the user's request at the end of the day after Build 14. The next session may take over using the [handoff](handoff-2026-12-15.md).
- Previous owner Codex CLI 0.177.4, session 01a274d3-0822-7be2-a091-732476a75827, paused and released at 20:53 UTC by user request. Before that 01a273f4-6e2b-7140-a094-03a1ddeb2821, stopped at the usage limit.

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
| QA 6 | QA | Claude Code role default | Role default | Build 14 fix recheck and completion | [QA report](qa-006.md), screenshots `qa-006-{mixed,lists,rewrite,table}-{light,dark}.png` | QA-101–120 | Reserved |
| Analysis 6 | Code analyzer | Claude Code role default | Role default | ANALYSIS-081–085, ANALYSIS-090 recheck | [Analysis](analysis-006.md) | ANALYSIS-101–120 | Reserved |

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
| PM-005 | Windows trial on `3eb2b87` | 3.2 | warning | Yes | awaiting-verification | Developer | QA 5 and Analysis 5 passed presentation, QA 6 and Analysis 6 final |
| PM-006 | Windows trial on `3eb2b87` | 3.3 | warning | Yes | awaiting-verification | Developer | QA 5 and Analysis 5 passed presentation, QA 6 and Analysis 6 final |
| PM-007 | Windows trial on `3eb2b87` | 3.2 | warning | Yes | awaiting-verification | Developer | QA 5 and Analysis 5 passed presentation, QA 6 and Analysis 6 final |
| PM-008 | Windows trial on `3eb2b87` | 3.2, 3.3 | warning | No | dismissed | PM | User confirmed the active selection |
| PM-009 | Windows trial on `3eb2b87` | 3.2 | warning | Yes | awaiting-verification | Developer | QA 5 and Analysis 5 passed presentation, QA 6 and Analysis 6 final |
| PM-010 | Windows trial on `3eb2b87` | 2.3, 3.2 | warning | Yes | awaiting-verification | Developer | QA 5 and Analysis 5 passed presentation, QA 6 and Analysis 6 final |
| QA-081 | [QA 5](qa-005.md) | 3.2 | suggestion | Yes, within PM-007 | awaiting-verification | Developer | QA 6 and Analysis 6 |
| QA-082 | [QA 5](qa-005.md) | 2.2, 3.2 | suggestion | Duplicate of ANALYSIS-083 | duplicate | PM | ANALYSIS-083 |
| QA-083 | [QA 5](qa-005.md) | 3.3 | suggestion | Yes, narrow regression from PM-005 | awaiting-verification | Developer | QA 6 and Analysis 6 |
| QA-084 | [QA 5](qa-005.md) | Spec | suggestion | No | verified | PM | Spec wording corrected by PM |
| PM-011 | [Mixed capture](../screenshots/qa-005-mixed-light.png) | 2.2, 2.4 | warning | Yes, smallest meaningful unit | awaiting-verification | Developer | QA 6 and Analysis 6 |
| PM-012 | [Mixed capture](../screenshots/qa-005-mixed-light.png) | 3.2 | warning | Yes, PM-005 readability | awaiting-verification | Developer | QA 6 and Analysis 6 |
| ANALYSIS-081 | [Analysis 5](analysis-005.md) | 2.2, 2.3, 3.3 | warning | Yes, regression | awaiting-verification | Developer | QA 6 and Analysis 6 |
| ANALYSIS-082 | [Analysis 5](analysis-005.md) | 2.2, 2.3 | warning | Yes, unchanged context once | awaiting-verification | Developer | QA 6 and Analysis 6 |
| ANALYSIS-083 | [Analysis 5](analysis-005.md) | 2.2, 2.4, 3.2 | warning | Yes, unchanged context once and nested task state | awaiting-verification | Developer | QA 6 and Analysis 6 |
| ANALYSIS-084 | [Analysis 5](analysis-005.md) | 2.3, 3.3 | warning | Yes, single stop required | awaiting-verification | Developer | QA 6 and Analysis 6 |
| ANALYSIS-085 | [Analysis 5](analysis-005.md) | 3.2 | warning | Yes, PM-007 rule | awaiting-verification | Developer | QA 6 and Analysis 6 |
| ANALYSIS-086 | [Analysis 5](analysis-005.md) | 3.3 | suggestion | No | deferred | PM | Follow-up |
| ANALYSIS-087 | [Analysis 5](analysis-005.md) | 3.2, 3.3 | suggestion | No | deferred | PM | Follow-up |
| ANALYSIS-088 | [Analysis 5](analysis-005.md) | 2.5, 4.1 | suggestion | No | deferred | PM | Follow-up |
| ANALYSIS-089 | [Analysis 5](analysis-005.md) | 2.3 | suggestion | No | deferred | PM | Follow-up |
| ANALYSIS-090 | [Analysis 5](analysis-005.md) | 2.3 | warning | Yes, never silently omit a change | awaiting-verification | Developer | QA 6 and Analysis 6 |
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

## Completion assessment

- The original assignment used diff `012c28035138`. The architecture note changed at 14:49:52 UTC before either reviewer began. Both reviewers and PM confirmed corrected diff `b8f2f06ccaf4` and identical untracked hashes. No product file changed between captures.
- The final Windows browser run passed 176 cases with no failures. The 20 optional skips comprise 18 screenshot probes and two measurement suites from prior steps. Separate QA captures and the new Markdown performance cases ran. The final targeted five-run medians are recorded in [architecture](../../../../docs/architecture.md).
- [Analysis 3](analysis-003.md) verifies the seven blocking corrections. The six content scan alerts were false positives. ANALYSIS-006 remains a nonblocking cleanup for future work on word alignment.
- The PM verified a single active outline, clear separation of word edits, table column alignment, nested checkboxes, literal indentation and old/new order in all four final browser captures. No user trial was claimed.
- [QA 3](qa-003.md) and [Analysis 3](analysis-003.md) agree on the final 32-file target. Both reviews found no new defects. The PM reviewed the [final Windows window](../screenshots/qa-003-window.png) and confirmed the visible replacement. QA independently checked the scan alerts and the two additional natural-language matches in Analysis 2 and Analysis 3. Content hygiene passed.
- The Windows trial identified PM-003 and PM-004. [QA 4](qa-004.md) and [Analysis 4](analysis-004.md) independently verified both corrections against the same three files. Both reported no findings. QA confirmed content hygiene and reviewed the six [wide](../screenshots/qa-004-wide-dark.png), [mixed](../screenshots/qa-004-mixed-dark.png) and [narrow](../screenshots/qa-004-narrow-light.png) captures across both themes. QA 3 and Analysis 3 still cover the unchanged model, source view, application state, backend and window host.
- The second Windows trial used `3eb2b87` on `change/review-markdown-diffs`. Before the trial, tasks 1.1–4.2 were complete, covering all 13 requirements and 44 scenarios. Tasks 4.3 and 4.4 require the approved push, Validate run, merge and roadmap update. Record the branch commit and Validate run at closure.
- Push, Validate on Windows and macOS, merge and roadmap closure await user approval. The physical Mac trial belongs to milestone C.
