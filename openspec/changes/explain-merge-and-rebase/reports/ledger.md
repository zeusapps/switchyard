Ledger format: 1

# Ledger: explain-merge-and-rebase

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24T00:57Z
- Stage: 2. Build
- Target: base `13c25a7`
- Waiting for the user: nothing
- Next: final reviews

## Current orchestrator

- Client / version: Claude Code
- Session identity: Claude Code main session of 2026-12-23 (PM)
- Since (UTC): 2026-12-23T22:41Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-23 | Asked for pictures with explanations where merge or rebase is offered | Roadmap step 8j |
| 2026-12-23T22:42Z | Approved the plan of the night's work: this step and step 8i are planned, built and reviewed while the user is away; the PM approves both plans. Pictures are always visible in the drop menu and open from a question in the diverged notice; no recommendation; squash in words only; up to 4 browser workers | No push, merge, archive or release of this step before the user has tried it |
| 2026-12-23T22:42Z | Gate A approved by the PM under that permission. Chosen: the branch menu keeps short entries and opens the window (other option: pictures inside that menu too) | To be shown at gate B |
| 2026-12-23T22:42Z | Chosen by the PM: everyday comparisons in the window (wedding, move, family photo; other option: plain sentences only) | To be shown at gate B |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-1.5, 2.1 | the commit "Step 8j: build starts" | 2026-12-23T23:13Z | 2026-12-24T00:57Z | handed off | inline handoff; target `head=08bf104 files=26 diff=038ad7e31502 untracked=9/93e5ff0a1f33` (PM re-ran it, matches) | none |
| Build 2 | Developer | Claude Code / role default | none | Two points of the PM on Build 1, see History | the commit "Merge and rebase are explained with pictures" | 2026-12-24T00:57Z |  | running |  | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-23T22:41Z · Planned

- Worktree `explain-merge-and-rebase` made from the plan of step 8i. The build starts after step 8i is built and merged in here.

### 2026-12-24T00:57Z · Built, two points before the reviews

- Build 1, on Windows: Release build with 0 warnings; 1072 .NET tests; 975 interface tests; format; seven specs in Edge 104 passed, 2 skipped; in WebKit 103 passed, 2 skipped, and one new test failed, which was corrected and then passed. After a last small change of the picture's labels only the interface tests, the new specs and the format were run again. The PM looked at the pictures.
- The PM sends two points back. A branch that already has the target through a merge commit is told that a rebase changes nothing, while git copies its commits into a straight line; that is common for a branch that takes in the target by merges, and the warning for pushed commits is missing there too. The word "Now" does not stand over its picture.
- For gate B: a rebase and a merge stand side by side with no recommendation; the menu with three entries scrolls in a window of 600 px height; the number of pushed commits is as of the last fetch.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: building.
