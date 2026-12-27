Ledger format: 1

# Ledger: share-worktree-history

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 19:10
- Stage: 2. Build (Build 1 runs: group 1, tasks 1.1 and 2.1-2.5)
- Target: head=b46d5b6 baseline=97564f6 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc (before the build)
- Waiting for the user: nothing
- Next: read the handoff of Build 1; then Build 2 for group 2 (tasks 3.1, 4.1-4.3); then the final review by QA and the code analyzer

## Current orchestrator

- Client / version: Claude Code 2.1.358
- Session identity: PM session of the evening of 2026-12-27
- Since (UTC): 2026-12-27 18:10
- Previous owner: Claude Code, PM session of the night of 2026-12-27, which wrote the first plan

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-27 | The app is not slow and used about 220 MB with several repositories open, so the saving alone is not the reason for the step. The user keeps the step as the one source of a repository's history, read once for all its tabs, and as the base for step 9g, which is planned later as a separate feature | The proposal's reason and two parts of the design are revised; the behavior, the spec and the tasks stay |
| 2026-12-27 | The user confirmed the three revisions of the plan and the new wording of design decision 4 | Written on the branch |
| 2026-12-27 19:00 | Start step 9d while the close of step 9f waits for a macOS runner of GitHub | The PM brought the branch onto `main` and wrote the brief |
| 2026-12-27 19:08 | Gate A: the plan is approved, and the build may start | Build 1 starts |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / role default | none | Group 1: tasks 1.1, 2.1-2.5 | `97564f6`, identity files=0 | 2026-12-27 19:10 | | running | handoff in History | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No review has run yet.

## History

### 2026-12-27 19:10 · Plan revised, gate A, Build 1 assigned

- The first plan was written in the night of 2026-12-27 and approved then by the PM in the user's place. The user was back before any build, and the reason of the step changed, so the PM asked the user for gate A. The user approved.
- The branch was brought onto `main` at `97564f6`, which holds steps 9b and 9f. The roadmap row keeps `main`'s text with the link to this change. `openspec validate --strict` passes.
- The build runs in the main checkout. The planning worktree in the temporary folder of an earlier session now holds `main`, for the records of step 9f's close.
- No visible check applies: the change touches neither the window host, the startup of the window nor the packaging.
- Two groups that touch the same files, so one developer run after the other. Review settings of the profile: no group reviews; the final review by QA and the code analyzer.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none yet
- Acceptance: not yet judged
- Findings: none yet
- Gaps not verified: everything; the build has just started
- Commit: not yet committed. CI: not run
- OpenSpec tasks: 0 of 11 done
