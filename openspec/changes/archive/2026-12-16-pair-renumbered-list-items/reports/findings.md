# Findings: pair-renumbered-list-items

Orchestrator-owned ledger. Preserve entries and dated history across rechecks, resumption and archive.

## Current orchestrator

- Client / version: Claude Code 2.1.348
- Session identity: dc57a3fc-04ab-40c4-8546-f60575a003b0
- Since (UTC): 2026-12-16 11:15
- Previous owner: none

## Gates

- Gate A: the user approved the plan on 2026-12-16. Baseline of the implementation is the plan commit `3aeeb192633e4c2c48e259db1874e26d273a5a68`.
- Gate B, push and merge: not requested yet.

## Assignments and reservations

Implementation identities use the paths `docs scripts src tests ui`.

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code, new session | none: role default | 1.1–1.4 | Developer handoff | None | Handed off |
| QA 1 | QA | Claude Code | none: role default | Milestone, 1.1–2.1 | `qa-001.md`, screenshots `qa-001-spaced-list-{light,dark}.png` | QA-001–020 | Received |
| Analysis 1 | Code analyzer | Claude Code | none: role default | Milestone, 1.1–2.1 | `analysis-001.md` | ANALYSIS-001–020 | Received |
| Build 2 | Developer | Claude Code, continued Build 1 session | none: role default | Fix round 1: ANALYSIS-001–006, 008, QA-001, QA-002 | Developer handoff | None | Handed off |
| QA 2 | QA | Claude Code, continued QA 1 session | none: role default | Functional recheck and full suites | `qa-002.md`, screenshots `qa-002-moved-item-{light,dark}.png` | QA-021–030 | Received |
| Analysis 2 | Code analyzer | Claude Code, continued Analysis 1 session | none: role default | Structural recheck and generated comparison | `analysis-002.md` | ANALYSIS-021–030 | Received |
| Build 3 | Developer | Claude Code, continued Build 2 session | none: role default | Fix round: ANALYSIS-021, 022, 024, round 1 for each | Developer handoff | None | Handed off |
| QA 3 | QA | Claude Code, continued QA 2 session | none: role default | Functional recheck, full suites, hygiene | `qa-003.md`, screenshots `qa-003-list-{light,dark}.png` | QA-031–040 | Received |
| Analysis 3 | Code analyzer | Claude Code, continued Analysis 2 session | none: role default | Recheck and generated comparison | `analysis-003.md` | ANALYSIS-031–040 | Received |
| Build 4 | Developer | Claude Code, continued Build 3 session | none: role default | Last round: ANALYSIS-031, 032, 033, 036 | Developer handoff | None | Handed off |
| QA 4 | QA | Claude Code, continued QA 3 session | none: role default | Recheck, full suites, hygiene | `qa-004.md`, screenshots `qa-004-code-steps-{light,dark}.png` | QA-041–050 | Received |
| Analysis 4 | Code analyzer | Claude Code, continued Analysis 3 session | none: role default | Recheck and generated comparison | `analysis-004.md` | ANALYSIS-041–050 | Received |
| Build 5 | Developer | Claude Code, continued Build 4 session | none: role default | ANALYSIS-042, one sentence in the architecture note | Developer handoff | None | Handed off |
| QA 5 | QA | Claude Code, continued QA 4 session | none: role default | Docs tier, the sentence and hygiene | `qa-005.md` | QA-051–055 | Received |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.1, Item moved | warning | Yes, breaks a scenario for items with several paragraphs | verified | PM | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.1, Edit beside an insertion | warning | Yes, design decision 2 | verified | PM | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.1 | warning | Yes, regression with false replacements | verified | PM | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.1 | warning | Yes, changes results outside the plan | verified | PM | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.1, first design risk | warning | Yes if the correction is small, see triage | verified | PM | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | No, taken along in the same lines | verified | PM | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | No, known limitation | deferred | PM | Reconsider if real lists exceed 200 items |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 1.4 | suggestion | Yes, task 1.4 asks for true text | verified | PM | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-021 | [Analysis 2](analysis-002.md) | 1.1 | warning | Yes, regression in ordinary edits | verified | PM | [Analysis 3](analysis-003.md), [QA 3](qa-003.md) |
| ANALYSIS-022 | [Analysis 2](analysis-002.md) | 1.1, Renumbered list | warning | Yes | verified | PM | [Analysis 3](analysis-003.md), [QA 3](qa-003.md) |
| ANALYSIS-023 | [Analysis 2](analysis-002.md) | Design decision 2 | suggestion | No, older than this change | deferred | PM | Next change to the rendered model |
| ANALYSIS-024 | [Analysis 2](analysis-002.md) | 1.1, Heavily rewritten paragraph | warning | Yes, regression | verified | PM | [Analysis 3](analysis-003.md), [QA 3](qa-003.md) |
| ANALYSIS-031 | [Analysis 3](analysis-003.md) | 1.1, Item moved | warning | Yes, user decision of 2026-12-16 | verified | PM | [Analysis 4](analysis-004.md), [QA 4](qa-004.md) |
| ANALYSIS-032 | [Analysis 3](analysis-003.md) | 1.1, Item moved | warning | Yes, user decision of 2026-12-16 | verified | PM | [Analysis 4](analysis-004.md), [QA 4](qa-004.md) |
| ANALYSIS-033 | [Analysis 3](analysis-003.md) | 1.1 | suggestion | No, taken along | verified | PM | [Analysis 4](analysis-004.md), [QA 4](qa-004.md) |
| ANALYSIS-034 | [Analysis 3](analysis-003.md) | 1.1 | suggestion | No, known limitation | deferred | PM | Next change to the rendered model |
| ANALYSIS-035 | [Analysis 3](analysis-003.md) | 1.1 | suggestion | No, rare | deferred | PM | Next change to the rendered model |
| ANALYSIS-036 | [Analysis 3](analysis-003.md) | 1.4 | suggestion | Yes, task 1.4 asks for true text | verified | PM | [Analysis 4](analysis-004.md), [QA 4](qa-004.md) |
| ANALYSIS-041 | [Analysis 4](analysis-004.md) | 1.1 | suggestion | No, one stop more with the same text | deferred | PM | Next change to the rendered model |
| ANALYSIS-042 | [Analysis 4](analysis-004.md) | First design risk | warning | Code accepted by the PM, reported to the user at gate B; the text must say it | verified | PM | [QA 5](qa-005.md) |
| ANALYSIS-043 | [Analysis 4](analysis-004.md) | 1.1 | suggestion | No, very rare | deferred | PM | Next change to the rendered model |
| QA-001 | [QA 1](qa-001.md) | 1.1 | warning | Yes | duplicate | PM | ANALYSIS-001 |
| QA-002 | [QA 1](qa-001.md) | 1.1 | warning | Yes | duplicate | PM | ANALYSIS-004 |
| QA-021 | [QA 2](qa-002.md) | 1.1 | warning | No, known limitation | deferred | PM | [QA 3](qa-003.md), 4 stops as before this change |
| QA-022 | [QA 2](qa-002.md) | 1.1 | suggestion | See ANALYSIS-032, its cause | duplicate | PM | ANALYSIS-032 |
| QA-031 | [QA 3](qa-003.md) | 1.1 | suggestion | No, rare and one stop more | deferred | PM | Next change to the rendered model |

## History

### Build 1

Build 1 handed off `head=3aeeb19 baseline=3aeeb19 files=4 diff=179897fff7d8 untracked=0/e3b0c44298fc`, and the PM confirmed the identity. The developer reported on Windows, with the project-local SDK 10.0.115, that the Release build, format, 311 .NET tests, 428 interface tests and the full Edge suite passed, with 194 passed and 20 skipped. The 410 existing interface tests are unchanged.

An item inserted at the top of 3, 5 and 12 spaced items gives 1 stop, before 4, 6 and 13. With one later item also edited, 5 and 12 items give 2 stops, before 6 and 14. The line kinds come from real Git diffs. The PM inspected the light and dark captures: only the new item is marked, and the others show their new numbers.

The PM read the diff and asks both reviewers to check two points:

- Every pair of a list in which any item was paired by text, also one made from context or shared words, then pairs its children by position when their number and kinds match. An item that loses its first paragraph and gains a last one could show false replacements.
- Context lines of only `>` and spaces no longer anchor anything. This goes beyond the plan and also reaches quotes without numbered lists, and code.

The developer names two limits. Items that read the same, or that repeat the same second paragraph, can give 3 stops, because Git itself reports the repeated lines as context. Nothing is hidden. The reviewers compare both with the version before.

### QA 1 and Analysis 1 triage

Both reviews cover the unchanged target. [QA 1](qa-001.md) passed the Release build, format, 311 .NET tests, 428 interface tests, the full Edge suite and the Markdown spec on WebKit for Windows. All four list scenarios hold for items with one paragraph. [Analysis 1](analysis-001.md) compared 48,000 distinct generated documents with the version before: 3,277 have fewer stops and 311 have more. The PM inspected the light QA capture.

- Both points that the PM raised are defects. Pairing parts by position is replaced by the pairing order of the list, and the `>` rule is limited to numbered items. Design decision 2 now says so.
- ANALYSIS-005 is the only change that the new pairing hides. The analyzer advises a known limitation because it appeared in 1 of 48,000 documents. The design says that every changed line leads to a mark, so the PM asks for a small correction, and for a report instead if it needs more than a few lines.
- ANALYSIS-006 is a suggestion in the same lines, removes duplicate code and was measured as identical, so Build 2 takes it along.
- ANALYSIS-007 is the limit that design decision 1 sets. It is no worse than before.

### Build 2

Build 2 handed off `head=3aeeb19 baseline=3aeeb19 files=4 diff=aae9586dc414 untracked=0/e3b0c44298fc`, and the PM confirmed the identity. The developer reported on Windows that the Release build, format, 311 .NET tests, 435 interface tests and the full Edge suite passed, with 194 passed and 20 skipped. No earlier test changed.

Stops before this change, in Build 1 and now: a moved two-paragraph item 4, 3 and 2; an item that gains a paragraph beside an insertion 4, 4 and 2; one that loses a paragraph 5, 3 and 2; shifted paragraphs 6, 4 and 3; a rewritten quote 2, 4 and 2. ANALYSIS-005 took about six lines, and its input shows both changes again.

The developer measured 2 stops in Build 1 for an insertion at the top with the last item removed, where Analysis 1 measured 3. The reviewers repeat the analyzer's exact input.

### QA 2 and Analysis 2 triage

Both reviews cover the unchanged target `diff=aae9586dc414` and verify every finding of the first round on its exact input. [QA 2](qa-002.md) passed all suites on Windows and the Markdown spec on WebKit for Windows. [Analysis 2](analysis-002.md) found no hidden change and no new unexplained mark in 72,000 documents, but advises against the merge for three findings. The measurements of 2 and 3 stops in Build 1 were both right, because the inputs differ. The moved-item case guards the rule.

- ANALYSIS-021 follows from the PM's decision to correct ANALYSIS-005 against the analyzer's advice. The rule also marks text that is drawn elsewhere. Build 3 narrows it to the case it was made for. If that fails, the PM asks the user whether to accept ANALYSIS-005 instead.
- ANALYSIS-022 and ANALYSIS-024 get the analyzer's narrow rules, now in design decision 2.
- ANALYSIS-023 is older, also reaches documents without numbered lists, and is deferred.
- QA-021: two items that swap across an unchanged item are two moves, so one removal and one addition cannot describe them. The scenario Item moved now says neighboring items, which is what it was written for. The case with two paragraphs shows 6 stops where it was 4. It is rare and hides nothing, so the PM accepts it and has it remeasured.
- This is the last fix round before the PM brings the user a choice.

### Build 3

Build 3 handed off `head=3aeeb19 baseline=3aeeb19 files=4 diff=a28ad56e8446 untracked=0/e3b0c44298fc`, and the PM confirmed the identity. The developer reported on Windows that the Release build, format, 311 .NET tests, 439 interface tests and the full Edge suite passed, with 194 passed and 20 skipped. No earlier test changed.

Stops before this change, in Build 2 and now: a heading put into a list with an edited item 2, 4 and 2; a paragraph split or joined 1, 3 and 1; an item that goes from 9 to 10 with nested bullets 3, 5 and 1; a word edit beside a rewritten paragraph 2, 3 and 2. QA-021 is back to 4 stops, as before this change. 2,280 documents without a numbered list match the version before, apart from the final-newline rule of design decision 3.

### Analysis 3 triage

[Analysis 3](analysis-003.md) sees nothing that blocks the merge and verifies ANALYSIS-021, 022 and 024 on the unchanged target `diff=a28ad56e8446`. It found no hidden change in 72,000 new documents. ANALYSIS-031 and 032 each break the scenario Item moved for one kind of list. The PM announced that a further round needs the user's choice, so both wait for it. The PM recommends one last build of about three lines with ANALYSIS-033, and the corrected architecture sentences.

### QA 3

[QA 3](qa-003.md) passed on the unchanged target `diff=a28ad56e8446`: all suites on Windows, the Markdown spec on WebKit for Windows, content hygiene, and evidence for all 12 scenarios of the changed requirement. Its scenario Item moved covers items without code blocks and outside quotes; ANALYSIS-031 and 032 cover the rest and wait for the user.

### Decision on the last round

On 2026-12-16 the user chose to correct ANALYSIS-031 and 032 in one last round instead of accepting them. The PM commits the reviewed Build 3 target locally first. If Build 4 makes anything worse, its code is dropped, that commit stands, and only the architecture sentences are corrected.

### Build 4

The PM committed the reviewed Build 3 target locally as `ce4d07c`. Build 4 returned `head=ce4d07c baseline=3aeeb19 files=4 diff=55fde6778585 untracked=0/e3b0c44298fc`, which against `ce4d07c` is `diff=7dc52fbea08f`. The PM confirmed both and read the product diff, 3 lines net. The developer reported that all Windows checks passed, with 442 interface tests, and that no earlier test changed. Swapped neighbors with code went from 4 stops to 2, the last two items of a quoted list from 4 to 2, and the table from 2 to 1.

The developer reported the round as partial, because the stop rule applies in the strict sense: of 3,000 generated numbered documents 406 have fewer stops than in Build 3 and 3 have more. In the one that the developer described, the extra stops replace a false pairing. The PM does not drop the round on the count alone and does not keep it on the developer's word. Both reviewers judge the documents that became worse. If they are real defects in plausible documents, the round is dropped. The user is told either way.

### QA 4 and Analysis 4 triage

Both reviews cover the unchanged target `diff=55fde6778585`. [Analysis 4](analysis-004.md) recommends keeping the round: 804 of 72,000 documents have fewer stops than in Build 3 and 7 have more, with no new hidden text or unexplained mark. In 20,000 generated guides with code, documents with a false replacement fall from 3,601 to 592. [QA 4](qa-004.md) has no findings, passed all suites on Windows, and found none of 2,373 documents worse than Build 3. Its documents have no code or tables inside items, so the analyzer's judgment covers those.

The PM keeps Build 4. The documents that became worse are longer views of the same text, or lists whose steps repeat the same text. The PM inspected both QA captures. ANALYSIS-042 is an accepted exception, because it affects no text and lists outside quotes already behave this way. Design and architecture must say so, and the user hears it at gate B.

### Build 5

Build 5 changed one sentence in `docs/architecture.md` and returned `head=ce4d07c baseline=3aeeb19 files=4 diff=c34df385a3f5 untracked=0/e3b0c44298fc`. The PM confirmed it. Code and tests alone are `files=3 diff=f639796d7847`; their files were last written before QA 4 and Analysis 4 reported on them, so those results still apply.

### QA 5 and acceptance

[QA 5](qa-005.md) has no findings on `diff=c34df385a3f5`. The PM accepts tasks 1.1 to 1.4 and 2.1 and commits the target locally. Push and merge wait for the user at gate B, who also hears about ANALYSIS-041 and 042. macOS is unverified until Validate runs on the pushed commit.

### Gate B

The PM packaged `7bf8be5` with `scripts/build.ps1`, and the smoke test opened its window on Windows. On 2026-12-16 the user approved the push, and the merge if the checks pass on Windows and macOS. The user was told about ANALYSIS-041, ANALYSIS-042, QA-021 and the lists whose steps repeat the same text. The branch was pushed at `7bf8be5`, and Validate run 49822428659 checks it.

### Validate on the pushed branch

Run 49822428659 on `7bf8be5`: Windows passed with 311 .NET, 442 interface and 194 browser tests, 20 skipped. The macOS job was cancelled twice before its first step, because GitHub did not assign a machine ("not acquired by Runner", with a notice about macOS arm64 capacity). No macOS test has run on this commit. The PM retries the job on the same commit at intervals, and does not merge before it passes.

### Validate turned off

On 2026-12-16 the user asked to stop the GitHub builds, because the build minutes are almost used up. The PM stopped the macOS retries before another one started and disabled the Validate workflow on GitHub, so pushes start no run. The workflow file is unchanged. macOS stays unverified for `7bf8be5`, so the condition of the merge approval is not met and the user decides about the merge again.

### Merge and closure

On 2026-12-16 the user approved the merge without the macOS check and asked not to push. The PM merged `7bf8be5` into the local `main` by fast-forward, updated the roadmap, synced the specification and archived the change. The macOS check of this step is open and recorded in the roadmap.
