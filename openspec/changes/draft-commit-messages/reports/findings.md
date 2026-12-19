# Findings: draft-commit-messages

Orchestrator-owned ledger. Reviewers write their assigned reports; developers write implementation. Preserve entries and dated history across rechecks, resumption, and archive.

## Current orchestrator

- Client / version: Claude Code
- Session identity: 34600cc8-e160-42ff-b16f-c6627b7385c9
- Since (UTC): 2026-12-19
- Previous owner: none

## Gates

- Gate A: the user approved the plan for steps 6b and 7 and its decisions on 2026-12-19, then, after the change passed `openspec validate --strict`, asked to build step 7 now in a separate worktree.
- Gate B, merge into the local `main`: waits for the user's trial. Nothing is pushed.
- Built in the worktree `D:/Code/ZeusApps.Git.7`, branch `change/draft-commit-messages`, which starts at step 6b's planning commit `d654876`; it moves onto `main` after step 6b merges. Step 6b is built at the same time in `D:/Code/ZeusApps.Git.6b`.
- Workflow: the full browser suite runs once per review target, in QA (user decision of 2026-12-19). Live drafts send a diff to the client's provider: only synthetic repositories are used for them.
- Two milestones: task group 1 (server), then task groups 2 and 3 (interface and acceptance), each reviewed by QA and the code analyzer.

## Choices for the user's review

1. Draft asks before replacing typed text.
2. With Amend ticked, the draft covers the last commit and the staged changes.
3. Instructions live in the app's settings, not in a file in the repository.
4. The client choice and instructions are a small dialog, not a settings page.
5. The raccoon holds out the drafted ticket once when a draft is ready (an idea from the user's mascot research).

## Assignments and reservations

Implementation identities use the paths `docs scripts src tests ui` against the baseline named in the row.

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | Milestone 1: tasks 1.1–1.4; baseline `4e025e7` | inline handoff | none | Received |
| QA 1 | QA | Claude Code | none: role default | Milestone 1, target `head=4e025e7 baseline=4e025e7 files=23 diff=76c662950ce8 untracked=14/971e49a6400f`; live drafts level 2 | `qa-001.md` | QA-001–020 (003–020 unused) | Received |
| Analysis 1 | Code analyzer | Claude Code | none: role default | Milestone 1, target `head=4e025e7 baseline=4e025e7 files=23 diff=76c662950ce8 untracked=14/971e49a6400f` | `analysis-001.md` | ANALYSIS-001–020 (011–020 unused) | Received |
| Build 2 | Developer | Claude Code | none: role default | Fix round of milestone 1 (ANALYSIS-001, 002, 003, 004 with QA-001, 008, 009, QA-002), then milestone 2: tasks 2.1–2.3 | inline handoff, `screenshots/dev-002-*.png` | none | Assigned |
| QA 2 | QA | Claude Code | none: role default | Milestone 2 and rechecks of the Build 2 fixes; full browser suite once | `qa-002.md`, `screenshots/qa-002-*.png` | QA-021–040 | Reserved |
| Analysis 2 | Code analyzer | Claude Code | none: role default | Milestone 2 and rechecks of ANALYSIS-001–004, 008, 009 | `analysis-002.md` | ANALYSIS-021–040 | Reserved |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.2, What a draft sends (Large diff) | warning | Yes: about 650 or more staged files with long paths fail on Windows, the case the budget is for | reported | Fix round (Build 2) | Pending |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.2, What a draft sends | warning | Yes: a type change shifts every later file's diff onto the wrong entry, so the model gets a wrong diff | reported | Fix round (Build 2) | Pending |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.1, Finding the clients (macOS) | warning | Yes: from the Finder, npm-installed clients find no `node` and the app tells a signed-in user to sign in | reported | Fix round (Build 2) | Pending |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.4, Cancel and failures | suggestion | Yes: a `DraftReady` after Cancel would fill the box, against the Cancel scenario; an unfiltered exception leaves a tab stuck | reported | Fix round (Build 2) | Pending |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.3, Cancel and failures | suggestion | No: not observed; QA 1's live cancels ended in 36 and 83 ms with no process left | deferred | Watch in later live runs and the Mac checklist | [QA 1](qa-001.md) |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | No: duplication with `GitLocator` | deferred | Follow-up, with ANALYSIS-007 | Recorded |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 1.4 | suggestion | No: duplication in `GitClient` | deferred | Follow-up, with ANALYSIS-006 | Recorded |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 1.3 | suggestion | Yes, taken: limit who can set the shell command line (`RawArguments`) and correct the comment, a safety boundary | reported | Fix round (Build 2) | Pending |
| ANALYSIS-009 | [Analysis 1](analysis-001.md) | 1.2, What a draft sends | suggestion | Yes, taken with ANALYSIS-001: the file list itself must stay within the 100 kB budget | reported | Fix round (Build 2) | Pending |
| QA-001 | [QA 1](qa-001.md) | 1.4, Cancel and failures | suggestion | Yes, with ANALYSIS-004; also exception text with local paths must not reach the user's message | duplicate | ANALYSIS-004 | Pending |
| QA-002 | [QA 1](qa-001.md) | 1.4 | suggestion | Yes, taken: a test that closing a tab cancels its draft | reported | Build 2 | Pending |
| ANALYSIS-010 | [Analysis 1](analysis-001.md) | 1.3 | suggestion | No: unused enum values and a repeated test | deferred | Follow-up | Recorded |


## Finding details and history

### Build 1

Server for drafts: program resolution and sign-in checks (`ProgramLocator`, `DraftClientService`), the shared prompt `DraftPrompt.md` and the diff budget (`DraftInputBuilder`), two adapters behind `IDraftClient` with `DraftRunner`, and the endpoints and live events (`DraftManager`, `DraftEndpoints`). Contract for the interface: `POST /api/repositories/{id}/drafts {amend}` gives 202 `{draftId}` or 409 `{error}`; `DELETE .../drafts/{draftId}` 204 or 404; `GET /api/draft/clients[?refresh=true]`; `PUT /api/draft/client`; `GET/PUT /api/draft/instructions`; `GET/PUT /api/repositories/{id}/draft-instructions` (4,000 characters at most); SignalR `DraftReady`, `DraftFailed`, `DraftCancelled` in PascalCase like `RepositoryChanged`. Nothing staged arrives as `DraftFailed`; the interface shows Draft as unavailable before that. Developer checks on Windows: Release build with 0 warnings, format, .NET 504 (56 new), interface 693. Live probes with synthetic content: Claude Code 2.1.353 2.1 s, Codex CLI 0.179.0 6.8 s through `codex.cmd`, all flags present; file counts of the clients' session folders and both history files unchanged (metadata only). The gated `DraftLiveTests` ran at level 1 (status only); level 2 (one real draft per client through `DraftRunner`) goes to QA 1. Handed off at `head=4e025e7 baseline=4e025e7 files=23 diff=76c662950ce8 untracked=14/971e49a6400f`, confirmed by the PM. Analysis 1 matched the target before and after; ten findings, triaged above by the PM on 2026-12-19, and the fix round waits for QA 1 so that both reports go to one Build 2. The analyzer confirmed parity (one prompt and input builder, adapters differ only where the clients do) and the `cmd.exe` line with a hostile folder name and standard input. The Mac checklist gains npm and nvm installs started from the Finder (ANALYSIS-003). Mac checklist items from the developer: Finder-started app finds both clients through a login-shell path and through the usual folders, signed-in and signed-out states without account details, one real draft per client with Cancel leaving no process, a login shell that prints a banner, paths with spaces.

### QA 1 and triage

[QA 1](qa-001.md) matched the target before and after. On Windows: Release build with 0 warnings, format, .NET 504, interface 693; `SWITCHYARD_LIVE_DRAFTS=2` passed for both clients (Claude Code 2.1.353, Codex CLI 0.179.0); a scripted endpoint probe (401, 404, 400, 202, 409, 204 as specified); one Codex `DraftReady` over the live connection in 6.3 s that followed a repository instruction; Cancel with each client in 36 and 83 ms with no client process left; no prompt or diff text on any command line, sampled every 0.3 s; temporary folders removed; repository and index unchanged; session and history metadata unchanged except this QA session's own transcripts. Six paid drafts, one lost to a fault in QA's probe. Hygiene passed. Not verified: Claude Code's `DraftReady` over the live connection, the budget through a live client, a live tool-use discard, tab close live, persistence across a restart, the interface, macOS.

Triage by the PM on 2026-12-19: ANALYSIS-001, 002, 003 and 004 (with QA-001 as its duplicate, including the local paths in messages), 008, 009 and QA-002 go to Build 2 as one fix round. ANALYSIS-005 is deferred as not observed. ANALYSIS-006, 007 and 010 are deferred follow-ups. To save a review round, Build 2 then builds milestone 2 (the interface), and the milestone 2 reviews recheck the fixes.

## Completion assessment

Not yet assessed.
