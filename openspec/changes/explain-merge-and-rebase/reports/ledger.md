Ledger format: 1

# Ledger: explain-merge-and-rebase

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-24T02:30Z
- Stage: 3. Recheck of fix round 1
- Target: base `4bb3398`, the commit "Step 8j: final reviews start"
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
| 2026-12-24T02:05Z | Chosen by the PM: the app speaks of a force push only when the branch's own remote branch has the commits, also in the older question before a rebase, and a rebase that changes nothing asks nothing (other option: the old words, which were untrue in these cases) | To be shown at gate B; the spec of the change says it |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code / role default | none | Tasks 1.1-1.5, 2.1 | the commit "Step 8j: build starts" | 2026-12-23T23:13Z | 2026-12-24T00:57Z | handed off | inline handoff; target `head=08bf104 files=26 diff=038ad7e31502 untracked=9/93e5ff0a1f33` (PM re-ran it, matches) | none |
| Build 2 | Developer | Claude Code / role default | none | Two points of the PM on Build 1, see History | the commit "Merge and rebase are explained with pictures" | 2026-12-24T00:57Z | 2026-12-24T01:10Z | handed off | inline handoff; target `head=310752d files=26 diff=95dc41900d30` (PM re-ran it, matches) | none |
| qa-001 | QA | Claude Code / role default | none | Final review of the whole change, with the full browser suite in Edge | the commit "Step 8j: final reviews start" | 2026-12-24T01:10Z | 2026-12-24T02:05Z | completed: five warnings | `reports/qa-001.md` | QA-001 to QA-030 |
| analysis-001 | Code analyzer | Claude Code / role default | none | Final review of the whole change | the commit "Step 8j: final reviews start" | 2026-12-24T01:10Z | 2026-12-24T02:05Z | completed: two warnings | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-030 |
| Build 3 | Developer | Claude Code / role default | none | Fix round 1: QA-001 to QA-007, ANALYSIS-001 to 003 | the commit "Step 8j: final reviews triaged" | 2026-12-24T02:05Z | 2026-12-24T02:30Z | handed off | inline handoff; target `head=91b7664 files=28 diff=aca2cc30ebc4` | none |
| qa-002 | QA | Claude Code / role default | none | Recheck of QA-001 to QA-007 | the commit "Step 8j: fix round 1" | 2026-12-24T02:30Z |  | running | `reports/qa-002.md` | QA-031 to QA-040 |
| analysis-002 | Code analyzer | Claude Code / role default | none | Recheck of ANALYSIS-001 to 003 and of the new reads | the commit "Step 8j: fix round 1" | 2026-12-24T02:30Z |  | running | `reports/analysis-002.md` | ANALYSIS-031 to ANALYSIS-040 |

## Findings

Open 8 · deferred 4 · verified 0 · dismissed 0 · duplicate 2

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [qa-001](qa-001.md) | 1.3 | warning | yes: commits that git keeps are called replaced, with a false force push | fixed | Build 3 | pending |
| QA-002 | [qa-001](qa-001.md) | 1.3, 1.4 | warning | yes: a false force push for another remote branch and for a pull | fixed | Build 3 | pending |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.3, 1.4 | warning | yes: the same as QA-002 | duplicate of QA-002 | Build 3 | pending |
| QA-003 | [qa-001](qa-001.md) | 1.3 | warning | yes: "nothing changes", then a question about rewritten commits | fixed | Build 3 | pending |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 1.1, 1.3 | warning | yes: the same as QA-003 | duplicate of QA-003 | Build 3 | pending |
| QA-004 | [qa-001](qa-001.md) | 1.4 | warning | yes: an old notice opens a window that promises what does not happen | fixed | Build 3 | pending |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.4 | suggestion | no, taken in with QA-004: states of the window that cannot occur | fixed | Build 3 | pending |
| QA-005 | [qa-001](qa-001.md) | 1.4 | warning | yes: in a low window the explanation opens at its end | fixed | Build 3 | pending |
| QA-006 | [qa-001](qa-001.md) | 1.2 | suggestion | no, taken in: a name under the replaced commit | fixed | Build 3 | pending |
| QA-007 | [qa-001](qa-001.md) | 1.2 | suggestion | no, taken in: cut names look the same | fixed | Build 3 | pending |
| QA-008 | [qa-001](qa-001.md) | 1.3 | suggestion | no: contrast of a name in a focused entry, 4.33 to 4.42 instead of 4.5 | deferred | unassigned | pending |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no: two git reads that the counts replace | deferred | unassigned | pending |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.4 | suggestion | no: a pull button says nothing when the tab changes at once; a second read | deferred | unassigned | pending |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 1.2 | suggestion | no: small unused parts | deferred | unassigned | pending |

## History

### 2026-12-23T22:41Z · Planned

- Worktree `explain-merge-and-rebase` made from the plan of step 8i. The build starts after step 8i is built and merged in here.

### 2026-12-24T00:57Z · Built, two points before the reviews

- Build 1, on Windows: Release build with 0 warnings; 1072 .NET tests; 975 interface tests; format; seven specs in Edge 104 passed, 2 skipped; in WebKit 103 passed, 2 skipped, and one new test failed, which was corrected and then passed. After a last small change of the picture's labels only the interface tests, the new specs and the format were run again. The PM looked at the pictures.
- The PM sends two points back. A branch that already has the target through a merge commit is told that a rebase changes nothing, while git copies its commits into a straight line; that is common for a branch that takes in the target by merges, and the warning for pushed commits is missing there too. The word "Now" does not stand over its picture.
- For gate B: a rebase and a merge stand side by side with no recommendation; the menu with three entries scrolls in a window of 600 px height; the number of pushed commits is as of the last fetch.

### 2026-12-24T01:10Z · Build 2: a rebase of a branch with merges

- Shown with git 2.51: a branch that has the target and only plain commits is left alone; with a merge commit of its own git copies its other commits into a line and leaves the merge commit out. The read now counts those merge commits, and the picture, the sentence and the warning follow. "Now" stands over its picture.
- On Windows: Release build with 0 warnings; 1075 .NET tests, three of which run the real rebase; 976 interface tests; format; two specs in Edge 24 passed, in WebKit 21 passed.
- Known limits: with git's setting `rebase.rebaseMerges` git keeps the merges and the picture does not know it; commits that git skips because they are already there are counted.

### 2026-12-24T02:05Z · Final reviews triaged

- qa-001, on Windows: Release build; 1076 .NET tests; 977 interface tests; format; the full browser suite in Edge 740 passed, 2 skipped; the changed views in WebKit 195 passed, 28 skipped. The two failures seen once in step 8i did not come back. Each action was run in throwaway repositories and compared with its picture. Not tried: macOS, a real screen reader, a real window.
- The false words came from the spec of this change and from the older question, so both are corrected there.

### 2026-12-24T02:30Z · Fix round 1 built

- On Windows: Release build; 1085 .NET tests, among them real rebases with a real push to a test repository; 979 interface tests; format; six specs in Edge and in WebKit, 93 passed and 6 skipped in each. The three new browser tests failed on the old build.
- Git keeps the first own commits that already stand on the target; the read now gives exactly that set.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

Not complete: building.
