Ledger format: 1

# Ledger: act-on-uncommitted

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2027-01-01 13:09
- Stage: 2. Build, group 1 (dev-001 running)
- Target: baseline `566b787`
- Waiting for the user: nothing
- Next: read the diff of group 1, then group 2

## Current orchestrator

- Client / version: Claude Code
- Session identity: 3f419c04-2a97-4e18-be5a-9089026d4375
- Since (UTC): 2027-01-01 13:09
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2027-01-01 13:09 | Gate A: the user approved the plan after an outline of the two menus, the one `.gitignore` at the top of the checkout, and what is left out; the build starts at once, before step 10j is merged | The change starts from the branch of step 10j and merges after it |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev-001 | developer | Claude Code / sonnet (role default) | none | Group 1, task 1.1 | `566b787` | 2027-01-01 13:09 | | running | the code of group 1 | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2027-01-01 13:09 · Build started

- The planning branch was moved onto the tip of step 10j, because both change the row of the uncommitted changes in the graph. The plan was read against that code and needed no change. When step 10j gets another commit, this branch takes it in.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Not complete.
