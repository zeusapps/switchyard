Ledger format: 1

# Ledger: readme-screenshots

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-21T23:08Z
- Stage: 3. Review: code analyzer running; QA follows when the machine is free
- Target: base `e803b47`
- Waiting for the user: nothing until gate B
- Next: group 1 with the developer

## Current orchestrator

- Client / version: Claude Code 2.1.354
- Session identity: Claude Code main session of 2026-12-21 (PM)
- Since (UTC): 2026-12-21T23:05Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-21T22:55Z | Approved the overnight plan ("okay, so mac build and images"), which builds step 8c in its own worktree with the PM's choices recorded and stops at gate B with nothing pushed; this counts as gate A for 8c. Asked for a release after 8b and 8c | Build may start; push, merge and release wait for the user |
| 2026-12-21T23:30Z | Gate B given in advance: "you have my approval to fix and the release it", with version 0.1.2 ("0.1.2 - we don't deliver anything valuable") | Merge into `main` once the change's completion criteria hold and Validate is green; then release 0.1.2 from a green `main` |
| 2026-12-21T23:35Z | "8c - there is nothing to judge. please add nice pictures from the app to the Readme. Review and update the description if needed. That's all. We can always change it if i don't like it" | No taste stop at gate B for 8c; the README's description is reviewed and updated where needed (design decision 7, task 2.1) |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code 2.1.354 / role default | none | Tasks 1.1-1.3, 2.1 | `6757103`, `files=0` | 2026-12-21T23:45Z | 2026-12-22T00:05Z | handed off | inline handoff and the pictures | none |
| Analysis 1 | Code analyzer | Claude Code 2.1.354 / role default | none | Final review of the change | `0b8efe3` committed, clean | 2026-12-22T00:25Z (clock: about 23:05Z) | 2026-12-21T23:12Z | handed off | [analysis-001](analysis-001.md); identity unchanged before and after | ANALYSIS-001 to 040 (009 to 040 unused) |
| Build 2 | Developer | Claude Code 2.1.354 / role default | none | Fix round: ANALYSIS-001, 002, 008 | `50d3b06`, `files=13 diff=3b962c76de87` | 2026-12-21T23:12Z | 2026-12-21T23:15Z | handed off | inline handoff; committed as `3db0dcd`, pictures retaken from it as `6197dc5` | none |
| QA 1 | QA | Claude Code 2.1.354 / role default | none | Final review of the change, with rechecks of ANALYSIS-001, 002, 008 and the full browser suite once | `6197dc5`, head=6197dc5 baseline=e803b47 files=13 diff=071310f5dcf8 untracked=0/e3b0c44298fc | 2026-12-21T23:15Z | | running | `reports/qa-001.md` | QA-001 to 040 |

## Findings

Open 3 (awaiting verification) · deferred 5 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 1.3, design 5 | warning | yes: task 1.3 requires no outside request, and the proxy only holds when the spec runs first in its process | awaiting-verification | Build 2 | pending: QA 1 |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 2.1 | warning | yes: the README states that steps 1 to 8 are done, which is not true (8b, 8d, 8e open; 10 done) | awaiting-verification | Build 2 | pending: QA 1 |
| ANALYSIS-008 | [analysis-001](analysis-001.md) | 1.2 | suggestion, taken with the fix round | no: the status bar shows a commit that is not in the branch (the PM squashed the picture commits); fixed by taking the pictures once after the fix commit, with no squash | awaiting-verification | Build 2 and PM | pending: QA 1 |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no | deferred | unassigned | n/a |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no | deferred | unassigned | n/a |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 1.1 | suggestion | no | deferred | unassigned | n/a |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | design 2 | suggestion | no: taste; the user said the pictures can change later | deferred | unassigned | n/a |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | design 2 | suggestion | no: taste, as 006 | deferred | unassigned | n/a |

## History

### 2026-12-21T23:08Z · Planned

- Seven design decisions made in the user's place (design.md), to be shown at gate B: no window frame, four views in both schemes, `<picture>` by color scheme, 1280 × 800 at scale 2 within 4 MB, fictional demo content with no outside requests, default themes, and the README's Status rewritten.

### 2026-12-22T00:10Z · Build 1 received and committed

- 8 pictures (2560 × 1600, 2.64 MB), capture spec, script, README (description, Pictures section, Status, Mac sentence), `docs/development.md`. Checks on Windows: capture writes 8 files with the variable and skips without it; the script works; README links exist; no outside request (the browser refuses other hosts and the spec fails on any; the backend's picture lookups go to a refusing local proxy, logged as refused for gravatar.com).
- Deviation from design decision 5, accepted by the PM: author picture lookups are on and refused at a local proxy, because with lookups off the built-in Claude mark does not show. Fixed proxy port 47831 (a known limitation).
- The PM looked at the pictures: no path, name or address of this machine; the demo content reads well. The PM committed the code (`9bb76d7`), then took the pictures again from the committed tree (status bar without "modified") and committed them once (`0b8efe3`).
- A stray empty folder `D:\tmp-shots` made by the developer; its removal was refused by the safety check; left for the user.

### 2026-12-21T23:12Z · Correction of times

- The PM wrote the times from 2026-12-21T22:31Z on without reading the clock, and they ran ahead (up to 2026-12-22T00:25Z). The clock reads 2026-12-21T23:12Z now. Those times keep their order but not their value; from here on every time is read from the clock.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: all
- Commit: not yet committed; CI: not run
- OpenSpec tasks: none done
