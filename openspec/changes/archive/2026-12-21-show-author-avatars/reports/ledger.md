Ledger format: 1

# Ledger: show-author-avatars

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-21T21:37Z
- Stage: 6. Close: merged into `main` on the user's decision, on the Windows result of `Validate`
- Target: commit `7e47b9d` (equal to the reviewed identity `diff=6f402ae1905b` plus the PM records)
- Waiting for the user: nothing
- Next: step 8b (`fix-macos-browser-tests`), which also covers the macOS job of `Validate`

## Current orchestrator

- Client / version: Claude Code 2.1.353
- Session identity: the session that explored step 8g with the user on 2026-12-21
- Since (UTC): 2026-12-21T19:05Z
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-21 | Add author pictures as GitKraken does: Gravatar and GitHub, cached; Gmail only if easy | Reverses the postponement of 2026-12-09; step 8g added |
| 2026-12-21 | Skip any service that can't turn an email into a picture; check Microsoft too | Only Gravatar and GitHub noreply ids; GitHub searches, Gmail and Microsoft skipped (they need sign-in) |
| 2026-12-21 | Nodes 20 px; built-in pictures for Claude and Codex; go ahead with the change | Change created; step 8g placed next, before 8b |
| 2026-12-21T19:07Z | Gate A: approved the plan (`/opsx:apply`) | Developer work on groups 2 and 3 may start |
| 2026-12-21T21:03Z | Tried the build: "looks good"; asked for a thinner ring around the picture, without the whole checks for that change | `NODE_RING_WIDTH` 2 to 1.5 px in `tweak-1`, with the node unit tests and the `author-pictures` spec only (screenshots renewed); no full browser suite and no new review. Push and merge not yet approved |
| 2026-12-21T21:12Z | Gate B: tried the 1.5 px build; approved archive, push and merge | Archive, push, wait for `Validate`, merge into `main` |
| 2026-12-21T21:37Z | Merge on the Windows result of `Validate` run 50900193335; the macOS job got no runner, and step 8b fixes the Mac build separately | Merge into `main` and push `main`; the macOS CI result of this step stays unverified |
| 2026-12-21T19:22Z | Confirmed the four design revisions (Codex source, group 2's limits, the 10-minute rule for `none`, the author email in graph rows) | `design.md` revised; `proposal.md` impact names `RowDto`; `openspec validate --strict` passes |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev-1 | developer | Claude Code 2.1.353 / sonnet (role default) | none | 2.1-2.5 | `adc9308` | 2026-12-21T19:07Z | 2026-12-21T19:19Z | handed off | handoff; fix of the Codex source path | none |
| dev-2 | developer | Claude Code 2.1.353 / sonnet (role default) | none | 3.1-3.5 | `adc9308` + group 2 (`diff=34a1b1597fad`) | 2026-12-21T19:19Z | 2026-12-21T19:51Z | handed off | handoff (after one block and two follow-ups), screenshots | none |
| qa-1 | qa | Claude Code 2.1.353 / sonnet (role default) | none | final target | `head=adc9308 baseline=adc9308 files=43 diff=42bc14a00cba untracked=19/6853570af8f6` | 2026-12-21T19:51Z | 2026-12-21T20:22Z | handed off | reports/qa-001.md, screenshots/qa-001-* | QA-001-QA-030 |
| analysis-1 | code-analyzer | Claude Code 2.1.353 / opus, effort high (role default) | none | final target | `head=adc9308 baseline=adc9308 files=43 diff=42bc14a00cba untracked=19/6853570af8f6` | 2026-12-21T19:51Z | 2026-12-21T20:00Z | handed off | reports/analysis-001.md | ANALYSIS-001-ANALYSIS-030 |
| fix-1 | developer | Claude Code 2.1.353 / sonnet (role default) | none | QA-001, ANALYSIS-001 to 004 | `diff=42bc14a00cba` | 2026-12-21T20:22Z | 2026-12-21T20:35Z | handed off | handoff | none |
| qa-2 | qa | Claude Code 2.1.353 / sonnet (role default) | none | recheck QA-001; regression; full browser suite | `head=adc9308 baseline=adc9308 files=45 diff=6f402ae1905b untracked=19/02dd8c0fbe91` | 2026-12-21T20:35Z | 2026-12-21T20:56Z | handed off | reports/qa-002.md | QA-031-QA-050 |
| analysis-2 | code-analyzer | Claude Code 2.1.353 / opus, effort high (role default) | none | recheck ANALYSIS-001 to 004 | `head=adc9308 baseline=adc9308 files=45 diff=6f402ae1905b untracked=19/02dd8c0fbe91` | 2026-12-21T20:35Z | 2026-12-21T20:40Z | handed off | reports/analysis-002.md | ANALYSIS-031-ANALYSIS-050 |
| tweak-1 | developer | Claude Code 2.1.353 / sonnet (role default) | none | ring width 1.5 px (user's request at gate B) | `68d843e` | 2026-12-21T21:03Z | 2026-12-21T21:07Z | handed off | handoff, screenshots | none |

## Findings

Open 0 · deferred 11 · verified 5 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [qa-001](qa-001.md) | 3.1; author-pictures "Turning pictures off" | warning | yes: turning pictures on again shows initials until a reload or 10 minutes | verified | fix-1 | [qa-002](qa-002.md) |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 3.5, profile Safety | warning | yes: an opt-in test would reach Gravatar and GitHub | verified | fix-1 | [analysis-002](analysis-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 2.3; author-pictures "at most one request" | warning | yes: two requests for one email under a race | verified | fix-1 | [analysis-002](analysis-002.md) |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 3.2, 3.3; shared decision 12 | warning | yes: presentational components read the store | verified | fix-1 | [analysis-002](analysis-002.md) |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 3.1; commit-graph "Large histories" | warning | yes: waiting lookups can hold every browser connection and delay graph pages | verified | fix-1 | [analysis-002](analysis-002.md) |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | 3.2, 3.3 | suggestion | no; still present after fix-1 (analysis-002): the asset prefix test, the copied effect and the background color in two components | deferred | none | n/a |
| ANALYSIS-006 | [analysis-001](analysis-001.md) | 3.2 | suggestion | no; hypothesis | deferred | none | n/a |
| ANALYSIS-007 | [analysis-001](analysis-001.md) | 3.2; design 5 | suggestion | no; about 3.5 MB on git/git, under the budget (hypothesis) | deferred | none | n/a |
| ANALYSIS-008 | [analysis-001](analysis-001.md) | 2.5 | suggestion | no | deferred | none | n/a |
| ANALYSIS-009 | [analysis-001](analysis-001.md) | 3.4 | suggestion | no | deferred | none | n/a |
| ANALYSIS-010 | [analysis-001](analysis-001.md) | 3.1 | suggestion | no | deferred | none | n/a |
| ANALYSIS-011 | [analysis-001](analysis-001.md) | 2.3 | suggestion | no | deferred | none | n/a |
| ANALYSIS-012 | [analysis-001](analysis-001.md) | tests | suggestion | no | deferred | none | n/a |
| ANALYSIS-031 | [analysis-002](analysis-002.md) | 2.3 tests | suggestion | no; the new race test does not force the race (the fix itself is verified by reading) | deferred | none | n/a |
| ANALYSIS-032 | [analysis-002](analysis-002.md) | 3.1 | suggestion | no; a doc comment above the wrong constant | deferred | none | n/a |
| ANALYSIS-013 | [analysis-001](analysis-001.md) | 3.2 | suggestion | no | deferred | none | n/a |

## History

### 2026-12-21T19:05Z · Plan

- Explored with the user, then made the change in the worktree `D:\Code\ZeusApps.Git-show-author-avatars` on `change/show-author-avatars` from `adc9308`. The main checkout was left alone, because another session had uncommitted work there.
- `commit-graph`: the picture behavior is in two added requirements. The existing "Commit graph" and "Selecting a commit" requirements are over the strict length limit and were left as they are, because splitting them needs the user's request.
- Choices made in the user's place, shown at gate A: on by default with a command to turn off; 7 days for a picture and 1 day for "no picture"; the details panel shows pictures for the author and co-authors, not the committer; Claude's picture from Material Icon Theme, Codex's from Bootstrap Icons' `openai` icon; Codex only with a confirmed trailer identity.

### 2026-12-21T19:19Z · Group 2 handed off (dev-1)

- dev-1: tasks 2.1-2.5 built. Developer's checks on Windows: build 0 warnings, .NET tests 990/990, format verify passed after the fix. Not tried on a Mac.
- PM check: the Codex identity `Codex <noreply@openai.com>` is right, but the handoff cited `policy.rs`, which does not hold the trailer. The trailer is in openai/codex `codex-rs/ext/git-attribution/src/world_state.rs` (read with `gh api`). Sent back to dev-1, which corrected the comment in `AvatarSources.cs` and the line in `docs/architecture.md`; verified by search and by the identity above.
- Beyond the design, group 2 added: a stored picture must be `image/*` and at most 1 MB, at most 3 redirects, logs name only 12 characters of the key, `authorPictures` in `GET`/`PUT /api/preferences`, and `DataFolder.AvatarsFolder(dataFolder)` as a method. Accepted as routine.
- PM decision: the lookup answers `none` for both "no picture" and a failed request; the interface keeps a `none` for 10 minutes and then asks again the next time the person is shown. Given to dev-2. The wording revision of `design.md` waits for the user's confirmation.

### 2026-12-21T19:21Z · dev-2 blocked at the start, then resumed

- dev-2 found before any edit that the graph rows sent to the interface (`RowDto`) carry no author email, so a node can't look up its picture. The plan missed this. Confirmed by the PM in `RepositoryEndpoints.cs`.
- PM decision (routine, within the agreed scope): option A. The server adds `AuthorEmail` to `RowDto`, and dev-2's paths are extended to `RepositoryEndpoints.cs`, its tests and the graph-row line of `docs/architecture.md`. The interface treats the email like the shared author name to keep the memory budget. Rejected: one details request per row, which breaks the "Long history" requirement.

### 2026-12-21T19:50Z · Group 3 handed off as partial (dev-2)

- dev-2: tasks 3.1-3.3 and 3.5 built, and 3.4 apart from the notices script. `RowDto.AuthorEmail` added with a test. Developer's checks on Windows: build 0 warnings, .NET 990/990, interface unit tests 922, format verify passed, ten named specs in Edge (159 passed, 2 skipped) and in WebKit for Windows (148 passed, 13 skipped). Identity `files=41 diff=bc4e4a3b613e untracked=19/6853570af8f6`. Not tried on a Mac.
- PM check: identity matches; the screenshots of the graph (light) and the details panel (dark) show pictures, initials, and the Claude and Codex badges as planned.
- Accepted as routine: `ui/angular.json` asset globs (needed to ship the SVGs); pictures off in the interface until the preference is read; no interning of emails, because the interface keeps no shared names either (about 20 to 40 bytes per fetched row; heap not re-measured, left to the code analyzer); every browser test starts with pictures off; no picture for stash summaries and committers.
- Sent back to dev-2: the Bootstrap Icons entry in `scripts/collect-licenses.ps1` (paths extended), and the deletion of 16 screenshots of other specs that the run wrote into this change's `screenshots/`.

### 2026-12-21T19:51Z · Group 3 done; final review started

- dev-2 follow-ups: the Bootstrap Icons section in `scripts/collect-licenses.ps1` (checked by the developer into a temporary folder; Windows only) and the 16 stray screenshots deleted. PM check: identity matches, four screenshots remain.
- Final target `head=adc9308 baseline=adc9308 files=43 diff=42bc14a00cba untracked=19/6853570af8f6`. QA runs the full browser suite once and the manual trial in the real window; the code analyzer runs targeted tests only.

### 2026-12-21T20:00Z · Triage of analysis-001

- analysis-1 handed off: 13 findings, static analysis only, identity unchanged before and after.
- PM checks: ANALYSIS-002 confirmed in `AvatarService.Fetch` (`GetOrAdd` with a factory that starts `Task.Run` can run twice); ANALYSIS-001 confirmed (`measure-graph.spec.ts` starts its own backend, and pictures are on by default there).
- Gated, clear fixes within scope: ANALYSIS-001 (turn pictures off in the probe), ANALYSIS-002 (one fetch per email without a race), ANALYSIS-003 (containers pass the picture in, as with `iconFor`), ANALYSIS-004 (at most 2 lookups at once in the store). ANALYSIS-004 is a hypothesis, but the path is plausible on any slow network and the fix is small; fixed directly rather than measured first.
- Deferred suggestions: ANALYSIS-005 (goes away with the fix of 003), 006, 007, 008 to 013, with no fix unless the user asks. 007 also shows that the design's wording "the way it keeps the shared author name" is inexact: the interface shares no strings. Corrected in the follow-up note, not in code.
- The fix round starts after qa-1 returns, together with any gated QA findings.

### 2026-12-21T20:22Z · Triage of qa-001; fix round 1

- qa-1 handed off: on Windows, build 0 warnings, .NET 990/990, interface 922, format verify, full browser suite in Edge (578 passed, 94 skipped, 0 failed), picture and graph specs in WebKit for Windows (43 passed, 9 skipped). Manual trial in the real window passed: real GitHub picture for octocat, initials for an address with no picture, the Claude and Codex pictures, 64-hex cache names, no email in the log, cached picture shown offline. Hygiene search clean. Identity unchanged.
- QA-001 (warning, gated): turning pictures on again sends lookups before the debounced preference save reaches the server, so the server answers `none` and the page keeps it for 10 minutes. Reproduced 4 times. Clear fix within scope.
- Not verified by QA: a real Gravatar picture, 80,000 commits, the real 7-day and 1-day waits, macOS.
- fix-1 assigned: QA-001 and ANALYSIS-001 to 004, in one developer run because they share the store.

### 2026-12-21T20:35Z · Fix round 1 handed off

- fix-1: QA-001 (the store waits for the answered save before asking again), ANALYSIS-001 (the probe turns pictures off through the API before opening the page; checked by reading only), ANALYSIS-002 (`Lazy<Task>` in `inFlight`, with a test that forces the race), ANALYSIS-003 (inputs and outputs; also removes ANALYSIS-005), ANALYSIS-004 (at most 2 lookups, in order). Developer's checks on Windows: build 0 warnings, .NET 991/991, interface 924/924, five specs in Edge, `author-pictures` in WebKit for Windows, format verify. Screenshots unchanged.
- PM check: identity matches; `GraphRow` and `PersonPicture` inject nothing; `inFlight` holds `Lazy`.
- Rechecks assigned to the roles that reported the findings.

### 2026-12-21T20:40Z · Recheck analysis-002

- ANALYSIS-001 to 004 verified by the code analyzer, by reading (identity unchanged). ANALYSIS-004: a failed save releases the queued lookups, so none waits forever.
- Correction: the History entry of the first triage said that the fix of ANALYSIS-003 removes ANALYSIS-005. It does not; ANALYSIS-005 stays a deferred suggestion.
- New suggestions ANALYSIS-031 and 032, deferred. 031 also corrects the fix-1 handoff: the added test does not force the race.

### 2026-12-21T20:56Z · Recheck qa-002; acceptance

- QA-001 verified in the real window on Windows: 7 off and on cycles with no reload, picture back in 107 to 122 ms each time. Regression trial passed (GitHub picture, agent pictures, initials, cached picture offline, no email in the log). Build 0 warnings, .NET 991, interface 924, format verify, full browser suite in Edge 578 passed, 94 skipped, 0 failed; `author-pictures` in WebKit for Windows 5 passed, 2 skipped. Hygiene search over the fix-round files clean. Identity unchanged. No QA process left running.
- Not verified: a real Gravatar picture (only Gravatar's real "no picture" answer and the fake handler), a history of 80,000 commits with pictures, the real 7-day and 1-day waits (fake clock only), macOS.
- The design's sentence that the interface keeps the email "the way it keeps the shared author name" is inexact: the interface shares no strings (ANALYSIS-007). The cost is about 3.5 MB on git/git, under the budget; recorded here instead of reopening the plan.

### 2026-12-21T21:07Z · tweak-1 (thinner ring)

- `NODE_RING_WIDTH` 2 to 1.5; the ring's radius follows (9.25), so its outer edge stays at 10. Tests that pinned the old values updated. Light checks at the user's request, on Windows: interface unit tests 924 passed, `author-pictures` spec in Edge 7 of 7, format verify passed. Not run, by the user's decision: .NET tests, full browser suite, WebKit, review. Identity `head=68d843e files=3 diff=05a2db13882d`.
- The two graph screenshots came out unchanged: the test's stand-in picture has the lane's blue as its background, so the ring does not show against it. Not a defect; the width is pinned by the unit test.

### 2026-12-21T21:12Z · Archive

- Archived as `2026-12-21-show-author-avatars` on the change branch, with the specs synced: `author-pictures` created (4 requirements), `commit-graph` gained 2. `openspec validate --specs`: 29 passed.
- Roadmap: step 8g done with the macOS check open; its completion note names the 11 deferred suggestions and links this ledger. The macOS checklist links the archived change.

### 2026-12-21T21:36Z · CI: `Validate` run 50900193335

- Windows: every step passed (build, .NET tests, interface unit tests, browser tests, format, development build, smoke tests in a real window, release package).
- macOS: cancelled after 15 minutes with no runner and no step. `main`'s last run (50863314610 on `715dfb2`, before steps 8f and 8g) ended the same way; the last macOS job that ran was the 0.1.1 release (16:56 UTC), and it passed. Judged unrelated to this change. Not merged; the user decides.

### 2026-12-21T21:37Z · Merge decision

- The user decided to merge on the Windows result: "we have a separate change to fix macOS build". The macOS CI result of this step stays unverified; step 8b covers the Mac build.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-005 | picture logic repeated in the graph row and the person picture (asset prefix, effect, background) | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-006 | every lookup answer redraws all rows with a picture (hypothesis) | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-007 | `authorEmail` adds about 3.5 MB on git/git; no string sharing in the interface (hypothesis) | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-008 | the row field list in `docs/architecture.md` lacks `authorEmail` | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-009 | `claude.svg` shipped twice | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-010 | new JSON options for each lookup | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-011 | a temporary file left when a rename fails | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-012 | the same source rules tested in two layers | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-013 | the stash email blanked on both sides | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-031 | the race test does not force the race | step 8g's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-032 | a doc comment above the wrong constant | step 8g's completion note in `docs/roadmaps/v1.md` |

## Completion

- Current reports: [qa-001](qa-001.md) and [analysis-001](analysis-001.md) (final target `diff=42bc14a00cba`), [qa-002](qa-002.md) and [analysis-002](analysis-002.md) (rechecks, target `diff=6f402ae1905b`)
- Acceptance: satisfied on Windows. Every scenario has evidence in qa-001 and qa-002 (automated tests, manual trials in the real window). Full browser suite in Edge 578 passed, 0 failed.
- Findings: 5 verified, 11 deferred (Follow-ups), 0 open
- Gaps not verified: a real Gravatar picture; 80,000 commits with pictures; the real 7-day and 1-day waits (fake clock only); macOS (checklist items added). WebKit for Windows is not a Mac trial.
- Commit: `7e47b9d`, `68d843e`, `41ab108` (ring), `102cb38` (archive) on `change/show-author-avatars`, merged into `main` with a merge commit on the user's decision. CI: `Validate` run 50900193335 on `102cb38`: Windows passed; macOS cancelled with no runner (unverified, left to step 8b). The push also published step 8f's six commits.
- OpenSpec tasks: 13 of 13 done
- Trial package: `switchyard-0.1.1-win-x64.zip` (SHA-256 `cfda31969f8f5ce6d6ecd7381d69fe8a6126d2cc3a7e015d4cb59783dacb1a67`), built from `7e47b9d` outside the repository
