Ledger format: 1

# Ledger: browse-openspec-changes

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-30 20:08
- Stage: 2. Build; Build 1 (developer) runs task group 1, the reader
- Target: baseline `9bc82ef`; nothing is built yet
- Waiting for the user: nothing
- Next: when Build 1 hands off, Build 2 for task group 2; the review of the `review` setting comes on the finished change

## Current orchestrator

- Client / version: Claude Code 2.1.358
- Session identity: PM session of 2026-12-30, after the close of step 10d
- Since (UTC): 2026-12-30 17:00
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-30 | The user asked for a view of OpenSpec files in the app, as a mode of the file list beside List, Tree and All files, shown only where the project has OpenSpec. The user looks there for the state of a change, the progress of its tasks and the screenshots of its reviews | Roadmap step 10f |
| 2026-12-30 | List, Tree and All files stay true to git: a folder that git ignores stays hidden there | The mode reads the disk on its own, and the requirement "All files" keeps its text |
| 2026-12-30 | The change of a worktree is found by name, because the name of the branch or of the worktree and the name of the change belong together. A change can be named by its ticket ID, and the branch can have a prefix and a description around that name | The requirement "The change of a worktree"; no brief is read and nothing is pinned by hand |
| 2026-12-30 | A setting of the repository names the place of the OpenSpec folder, relative to the top of the checkout. This was the user's idea. In the first version it does not point outside the checkout | The requirement "The place of the OpenSpec folder" |
| 2026-12-30 | A picture opens one at a time in the first version. The button of the mode stands between Tree and All files. A tab without the folder shows Tree, and OpenSpec stays the remembered mode. The step comes right after step 10e and before steps 9g and 11 | The plan as it is written |
| 2026-12-30 | The user asked for the plans of steps 10e and 10f at once, read the draft of both, and asked to start the plan | This plan; it waits for the user at gate A and is not approved yet |
| 2026-12-30 17:20 | Gate A: the user approved the plan as it is written, after the PM named two choices of its own: a file that git sees as changed opens in the mode as the document and not as a diff, and the key of the mode is `O`. The build comes after step 10e is merged | The build may start once step 10e is on `main` |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default; the handoff confirms the model) | none | Group 1: tasks 1.1-1.5 | `9bc82ef` | 2026-12-30 20:08 | | running | handoff in History | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

No review has run, so there are no findings yet.

## History

### 2026-12-30 17:00 · Plan written

- The PM explored the idea with the user and read the code that the plan builds on: the reader for files behind a link, the saved file list mode, the preferences for one repository and the tab's watcher.
- The plan was written with the OpenSpec propose skill on the branch `change/browse-openspec-changes`, in the change's own worktree. `crew migrate` found no older ledger.
- The PM's choices in the design that the user has not seen as such: the mode gets a list of its own in the interface and not a branch in the file list (D10); a file that git sees as changed opens as the document and not as a diff (D11); the key of the mode is `O` (D14); the task count is the rule of Bell Tower, copied (D5). The PM names D11 and D14 at gate A.
- Not confirmed in the code: whether a file event from behind a link reaches the tab. Task 3.1 probes it before the watch is built.
- The build waits for step 10e, which changes the same file of the file list.

### 2026-12-30 17:24 · Gate A

- Gate A: the user approved the plans of steps 10e and 10f together. No run starts here yet: step 10e is built first in the main checkout, and this change follows its merge.

### 2026-12-30 20:08 · Step 10e is merged; the branch moved onto `main`; Build 1 starts

- Step 10e is merged into `main`, archived and pushed. `main` is merged into this branch as `9bc82ef`, with no conflict. The plan still passes `openspec validate --strict`.
- Step 10e ended with two requirements for the keyboard cursor of a file list, after the user's decisions in its review. The brief now says that they hold for the new list too.
- Build 1: the developer gets task group 1 (tasks 1.1 to 1.5) in the change's worktree. The review setting has no group review, so the PM checks the handoff and assigns group 2 next.
- The review identity command for this change: `review-identity.ps1 -Baseline 9bc82ef -Paths src tests ui/src ui/e2e docs/architecture.md`.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none yet
- Acceptance: not started
- Findings: none yet
- Gaps not verified: none recorded yet
- Commit: the plan is committed on `change/browse-openspec-changes`; no implementation commit yet, and no CI run
- OpenSpec tasks: none done
