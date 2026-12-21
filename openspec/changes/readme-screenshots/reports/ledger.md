Ledger format: 1

# Ledger: readme-screenshots

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-21T23:08Z
- Stage: 2. Build: group 1 with the developer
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
| Build 1 | Developer | Claude Code 2.1.354 / role default | none | Tasks 1.1-1.3, 2.1 | `6757103`, `files=0` | 2026-12-21T23:45Z | | running | inline handoff and the pictures | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No reports yet.

## History

### 2026-12-21T23:08Z · Planned

- Seven design decisions made in the user's place (design.md), to be shown at gate B: no window frame, four views in both schemes, `<picture>` by color scheme, 1280 × 800 at scale 2 within 4 MB, fictional demo content with no outside requests, default themes, and the README's Status rewritten.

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
