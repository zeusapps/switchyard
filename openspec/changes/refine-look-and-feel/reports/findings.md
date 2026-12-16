# Findings: refine-look-and-feel

Orchestrator-owned ledger. Preserve entries and dated history across rechecks, resumption and archive.

## Current orchestrator

- Client / version: Claude Code 2.1.348
- Session identity: 750b5630-f3ca-4769-9d90-59f9c2046921
- Since (UTC): 2026-12-16 17:43
- Previous owner: none

The user plans to continue in Codex if this session runs out of tokens. That is the agreed hand-off: a Codex session that the user starts for this change may take over the marker without asking again. [handoff.md](handoff.md) has the current state.

## Gates

- Gate A: the user approved the plan on 2026-12-16 and asked for an implementation in phases. A phase is one task group.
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

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.4, Selecting a commit | warning | Yes: files lose their half with the specified co-authors | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.1, Consistent controls | warning | Yes: most themes of phase 2 would hide the pressed state | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 2.2, Readable in every theme | warning | Yes, in phase 2: that requirement arrives there | assigned | Phase 2, task 2.2 | Pending |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 2.2, 2.3, Color themes | suggestion | Yes, in phase 2: a theme cannot correct the lanes otherwise | assigned | Phase 2, tasks 2.2 and 2.3 | Pending |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.2 | suggestion | No | deferred | Follow-up | Pending |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | No | deferred | Follow-up | Pending |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 1.1, Consistent controls | suggestion | Yes: agreed acceptance asks for the same look | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 1.3 | suggestion | Yes: repository content is untrusted and can freeze the window | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-009 | [Analysis 1](analysis-001.md) | 1.4 | suggestion | No | deferred | Follow-up | Pending |
| ANALYSIS-010 | [Analysis 1](analysis-001.md) | 1.4 | suggestion | Yes for the comparison, which is missing evidence; no for the pictures | verified | Build 2 | [QA 2](qa-002.md) |
| ANALYSIS-011 | [Analysis 1](analysis-001.md) | 2.2, 3.1 | suggestion | Yes, in phase 2: the mapping needs a defined meaning | assigned | Phase 2, task 2.2 | Pending |
| QA-001 | [QA 1](qa-001.md) | 1.4, Selecting a commit | warning | Yes | duplicate | See ANALYSIS-001 | [QA 2](qa-002.md) |
| QA-002 | [QA 1](qa-001.md) | 1.4, Selecting a commit and Stashes in the graph | warning | Yes: content that was shown before is lost | verified | Build 2 | [QA 2](qa-002.md) |
| QA-003 | [QA 1](qa-001.md) | 1.2, Merge node | suggestion | No | dismissed | None | Not needed |
| QA-004 | [QA 1](qa-001.md) | 1.1, Consistent controls | suggestion | Yes: the requirement asks for a name on hover | verified | Build 2 | [QA 2](qa-002.md) |
| QA-005 | [QA 1](qa-001.md) | 1.1 | suggestion | No | deferred | Follow-up | Not needed |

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

## Completion assessment

Not started.
