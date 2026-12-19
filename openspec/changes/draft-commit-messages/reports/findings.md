# Findings: draft-commit-messages

Orchestrator-owned ledger. Reviewers write their assigned reports; developers write implementation. Preserve entries and dated history across rechecks, resumption, and archive.

## Current orchestrator

- Client / version: Claude Code
- Session identity: 34600cc8-e160-42ff-b16f-c6627b7385c9
- Since (UTC): 2026-12-19
- Previous owner: none

## Gates

- Gate A: the user approved the plan for steps 6b and 7 and its decisions on 2026-12-19, then, after the change passed `openspec validate --strict`, asked to build step 7 now in a separate worktree.
- Trial 1 on 2026-12-19: the user tried the package on Windows (`1ee4bf2`), said it works, and asked for six changes, now design decision 8 and tasks 2a.1 to 2a.3 (TRIAL-001 to TRIAL-006 below). Gate B waits for them.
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
| Build 2 | Developer | Claude Code | none: role default | Fix round of milestone 1 (ANALYSIS-001, 002, 003, 004 with QA-001, 008, 009, QA-002), then milestone 2: tasks 2.1–2.3 | inline handoff, `screenshots/dev-002-*.png` | none | Received |
| QA 2 | QA | Claude Code | none: role default | Milestone 2 and rechecks of the Build 2 fixes; full browser suite once; two live drafts through the interface; target `head=92a4102 baseline=92a4102 files=45 diff=1597715221d6 untracked=12/d9585b58c3a7` | `qa-002.md`, `screenshots/qa-002-*.png` | QA-021–040 (022–040 unused) | Received |
| Analysis 2 | Code analyzer | Claude Code | none: role default | Milestone 2 and rechecks of ANALYSIS-001–004, 008, 009; target `head=92a4102 baseline=92a4102 files=45 diff=1597715221d6 untracked=12/d9585b58c3a7` | `analysis-002.md` | ANALYSIS-021–040 (029–040 unused) | Received |
| Build 3 | Developer | Claude Code | none: role default | ANALYSIS-021–025, 028, QA-021; new trial package | inline handoff | none | Received |
| QA 3 | QA | Claude Code | none: role default | Fix recheck: ANALYSIS-022–025, QA-021; target `head=92a4102 baseline=92a4102 files=47 diff=bcd576407975 untracked=12/ab964c85df89` | `qa-003.md` | QA-041–050 (unused) | Received |
| Analysis 3 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-021, 028; target `head=92a4102 baseline=92a4102 files=47 diff=bcd576407975 untracked=12/ab964c85df89` | `analysis-003.md` | ANALYSIS-041–050 (042–050 unused) | Received |
| Build 4 | Developer | Claude Code | none: role default | ANALYSIS-041 (b); the rebase onto `main` at `326bdaf` with step 6b; new trial package | inline handoff | none | Received |
| QA 4 | QA | Claude Code | none: role default | Recheck of ANALYSIS-041 and the combined app; full browser suite once (received, no findings; QA-051–060 unused); target `head=1ee4bf2 baseline=326bdaf files=57 diff=1566132bb22b untracked=0/e3b0c44298fc` | `qa-004.md` | QA-051–060 | Received |
| Build 5 | Developer | Claude Code | none: role default | Tasks 2a.1–2a.3 (TRIAL-001–007); QA 4's clear-then-Draft observation | inline handoff, `screenshots/dev-005-*.png` | none | Received |
| Build 6 | Developer | Claude Code | none: role default | PM polish after looking at `dev-005`: placeholders, the default button's style, a clearer border; then the user's two requests of 2026-12-19 (TRIAL-008, TRIAL-009) | inline handoff | none | Received |
| QA 5 | QA | Claude Code | none: role default | Tasks 2a.1–2a.3 and Builds 5–6 (TRIAL-001–009); full browser suite once; target after the PM's commit | `qa-005.md` | QA-061–080 (unused) | Received |
| Analysis 5 | Code analyzer | Claude Code | none: role default | Builds 5–6 against `502eeac` | `analysis-005.md` | ANALYSIS-061–080 (069–080 unused) | Received |
| Build 7 | Developer | Claude Code | none: role default | ANALYSIS-061–063 and the held-key guard; new package | inline handoff | none | Received |
| QA 6 | QA | Claude Code | none: role default | Fix recheck: ANALYSIS-061–063 and the held-key guard; the layout at short and tall windows; target after the PM's commit | `qa-006.md` | QA-081–090 | Assigned |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.2, What a draft sends (Large diff) | warning | Yes: about 650 or more staged files with long paths fail on Windows, the case the budget is for | verified | Build 2 | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.2, What a draft sends | warning | Yes: a type change shifts every later file's diff onto the wrong entry, so the model gets a wrong diff | verified | Build 2 | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.1, Finding the clients (macOS) | warning | Yes: from the Finder, npm-installed clients find no `node` and the app tells a signed-in user to sign in | verified | Build 2 | [Analysis 2](analysis-002.md), by reading and injected tests; the Mac goes to the friend's checklist |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.4, Cancel and failures | suggestion | Yes: a `DraftReady` after Cancel would fill the box, against the Cancel scenario; an unfiltered exception leaves a tab stuck | verified | Build 2 | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.3, Cancel and failures | suggestion | No: not observed; QA 1's live cancels ended in 36 and 83 ms with no process left | deferred | Watch in later live runs and the Mac checklist | [QA 1](qa-001.md) |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.1 | suggestion | No: duplication with `GitLocator` | deferred | Follow-up, with ANALYSIS-007 | Recorded |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | 1.4 | suggestion | No: duplication in `GitClient` | deferred | Follow-up, with ANALYSIS-006 | Recorded |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | 1.3 | suggestion | Yes, taken: limit who can set the shell command line (`RawArguments`) and correct the comment, a safety boundary | verified | Build 2 | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-009 | [Analysis 1](analysis-001.md) | 1.2, What a draft sends | suggestion | Yes, taken with ANALYSIS-001: the file list itself must stay within the 100 kB budget | verified | Build 2 | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| QA-001 | [QA 1](qa-001.md) | 1.4, Cancel and failures | suggestion | Yes, with ANALYSIS-004; also exception text with local paths must not reach the user's message | duplicate | ANALYSIS-004 | Pending |
| QA-002 | [QA 1](qa-001.md) | 1.4 | suggestion | Yes, taken: a test that closing a tab cancels its draft | verified | Build 2 | [QA 2](qa-002.md), [Analysis 2](analysis-002.md) |
| ANALYSIS-010 | [Analysis 1](analysis-001.md) | 1.3 | suggestion | No: unused enum values and a repeated test | deferred | Follow-up | Recorded |

| ANALYSIS-021 | [Analysis 2](analysis-002.md) | 1.1 | suggestion | Yes, taken: without paths git diffs large generated and lock files in full (30 MB file: about 7 s, measured); one git option limited to the draft read, and the 8 MB sentence in the docs | superseded | ANALYSIS-041 | [Analysis 3](analysis-003.md): the real saving through the app is about 0.7 s, not 6 to 7 s |
| ANALYSIS-022 | [Analysis 2](analysis-002.md) | 1.1 | suggestion | Yes, taken: during a conflict git's unmerged line joins the previous file's diff (measured) | verified | Build 3 | [QA 3](qa-003.md), [Analysis 3](analysis-003.md) |
| ANALYSIS-023 | [Analysis 2](analysis-002.md) | 2.3 | suggestion | Yes, taken: the ticket plays for another tab's draft | verified | Build 3 | [QA 3](qa-003.md), [Analysis 3](analysis-003.md) |
| ANALYSIS-024 | [Analysis 2](analysis-002.md) | 2.1 | suggestion | Yes, taken: after a reconnect a new Draft is refused for up to two minutes with no Cancel | verified | Build 3 | [QA 3](qa-003.md), store and server level; no live reconnect driven |
| ANALYSIS-025 | [Analysis 2](analysis-002.md) | 2.2 | suggestion | Yes, taken: the command panel offers Cancel only with the working tree selected | verified | Build 3 | [QA 3](qa-003.md), [Analysis 3](analysis-003.md) |
| ANALYSIS-026 | [Analysis 2](analysis-002.md) | 1.2 | suggestion | No: clients checked twice after a failure; time cost is a hypothesis | deferred | After the Mac check | Recorded |
| ANALYSIS-027 | [Analysis 2](analysis-002.md) | 2.1 | suggestion | No: small copies in the interface | deferred | Follow-up | Recorded |
| ANALYSIS-028 | [Analysis 2](analysis-002.md) | 1.4 | suggestion | Yes, taken: a test that cannot fail (survived mutation 3 of 3); delete it | verified | Build 3 | [Analysis 3](analysis-003.md) |
| QA-021 | [QA 2](qa-002.md) | 1.4 | suggestion | Yes, taken: a Claude Code exit with empty output says the answer could not be read, with no advice; check the exit code first | verified | Build 3 | [QA 3](qa-003.md), [Analysis 3](analysis-003.md) |
| ANALYSIS-041 | [Analysis 3](analysis-003.md) | 1.1 | suggestion | Yes, taken as option (b): the 1 MB threshold sends a changed text file over 1 MB as git's binary line, against the spec's "files that fit are sent whole", to save about 0.7 s on a 30 MB file; remove the option and its test, keep the corrected docs sentence accurate | verified | Build 4 | [QA 4](qa-004.md) |
| TRIAL-001 | User trial 1 | 2a.1 | warning | Yes: it is not clear that something happens while a draft runs | reported | Build 5 | Pending |
| TRIAL-002 | User trial 1 | 2a.2 | warning | Yes: the branch name is not sent, so a ticket id cannot be taken from it | reported | Build 5 | Pending |
| TRIAL-003 | User trial 1 | 2a.3 | suggestion | Yes: one bordered box with a split line and the buttons inside | reported | Build 5 | Pending |
| TRIAL-004 | User trial 1 | 2a.3 | suggestion | Yes: the description should grow to show a draft | reported | Build 5 | Pending |
| TRIAL-005 | User trial 1 | 2a.3 | suggestion | Yes: keys shown for Commit and Draft; Replace the default of the replace question | reported | Build 5 | Pending |
| TRIAL-007 | User trial 1 | 2a.3 | suggestion | Yes, taken: Ctrl+Enter on an empty box drafts instead of doing nothing | reported | Build 5 | Pending |
| TRIAL-008 | User, on the `dev-005` pictures | 2a.3 | warning | Yes: the message box is narrower than the changed files card above it | reported | Build 6 | Pending |
| TRIAL-009 | User, on the `dev-005` pictures | 2a.3 | suggestion | Yes: placeholders "Commit message" and "Description" | reported | Build 6 | Pending |
| TRIAL-006 | User trial 1, PM | 2a.2 | suggestion | Yes: the trial draft ended with an unasked `Co-authored-by` trailer | reported | Build 5 | Pending |
| ANALYSIS-061 | [Analysis 5](analysis-005.md) | 2a.3 | warning | Yes: the grown description is 1 px short, so a scrollbar shows for short drafts (measured) | awaiting-verification | Build 7 | Pending |
| ANALYSIS-062 | [Analysis 5](analysis-005.md) | 2a.3 | warning | Yes: a long draft pushes Amend, Draft and Commit below the panel's visible edge; the description should take the room left in the panel | awaiting-verification | Build 7 | Pending |
| ANALYSIS-063 | [Analysis 5](analysis-005.md) | 2a.3 | suggestion | Yes, taken: Ctrl+Shift+Enter skips the Draft availability check; one rule for both keys; and a held key must not repeat into the replace question's default (ignore repeated key presses) | awaiting-verification | Build 7 | Pending |
| ANALYSIS-064 | [Analysis 5](analysis-005.md) | 2a.2 | suggestion | No: the branch read copies an existing reader | deferred | Follow-up | Recorded |
| ANALYSIS-065 | [Analysis 5](analysis-005.md) | 2a.1, 2a.3 | suggestion | No: about 12 lines of style leftovers | deferred | Follow-up | Recorded |
| ANALYSIS-066 | [Analysis 5](analysis-005.md) | Tests | suggestion | No: tests repeated across layers | deferred | Follow-up | Recorded |
| ANALYSIS-067 | [Analysis 5](analysis-005.md) | Tests | suggestion | No: a second way to take review pictures | deferred | Follow-up | Recorded |
| ANALYSIS-068 | [Analysis 5](analysis-005.md) | 2a.3 | suggestion | No: the Cmd/Ctrl labels in four places and mixed modifier handling | deferred | Step 10a | Recorded |

## Finding details and history

### Build 1

Server for drafts: program resolution and sign-in checks (`ProgramLocator`, `DraftClientService`), the shared prompt `DraftPrompt.md` and the diff budget (`DraftInputBuilder`), two adapters behind `IDraftClient` with `DraftRunner`, and the endpoints and live events (`DraftManager`, `DraftEndpoints`). Contract for the interface: `POST /api/repositories/{id}/drafts {amend}` gives 202 `{draftId}` or 409 `{error}`; `DELETE .../drafts/{draftId}` 204 or 404; `GET /api/draft/clients[?refresh=true]`; `PUT /api/draft/client`; `GET/PUT /api/draft/instructions`; `GET/PUT /api/repositories/{id}/draft-instructions` (4,000 characters at most); SignalR `DraftReady`, `DraftFailed`, `DraftCancelled` in PascalCase like `RepositoryChanged`. Nothing staged arrives as `DraftFailed`; the interface shows Draft as unavailable before that. Developer checks on Windows: Release build with 0 warnings, format, .NET 504 (56 new), interface 693. Live probes with synthetic content: Claude Code 2.1.353 2.1 s, Codex CLI 0.179.0 6.8 s through `codex.cmd`, all flags present; file counts of the clients' session folders and both history files unchanged (metadata only). The gated `DraftLiveTests` ran at level 1 (status only); level 2 (one real draft per client through `DraftRunner`) goes to QA 1. Handed off at `head=4e025e7 baseline=4e025e7 files=23 diff=76c662950ce8 untracked=14/971e49a6400f`, confirmed by the PM. Analysis 1 matched the target before and after; ten findings, triaged above by the PM on 2026-12-19, and the fix round waits for QA 1 so that both reports go to one Build 2. The analyzer confirmed parity (one prompt and input builder, adapters differ only where the clients do) and the `cmd.exe` line with a hostile folder name and standard input. The Mac checklist gains npm and nvm installs started from the Finder (ANALYSIS-003). Mac checklist items from the developer: Finder-started app finds both clients through a login-shell path and through the usual folders, signed-in and signed-out states without account details, one real draft per client with Cancel leaving no process, a login shell that prints a banner, paths with spaces.

### QA 1 and triage

[QA 1](qa-001.md) matched the target before and after. On Windows: Release build with 0 warnings, format, .NET 504, interface 693; `SWITCHYARD_LIVE_DRAFTS=2` passed for both clients (Claude Code 2.1.353, Codex CLI 0.179.0); a scripted endpoint probe (401, 404, 400, 202, 409, 204 as specified); one Codex `DraftReady` over the live connection in 6.3 s that followed a repository instruction; Cancel with each client in 36 and 83 ms with no client process left; no prompt or diff text on any command line, sampled every 0.3 s; temporary folders removed; repository and index unchanged; session and history metadata unchanged except this QA session's own transcripts. Six paid drafts, one lost to a fault in QA's probe. Hygiene passed. Not verified: Claude Code's `DraftReady` over the live connection, the budget through a live client, a live tool-use discard, tab close live, persistence across a restart, the interface, macOS.

Triage by the PM on 2026-12-19: ANALYSIS-001, 002, 003 and 004 (with QA-001 as its duplicate, including the local paths in messages), 008, 009 and QA-002 go to Build 2 as one fix round. ANALYSIS-005 is deferred as not observed. ANALYSIS-006, 007 and 010 are deferred follow-ups. To save a review round, Build 2 then builds milestone 2 (the interface), and the milestone 2 reviews recheck the fixes.

### Build 2

Fixes: the patch is read without paths and list-only sections are skipped and not counted (ANALYSIS-001, a 1,100-file test that failed before); sections map to records by header, so a type change and a copy of a list-only file no longer shift later files (ANALYSIS-002); the file list stays within the budget and ends with a count (ANALYSIS-009); the program's folder goes first in the child's `PATH`, and the login shell's `PATH` is used when it found the program (ANALYSIS-003, unit tests with nvm, Homebrew and npm layouts; unverified on a Mac); exactly one final event, a generic message with no exception text, a cancel check before `DraftReady`, the tab freed first (ANALYSIS-004, QA-001); `RawArguments` is `internal init` (ANALYSIS-008); a tab close test (QA-002). Interface: Draft and Cancel in the commit box with reasons when unavailable, the replace question with the raccoon, a draft not applied when the text changed while it ran, a lost connection ending running drafts; the client and instructions dialog; four command panel entries; `think` during a draft and a new ticket pose once when the box fills. Browser tests use fake `claude` and `codex` launchers on the test backend's `PATH`, nothing in the shipped app. Developer checks on Windows: Release build with 0 warnings, format, .NET 517, interface 733, Edge and WebKit for Windows `commit-message-drafts`, `mascot`, `overlays`, `stage-and-commit-commit` 80 passed each. No paid live drafts through the interface. Package `switchyard-0.1.0-92a4102-modified-win-x64` with `trial-step7`. The agent kept background work after its handoff, so the PM stopped it. The PM looked at `dev-002-running-light` (thinking raccoon, Cancel, "Claude Code is drafting a message. You can keep working.") and `dev-002-ticket-dark` (the ticket pose and both fields filled). Handed off at `head=92a4102 baseline=92a4102 files=45 diff=1597715221d6 untracked=12/d9585b58c3a7`, confirmed by the PM.

### QA 2, Analysis 2 and triage

[QA 2](qa-002.md) matched `head=92a4102 baseline=92a4102 files=45 diff=1597715221d6 untracked=12/d9585b58c3a7` before and after. Release build 0 warnings, .NET 517, interface 733, full browser suite once in Edge 390 passed, 72 skipped, 0 failed (17.1 min; the fake launchers changed no other spec), WebKit for Windows `commit-message-drafts` and `mascot` 51 passed. Two paid live drafts through the package with a synthetic repository: Claude Code filled in 3.8 s over the live connection, Codex in 6.9 s; `think`, then `ticket`, then rest; the index and history unchanged; no prompt or diff on a command line; no process or temp folder left; client data metadata unchanged (contents not read). Simulated through the interface: 1,100 files, a type change, Cancel, a failing client, tab close, Amend, the replace question. Hygiene passed. Not done: macOS, live Cancel and tab close through the interface (QA 1 did them at the server), a live signed-out client.

[Analysis 2](analysis-002.md) matched the target and verified ANALYSIS-001, 002, 003 (by reading and injected tests), 004, 008 and 009, with mutations; M2 on the type-change test survived, for information. The analyzer could not build in the worktree because its assignment lacked the SDK line, so it used a copy; the PM's omission, not a blocker. New: 021 to 028. Triage by the PM on 2026-12-19: 021 to 025, 028 and QA-021 are taken as one round (small, and 023 to 025 are visible to the user); 026 and 027 deferred. The Mac checklist gains nvm set up only in `.zshrc` (the login shell runs without `-i`).

### Build 3

ANALYSIS-021: the draft's patch read only carries `-c core.bigFileThreshold=1m`; in the report's case (35.5 MB and 9.2 MB changed files plus a small one, plain git, Windows) 5.8 to 7.7 s and 51.7 MB of patch became 0.12 to 0.14 s; the docs sentence is corrected. Side effect, accepted by the PM: a candidate text file over 1 MB is sent as a binary header only; such a file rarely fits the 100 kB budget. ANALYSIS-022: the unmerged line ends the previous section, with a real conflict test. ANALYSIS-023: the ticket only for the active tab. ANALYSIS-024: a lost connection also cancels the server's drafts. ANALYSIS-025: Cancel is offered while a draft runs, whatever is selected. ANALYSIS-028: the test deleted. QA-021: a non-zero exit with unreadable output gets the failure message with advice. The new tests were not run against the unfixed code by the developer; the reviewers check that. Developer checks on Windows: Release build with 0 warnings, format, .NET 519, interface 734, `commit-message-drafts` and `mascot` 51 passed, 10 skipped in Edge and in WebKit for Windows. Package rebuilt under the same name, smoke run passed, no live draft. Handed off at `head=92a4102 baseline=92a4102 files=47 diff=bcd576407975 untracked=12/ab964c85df89`, confirmed by the PM.

### Analysis 3 and triage

[Analysis 3](analysis-003.md) matched the target and verified ANALYSIS-028 and the scope and test of the ANALYSIS-021 option, and read 022 to 025 and QA-021 as correct (mutations of 022 and QA-021 caught). Its timing through the app's own reader corrects Analysis 2 and Build 3: the shell pipe inflated the cost; the patch read of the 30 MB case takes 0.73 to 0.87 s without the option and 0.08 to 0.13 s with it, and the whole input build 1.08 to 1.29 s against 0.73 to 1.07 s. It also confirmed the side effect breaks the spec for a changed text file over 1 MB. Triage by the PM on 2026-12-19: ANALYSIS-041 option (b), remove the option, because sending such a file's change is worth more than 0.7 s; ANALYSIS-021 is superseded. A rare path without a finding: a connection lost while a start request is unanswered leaves that draft on the server for up to two minutes.

### QA 3

[QA 3](qa-003.md) matched the target before and after and found nothing. In a copy on Windows: Release build 0 warnings, .NET 519, interface 734, `commit-message-drafts` and `mascot` in Edge 51 passed, 10 skipped. Each new test of ANALYSIS-022, 023, 024, 025 and QA-021 fails when its one change is reverted. ANALYSIS-024 is verified at store and server level; a real lost and restored connection was not driven. Hygiene passed.

### QA 3 close and the rebase

QA 3 kept background work after its handoff, so the PM stopped it. The PM committed the work (`1ee4bf2` after the rebase) and rebased the branch onto `main` at `326bdaf`, which holds step 6b; the one conflict, the roadmap's rows 6b and 7, was resolved by keeping `main`'s row 6b and the branch's row 7. The reviewed identity changes with the new base, so Build 4 rechecks the combination and QA 4 runs the full browser suite once on it.

### Build 4

ANALYSIS-041 (b): the threshold is removed from the draft's patch read; a test commits a 1.1 MB text file, stages one appended line, and expects its hunk and no binary line; the docs sentence matches. The combination with step 6b needed no change (`actions.ts` and `docs/architecture.md` merged cleanly). Developer checks on Windows: Release build with 0 warnings, format, .NET 519, interface 742, `commit-message-drafts`, `mascot`, `overlays`, `all-files` 96 passed, 12 skipped in Edge and in WebKit for Windows. Package `switchyard-0.1.0-1ee4bf2-modified-win-x64`, launcher updated, smoke run passed. The agent kept background work after its handoff, so the PM stopped it. Handed off at `head=1ee4bf2 baseline=326bdaf files=57 diff=1566132bb22b untracked=0/e3b0c44298fc`, confirmed by the PM.

### QA 4

[QA 4](qa-004.md) matched `head=1ee4bf2 baseline=326bdaf files=57 diff=1566132bb22b untracked=0/e3b0c44298fc` before and after and found nothing. Release build 0 warnings, .NET 519, interface 742, the full browser suite once in Edge on the combined app with step 6b: 394 passed, 72 skipped, 0 failed (27.6 min). ANALYSIS-041 verified, and its test fails with the threshold put back. Through the package with fake clients: the command panel's draft entries and step 6b's mark behavior together, Cancel from the panel, a draft filling the box. Observation for Build 5: in 2 of 9 scripted runs a draft started right after clearing the box asked the replace question while the summary still held the old text; not reproduced in 12 targeted tries. The files QA saw staged in the worktree were staged by the user's trial in this worktree (no commit made); the PM committed them with Build 4.

### Build 5

Tasks 2a.1 to 2a.3: a multicolored gradient border from the lane colors moves on the message box and the Cancel action while a draft runs and is still under reduced motion; the prompt gains the current branch (or a detached note), the ticket rule (only when the instructions ask, never invented) and the no-trailers rule; one bordered box with a split line, Amend and the client button in a row, Draft and Commit at the bottom right with their keys; the description grows up to about half the window, then scrolls; Ctrl+Shift+Enter drafts, Ctrl+Enter on an empty box drafts when Draft is available; Replace is focused by default in the replace question only. QA 4's observation: no lag found (the fields write the store synchronously and `requestDraft` reads the store), two regression tests added, no code change. Developer checks on Windows: Desktop Release build 0 warnings, .NET 521 (built to another output folder because two test helper processes from this session's earlier runs held a file; the PM stopped them afterwards), format, interface 749, `commit-message-drafts`, `mascot`, `overlays`, `stage-and-commit-commit` 90 passed, 2 skipped in Edge and in WebKit for Windows. Package `switchyard-0.1.0-502eeac-modified-win-x64`, launcher updated, smoke run passed with no window. The PM looked at `dev-005-running-dark`, `dev-005-long-light` and `dev-005-replace-dark`: the layout matches the user's sketch, but the border is a thin line that is hard to notice, the placeholders read "Title" and "Desc", and the default "Draft and replace" button keeps the red danger style; Build 6 polishes these. In the replace pictures the raccoon is mid-steam on the rail, as in `dev-002`; QA checks he reaches the question.

### Build 6

Placeholders "Commit message" and "Description"; the leftover padding removed, so the message box and the hint lines share the changed files card's edges (checked at 900, 1440 and 1800 px by a browser test); the replace question's default button in the primary style with a visible focus outline; the running border 2 px, a 2.5 s sweep and a soft glow, with no size change. Developer checks on Windows: interface 749, format, Release build 0 warnings, `commit-message-drafts` and `overlays` 44 passed, 8 skipped in Edge; WebKit for Windows got through 47 of 52 with no failure before the developer stopped the slow run. The opt-in review-picture test at `overlays.spec.ts:603` failed in its own setup. The developer ran `git stash` and `git stash pop` to measure the identity before its edits, a git write its assignment forbade; the tree was restored and the stash list is empty (PM checked). The package went to the worktree's ignored `artifacts` folder, and the launcher points there. The PM stopped the agent's leftover background work, removed byproduct pictures (`commit-drafts-*`, `dev-007-*`) and looked at `dev-006-ready-light`, `dev-006-running-dark` and `dev-006-replace-light`: the edges line up, the border is clear, the default button is green, and the raccoon stands in the question while the lantern stays on the rail. Handed off at `head=c098044 baseline=c098044 files=5 diff=4dd7acb68626 untracked=0/e3b0c44298fc`.

### QA 5

[QA 5](qa-005.md) matched `head=3f3c6dd baseline=502eeac files=15 diff=0a8d2bd4ba68 untracked=0/e3b0c44298fc` before and after and found nothing. Release build 0 warnings, .NET 521, interface 749, format, the full browser suite once in Edge 401 passed, 76 skipped, 0 failed (18.7 min). A probe of the package with fake clients, 28 checks in Edge and 28 in WebKit for Windows, all passed: placeholders, keys shown, Ctrl+Enter on an empty box (drafts, then commits, never both), nothing when Draft is unavailable, Ctrl+Shift+Enter asks first, the moving border and its end, still under reduced motion, the box's edges matching the card at 260, 360 and 700 px panels, a 12-line draft growing the description without scrolling (headless browsers hide scrollbars, so ANALYSIS-061 is not seen there), Replace the default only in the replace question, the branch and no-trailers rule on both clients' input, and the detached case. Live, one draft per client on `feature/DEP-123-greeting` with the ticket instruction: Claude Code in 3.7 s and Codex in 8.9 s both started the summary with `DEP-123` and added no trailer; client data not read. Not verified: macOS, the WebView2 window, the narrowest panel width.

### Analysis 5 and triage

[Analysis 5](analysis-005.md) matched the target before and after. The prompt changes (branch name, detached HEAD, ticket and no-trailers rules; injection through a branch name is not possible, as git forbids newlines and control characters in names and the section is framed as data), the keys and `defaultConfirm` are correct, and the border does not shift the layout (measured). Two warnings on the description's growth (061 measured, 062 from the source and the Build 5 picture) and six suggestions. Triage by the PM on 2026-12-19: 061 to 063 go to Build 7 after QA 5, with a guard against a held key repeating into the replace question; 064 to 067 deferred as cleanups; 068 goes to step 10a.

### Build 7

ANALYSIS-061: the description's height adds the border and split line; a browser test for 3, 4 and 12 lines failed before (67 against 66) and passes. ANALYSIS-062: no `vh` cap; the box's parts are flex columns and the description takes the room left; the changed files card now gives way first (`flex: 1 1000`, at least 120 px), then the description scrolls; four browser tests (12 and 60 lines at 1440×900 and 1200×700) failed before and pass. ANALYSIS-063: one key rule with the availability check, and repeated key presses ignored; the dialog ignores a repeated Enter, checked by `defaultPrevented` (the harness never turns a held key into a click). Developer checks on Windows: interface 751, format, Release build 0 warnings, `commit-message-drafts`, `overlays`, `stage-and-commit-commit` 63 passed, 4 skipped in Edge and in WebKit for Windows. Package `switchyard-0.1.0-4ec8c69-modified-win-x64` in the main `artifacts` folder, launcher back to a sibling path, smoke test passed. The PM looked at `dev-007-long-dark` (1200×700, 60 lines): Amend, Draft and Commit are visible, the description scrolls inside itself, and the changed files card has shrunk to about two rows; the user judges that trade at the trial. Handed off at `head=4ec8c69 baseline=4ec8c69 files=7 diff=074da50af383 untracked=0/e3b0c44298fc`, confirmed by the PM.

## Completion assessment

Not yet assessed.
