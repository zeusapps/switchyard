Ledger format: 1

# Ledger: adopt-crew

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-21T18:10Z
- Stage: 2. Build: groups 1 and 2 done; task 2.2 waits for the user
- Target: `head=9ab5734 baseline=715dfb2 files=7 diff=dcd720624415 untracked=0/e3b0c44298fc`
- Waiting for the user: a decision on each comparison row (CMP-001 to CMP-019), the three items outside the compared files, and the settings
- Next: record the decisions, then group 3 (profile and rules)

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-21 (Crew repository)
- Since (UTC): 2026-12-21
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-21 | Switchyard moves to Crew next ("I think we can update Switchyard repo"), the first repository of Crew's step 7 | This change is planned |
| 2026-12-21T18:05Z | Gate A: the plan approved | Groups 1 and 2 may start; no file outside the change folder changes before task 2.2 |
| 2026-12-21T18:05Z | The change is step 8f of `docs/roadmaps/v1.md`, before 8b | Row 8f added (commit `9ab5734`); 8b stays next after it |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| build-1 | developer | Claude Code 2.1.353 / claude-sonnet-5-5 | none | 1.2 | `715dfb2`, identity above | 2026-12-21T18:10Z | 2026-12-21T18:12Z | handed off | `before-crew/`, `reports/handoff-build-1.md` | none |
| compare-1 | code-analyzer | Claude Code 2.1.353 / claude-opus-5-5, effort high | none | 2.1 | `715dfb2`, identity above | 2026-12-21T18:10Z | 2026-12-21T18:19Z | handed off | `reports/comparison.md` | CMP-001 to CMP-099 |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

No runs yet.

## History

### 2026-12-21 · Plan

- The PM planned the change from Bell Tower's adoption (archived `adopt-crew` there) and Crew's "Adoption in a repository". Switchyard has no spec of its agent workflow, so the change sets `skip_specs: true`. Crew is already installed on this machine, so the plan has no install group.

### 2026-12-21T18:05Z · Gate A

- The user approved the plan and the placement as step 8f. The PM tagged `715dfb2` as `pre-crew` (task 1.1) and committed row 8f.
- build-1 and compare-1 start at the same time: they write different paths, and the comparison reads the local files in the working tree, which group 1 does not change.

### 2026-12-21T18:15Z · build-1 handed off

- 21 files copied from `715dfb2` and 37 generated OpenSpec files listed, 58 manifest rows. The PM checked each row's SHA-256 against `git show 715dfb2:<path>` and each copy against its row with its own script: 58 rows, no mismatch. Task 1.2 done. Identity after: `head=9ab5734 baseline=715dfb2 files=30 diff=f0ad64e8c379 untracked=23/7f8801e4de84` (the 22 new files of the run plus its handoff, and the PM's ledger and tasks edits).

### 2026-12-21T18:20Z · compare-1 handed off

- `reports/comparison.md`: 19 rows (In Crew 1, Switchyard rule 10, Proposal for Crew 2, Drop 6), the items outside the compared files, and proposed settings. Identity before and after equal. The PM checked the main claim of CMP-007 and CMP-008 in Crew: `roles/developer.md` L26 runs every interface test, and `docs/profile-example.md` L18 says the developer runs both suites when `ui/` changes.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: none yet
- Commit: not yet committed; CI not run
- OpenSpec tasks: none done
