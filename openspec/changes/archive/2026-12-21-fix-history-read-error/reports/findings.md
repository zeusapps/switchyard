# Findings ledger: fix-history-read-error

## Decisions

- 2026-12-21: the user reported that the installed 0.1.0 cannot show the history of one of their repositories (graph request 500, sidebar stays on "Reading the repository", nothing in the log). Diagnosis by the developer, checked by the PM: that repository's `refs/remotes/origin/HEAD` is 30 NUL bytes, last modified at 08:05 that day; `git log --branches --remotes --tags HEAD` exits 128 with `fatal: bad object origin/HEAD`, while `for-each-ref` only warns. The 500 is not logged because the endpoint wrapper returns the `GitException` without a logger.
- 2026-12-21: the user decided to leave that repository as it is and to test the fix through the 0.1.1 update ("two birds with one stone"); the plan, with the three levels (keep working, notice, Repair for a remote HEAD only), was approved with "Start the plan" (gate A).

## Build 1 (developer, 2026-12-21)

- Tasks 2.1–2.3, 3.1–3.2, 4.1–4.3 and 5.1. Target: `head=5068017 baseline=5068017 files=57 diff=122548d5486b untracked=25/19bbc4deb626`. Developer checks on Windows: Release build with 0 warnings, format, .NET 937/937, interface 893/893, and the new and related browser specs passed (Edge, 2 workers). Full browser suite: left to QA.
- Deviations: Repair also clears a broken packed entry (it writes a valid ref and deletes it through git) and puts the loose file back when a later step fails. Accepted: the spec asks for exactly this result.
- The PM looked at the light notice and the dark unreadable-repository screenshots: the notice names `origin/HEAD` and offers Repair; the sidebar and the history show git's message with Try again.


## Review 1 (2026-12-21): QA 1 and Analysis 1 on `diff=122548d5486b`

QA 1: pass with findings (full browser suite 571 passed, 2 failed; real window on Windows passed: notice, Repair, unreadable state, log warning). Analysis 1: 9 findings, no must-fix. The PM looked at `qa-001-window-notice-origin-head.png`: the notice and Repair in the real window, all branches, remotes and tags listed.

| Finding | Decision |
| --- | --- |
| QA-001 two browser specs expect 0.1.0 | Fix (round 1): read the expected version from one place |
| QA-002 Repair follows a junction out of the repository | Fix (round 1): refuse when the ref file or a folder between it and the git directory is a link or junction |
| QA-003 refresh failure logs the full path | Fix (round 1), with ANALYSIS-003 |
| QA-004 repair POST without a body gets an empty 400 | Fix (round 1): JSON 400 with a message |
| ANALYSIS-001 the packed-entry step is never reached; repeated reads | Fix (round 1) |
| ANALYSIS-002 Repair deletes the file while another program holds its lock | Fix (round 1): 409 before any write when `<ref>.lock` exists |
| ANALYSIS-003 most failures log `git (unknown)`; hook output can reach the log | Fix (round 1): the command on every throw site; write failures log the command and exit code without git's message (hooks can print file contents); refresh failures go through the same logger |
| ANALYSIS-004 chunked re-listing could be `--exclude` | Deferred to step 8d, unless ANALYSIS-005's fix removes it anyway |
| ANALYSIS-005 a ref written during the read is named broken | Fix (round 1): a loose file is broken only when its content is neither a `ref:` line nor an object name |
| ANALYSIS-006 optional parameters with one caller; double parsing | Fix (round 1) where it touches the code of 001/005; otherwise deferred |
| ANALYSIS-007 `{error}` reading in seven copies | Fix (round 1): one helper |
| ANALYSIS-008 Repair reloads twice; no busy state; double click errors | Fix (round 1): the shared write helper with a busy state |
| ANALYSIS-009 test duplication | Deferred to step 8d |

## Build 2, fix round 1 (developer, 2026-12-21)

- Fixed QA-001 to QA-004, ANALYSIS-001, -002, -003, -005, -006 (touched code), -007, -008. Target `head=5068017 baseline=5068017 files=78 diff=c6be9ae2f380 untracked=29/3b9e07ddb460`. Developer checks on Windows: Release build 0 warnings, format, .NET 944/944, interface 895/895, 14 browser specs 205 passed.
- Open question for the recheck: the developer says a broken packed entry with a missing object is no longer removed (shadowed by the symbolic ref, or left broken when there is no main or master), while probe P5a of Analysis 1 says `update-ref -d --no-deref` removes it on git 2.51. The spec scenario "Repair without main or master" requires removal.

## Review 2 (2026-12-21): QA 2 and Analysis 2 on `diff=c6be9ae2f380`

QA 2: pass with one suggestion. Full browser suite 573 passed, 0 failed; .NET 944/944; interface 895/895; real window on Windows passed (notice, Repair, cleared, no log noise). Rechecked QA-001 to QA-004 and ANALYSIS-002, -003, -005, -007, -008: fixed. Analysis 2: ANALYSIS-002, -003, -005, -006 (touched code), -007, -008 fixed; ANALYSIS-001 partly fixed.

| Finding | Decision |
| --- | --- |
| ANALYSIS-001 remainder = QA-101: a packed entry behind an unreadable loose file stays after Repair when there is no main or master (204, notice stays) | Fix (round 2, the last for ANALYSIS-001): run `update-ref -d --no-deref` again after the loose file is deleted; packed NUL case in the removal test; remove the wrong "known limitation" sentence from the architecture doc |
| ANALYSIS-101 hand-read repair body | Dismissed: the developer found that a nullable parameter still gave the framework's empty 400 (QA-004) |
| ANALYSIS-102 link check is broad (`ReparsePoint` also marks cloud placeholders) | Fix (round 2): keep the check, narrowed to `LinkTarget is not null` |
| ANALYSIS-103 lock and link refusals log a git run that never happened | Fix (round 2): refuse with the existing refusal exception, same 409 and message |
| ANALYSIS-104 `WithTab` sends start or file failures to the general handler, whose message can name the folder | Fix (round 2): `WithTab` logs them through `GitFailureLog.Unreachable` |
| Pre-existing: a failed push logs the redacted message, which can include `pre-push` hook output | Deferred to step 8d (predates this change) |

## Build 3, fix round 2 (developer, 2026-12-21)

- Fixed ANALYSIS-001 remainder / QA-101, ANALYSIS-102, -103, -104. Target `head=5068017 baseline=5068017 files=80 diff=b219c962ed3f untracked=31/98495454647c`. Developer checks on Windows: Release build 0 warnings, format, .NET 946/946, interface 895/895, browser specs broken-references and app passed.

## Review 3 (2026-12-21): Analysis 3 on `diff=b219c962ed3f` (fix tier, one reviewer)

- ANALYSIS-001 remainder / QA-101, -102, -103 fixed (probes C, D, E, F through a Release backend: 204, no packed line, notice cleared, `git log --all` works); ANALYSIS-104 fixed by reading the code (the catch list matches `Guarded`; no endpoint test, the trigger could not be made deterministic). .NET 946/946.
- ANALYSIS-201 (suggestion, a test assertion that is always true in one case): deferred to step 8d.
- Deferred to step 8d together: ANALYSIS-004, the rest of ANALYSIS-006, ANALYSIS-009, ANALYSIS-201, the pre-push hook output in the push log, and `UnauthorizedAccessException` in the refresh catch of `RepositoryTab`.

## Acceptance (PM, 2026-12-21)

- Every scenario of `damaged-repositories` has evidence in QA 1 and QA 2 (scenario map in qa-001.md, rechecks in qa-002.md and analysis-003.md). Not verified: macOS; "never on its own" during a fetch (by source and the real window, no test); the unexpected-error and unreachable-git paths through a live endpoint (server tests and source).
- The PM looked at the developer's light notice and dark unreadable screenshots and at QA's real-window notice screenshot.

## Release 0.1.1 (2026-12-21)

- Validate 50835394125 on the branch (`b8da8ea`): Windows and macOS passed, the macOS browser step passed too (with retries; `macos-logs` uploaded), Windows without flaky specs.
- With the user's "yes, go ahead": merged into `main` as `f84765d` (`--no-ff`, tree identical to `b8da8ea`), pushed with the annotated tag `v0.1.1`. Release run 50851919527: Validate on both systems and publish passed. Not a pre-release, not a draft.
- PM check of the four public files: ZIP SHA-256 `4f39757aa4a2…ab9c35` equals the `.sha256` file and `archiveHash`; `openssl dgst -verify` with `docs/release-signing-key.pub.pem`: Verified OK; key fingerprint is the documented one; the description says version 0.1.1, commit `f84765d`, win-x64, layout 1; `releases/latest` is `v0.1.1`; release notes pasted.
- Open: task 7.2, the user's update of the installed 0.1.0.

## The user's update (2026-12-21, task 7.2 and gate B)

- The user: "update worked good. after update the issue has been resolved." The installed copy's log shows Check for updates (asked) answered Available at 18:54:29, 0.1.1 installed and selected at 18:54:42, the restart into it, and `Switchyard 0.1.1 (f84765d) starting` at 18:54:46; `current.json` names 0.1.1 with 0.1.0 as `previous`. This is also the first update of a real installation, which proves the 0.1.0 update path on the user's machine.

