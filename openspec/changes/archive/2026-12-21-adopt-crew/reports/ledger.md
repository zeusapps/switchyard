Ledger format: 1

# Ledger: adopt-crew

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-21T21:42Z
- Stage: 6. Close: on GitHub with step 8g's push; archived
- Target: `head=d3f2782 baseline=d3f2782 files=68 diff=f37fd618f7d0 untracked=9/533dbf73f03f` before the commit (paths `.agents .claude .codex AGENTS.md docs openspec/config.yaml`)
- Waiting for the user: approval to push the close commit and the tag `pre-crew`
- Next: none in Switchyard; Crew's roadmap records the adoption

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
| 2026-12-21T18:17Z | Comparison, task 2.2: every row as proposed. Switchyard rules CMP-002, 003, 004, 005, 006, 007, 009, 011, 012, 018 go in the profile with the report's text and place; the Launcher line is added to Layout. Drop CMP-001, 010, 014, 015, 016, 019. CMP-013 in Crew. CMP-008 and CMP-017 become proposals for Crew | Group 3 may start |
| 2026-12-21T18:17Z | Outside the compared files: the gate B trial package goes in Product rules as the report words it; the overnight-approval pattern and a refresh of Crew's `docs/profile-example.md` become proposals for Crew | Group 3 writes the gate B item |
| 2026-12-21T18:17Z | Settings as proposed: `review` `{ "groups": [], "final": ["qa", "code-analyzer"], "fixRounds": 2 }`; no `models` key (defaults); `addons` none, bug hunter to be turned on before steps 9 and 11; `platforms` Windows and macOS with the report's checks; `clients` both; `commits` `main`, `Validate`, `merge`; `skills` and `roles` empty; screenshots light and dark of each changed view | Group 3 writes the settings |
| 2026-12-21T18:33Z | Gate B, in part: merge into `main` now, locally; no push yet. The user then runs one small change under Crew, the PM checks how it went, and the migration closes after that | The PM merges `change/adopt-crew` into `main` without `Validate` (no push, so no CI run). Push, the tag push and the archive wait |
| 2026-12-21T21:37Z | Step 8g's session pushed `main` with step 8g on the user's decision, which also published this change's six commits; the user then said "it's merged" | The trial is over; the PM closes this change. The tag `pre-crew` stays local until the user approves its push |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| build-1 | developer | Claude Code 2.1.353 / claude-sonnet-5-5 | none | 1.2 | `715dfb2`, identity above | 2026-12-21T18:10Z | 2026-12-21T18:12Z | handed off | `before-crew/`, `reports/handoff-build-1.md` | none |
| compare-1 | code-analyzer | Claude Code 2.1.353 / claude-opus-5-5, effort high | none | 2.1 | `715dfb2`, identity above | 2026-12-21T18:10Z | 2026-12-21T18:15Z | handed off | `reports/comparison.md` | CMP-001 to CMP-099 |
| build-2 | developer | Claude Code 2.1.353 / claude-sonnet-5-5 | none | 3.1-3.3 | `d3f2782` | 2026-12-21T18:17Z | 2026-12-21T18:19Z | handed off | `.agents/profile.md`, `.claude/settings.json`, `AGENTS.md`, `reports/handoff-build-2.md` | none |
| build-3 | developer | Claude Code 2.1.353 / claude-sonnet-5-5 | none | 4.1-4.2 | `d3f2782`, `files=3 diff=939426ee7674 untracked=1/31c5059fc7fc` | 2026-12-21T18:19Z | 2026-12-21T18:22Z | handed off | the files of design decision 5, `openspec/config.yaml`, the OpenSpec skills, `reports/handoff-build-3.md` | none |
| qa-final-1 | qa | Claude Code 2.1.353 / claude-sonnet-5-5 | none | final target, tasks 1.2-4.2 | `d3f2782`, `head=d3f2782 baseline=d3f2782 files=68 diff=f37fd618f7d0 untracked=9/857478a36729` | 2026-12-21T18:22Z | 2026-12-21T18:25Z | handed off | `reports/qa-001.md` | QA-001 to QA-020 |
| analysis-final-1 | code-analyzer | Claude Code 2.1.353 / claude-opus-5-5, effort high | none | final target, tasks 1.2-4.2 | `d3f2782`, `head=d3f2782 baseline=d3f2782 files=68 diff=f37fd618f7d0 untracked=9/857478a36729` | 2026-12-21T18:22Z | 2026-12-21T18:27Z | handed off | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-020 |
| fix-1 | developer | Claude Code 2.1.353 / claude-sonnet-5-5 | none | ANALYSIS-001 | `d3f2782`, files=68 diff=f37fd618f7d0 | 2026-12-21T18:27Z | 2026-12-21T18:28Z | handed off | `.agents/profile.md`, `reports/handoff-fix-1.md` | none |
| recheck-1 | code-analyzer | Claude Code 2.1.353 / claude-opus-5-5, effort high | none | ANALYSIS-001 and regression | `d3f2782`, files=68 diff=f37fd618f7d0 untracked=9/533dbf73f03f | 2026-12-21T18:28Z | 2026-12-21T18:30Z | handed off | `reports/analysis-002.md` | ANALYSIS-021 to ANALYSIS-030 |

## Findings

Open 0 · deferred 4 · verified 1 · dismissed 0 · duplicate 0

QA's report `qa-001.md` has no findings.

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANALYSIS-001 | [analysis-001](analysis-001.md) | 3.1, CMP-007 | warning | yes: Crew's developer runs every item of the "Interface tests" entry, so the full browser suite would run in developer runs, against the user's decision | verified | recheck-1 | [analysis-002](analysis-002.md) |
| ANALYSIS-002 | [analysis-001](analysis-001.md) | 3.1, settings | suggestion | no | deferred | unassigned | n/a |
| ANALYSIS-003 | [analysis-001](analysis-001.md) | 3.1 | suggestion | no | deferred | unassigned | n/a |
| ANALYSIS-004 | [analysis-001](analysis-001.md) | 3.1 | suggestion | no | deferred | unassigned | n/a |
| ANALYSIS-005 | [analysis-001](analysis-001.md) | scripts | suggestion | no | deferred | unassigned | n/a |

## History

### 2026-12-21 · Plan

- The PM planned the change from Bell Tower's adoption (archived `adopt-crew` there) and Crew's "Adoption in a repository". Switchyard has no spec of its agent workflow, so the change sets `skip_specs: true`. Crew is already installed on this machine, so the plan has no install group.

### 2026-12-21T18:05Z · Gate A

- The user approved the plan and the placement as step 8f. The PM tagged `715dfb2` as `pre-crew` (task 1.1) and committed row 8f.
- build-1 and compare-1 start at the same time: they write different paths, and the comparison reads the local files in the working tree, which group 1 does not change.

### 2026-12-21T18:15Z · build-1 handed off

- 21 files copied from `715dfb2` and 37 generated OpenSpec files listed, 58 manifest rows. The PM checked each row's SHA-256 against `git show 715dfb2:<path>` and each copy against its row with its own script: 58 rows, no mismatch. Task 1.2 done. Identity after: `head=9ab5734 baseline=715dfb2 files=30 diff=f0ad64e8c379 untracked=23/7f8801e4de84` (the 22 new files of the run plus its handoff, and the PM's ledger and tasks edits).

### 2026-12-21T18:15Z · compare-1 handed off

- `reports/comparison.md`: 19 rows (In Crew 1, Switchyard rule 10, Proposal for Crew 2, Drop 6), the items outside the compared files, and proposed settings. Identity before and after equal. The PM checked the main claim of CMP-007 and CMP-008 in Crew: `roles/developer.md` L26 runs every interface test, and `docs/profile-example.md` L18 says the developer runs both suites when `ui/` changes.

### 2026-12-21T18:19Z · build-2 handed off

- `.agents/profile.md` (96 lines), `.claude/settings.json`, `AGENTS.md`. The PM checked: the settings file parses and holds `$schema` and `outputStyle` `crew:PM` only; `git diff AGENTS.md` changes only the workflow section; the profile's settings are the approved JSON. `crew check` reports no profile error; the old roles, templates and OpenSpec warnings remain for group 4. Identity after: `head=d3f2782 baseline=d3f2782 files=3 diff=939426ee7674 untracked=1/31c5059fc7fc`. Tasks 3.1-3.3 wait for the final review.

### 2026-12-21T18:22Z · build-3 handed off; final review starts

- 17 local workflow files deleted after a hash check against `before-crew/`; empty folders removed; `docs/development.md` links to `AGENTS.md`; `skillsScope: project` added; `openspec update` (1.13.1 to 2.4.1) removed the 12 `/opsx` command files and added the `openspec` router skill; the developer compared the home folder before and after: no change. The PM reran `crew check` ("no problems") and changed the note of 2026-12-18 in `docs/roadmaps/v1.md` to name `.agents/profile.md` (task 5.2, first half).
- Final review by `final` of the change's settings (defaults): QA and the code analyzer, at the same time, on `head=d3f2782 baseline=d3f2782 files=68 diff=f37fd618f7d0 untracked=9/857478a36729`. No product file changed, so QA runs no build or test suite.

### 2026-12-21T18:27Z · Final reviews in; triage

- qa-final-1: no findings; identity before and after equal. Not performed: the Codex start check (the user's, after the merge) and an own home-folder check.
- analysis-final-1: ANALYSIS-001 to 005. Identity before and after equal.
- ANALYSIS-001: the PM read profile L14-17: the full suite is a sub-item of "Interface tests", which Crew's `roles/developer.md` L26 runs in full. A clear fix in scope (its own Commands item; the meaning the user approved does not change), so it goes to the developer with no user question. The analyzer rechecks it.
- ANALYSIS-002 to 005: suggestions, deferred by the severity gate; see Follow-ups.

### 2026-12-21T18:30Z · Accept

- recheck-1: ANALYSIS-001 verified, no regression, no new finding. The PM marked it verified.
- Hygiene: QA's search (`qa-001.md`) covered the target before fix-1; the PM ran the same search over the files written after it (the profile, the change folder): no hit.
- Tasks 3.1 to 5.2 done: `crew check` "no problems"; `openspec validate adopt-crew --strict` passes; row 8f says built, merge waiting.

### 2026-12-21T18:33Z · Merged locally

- The user asked to merge first and to try one small change under Crew before the close. Crew's rule is to merge after `Validate` passes; the user chose otherwise for this change, which changes no product file. `Validate` runs when `main` is pushed, before the archive.

### 2026-12-21T18:48Z · Start check in Claude Code (design decision 6)

- The user opened a new Claude Code 2.1.353 session in Switchyard on `main` and shared two screenshots. "who are you?": it answers as the PM for Switchyard, names `docs/roadmaps/v1.md`, gate A and gate B, says step 8f is merged and step 8b comes next. "what agents do you have?": `crew:developer`, `crew:qa`, `crew:code-analyzer`, and `crew:bug-hunter` as off because `addons` is empty; it reads the `review` setting correctly (no group reviews; QA and the analyzer at the end; 2 fix rounds). The local voice from `~/crew-extras/` is used in the chat. Passed for Claude Code. Codex: not checked yet.


### 2026-12-21T21:40Z · Trial change under Crew: step 8g

- The user ran step 8g (`show-author-avatars`) under Crew in a new Claude Code 2.1.353 session. The PM of this change read its archived ledger, brief, reports and commits (`7e47b9d` to `7ef73c8`); nothing in that change was touched.
- Followed the profile: no group reviews; QA and the code analyzer at the end, in parallel; one fix round of two; rechecks by the role that reported each finding; role default models. The full browser suite ran only in QA, once per review target (qa-1 and qa-2); the developer ran only named specs, the code analyzer only targeted tests. Findings: 5 verified, 11 deferred. The PM checked the specialists' claims: it found a wrong source file named in dev-1's handoff, and the code analyzer found that a test of fix-1 did not do what the handoff said.
- The PM records are in plain words: no Cyrillic in any added text line, and no account name, email or home folder path in the added files.
- Small points, not blocking: two rows of step 8g's ledger are out of time order; its Target line names `7e47b9d`, before the ring tweak, which the Completion names.
- The session made its own worktree because this ledger had an uncommitted note in the main checkout and it took that for another session at work. That was the safe choice. A lesson for Crew: an uncommitted PM record in the main checkout looks like another session's work.

### 2026-12-21T21:42Z · On GitHub; close

- Step 8g's push of `change/show-author-avatars` (`102cb38`) and of `main` (`5a71617`) published this change's commits `e3a5f39` to `adc9308`. `Validate` run 50900193335 on `102cb38`, which includes this change: Windows passed every step; macOS was cancelled with no runner, as `main`'s run before this change was (left to step 8b). `Validate` on `main` `5a71617` was queued at the time of writing.
- Row 8f in `docs/roadmaps/v1.md` marked done, with a completion note for ANALYSIS-003, 004 and 005. Change archived with no spec update (it has no specs).

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |
| ANALYSIS-002 | The macOS checks "window check" and "interface tests" do not map to the profile, and it does not say the macOS evidence comes from `Validate` | Step 8b `fix-macos-browser-tests`, which changes the macOS checks |
| ANALYSIS-003 | Layout and Tests restate `AGENTS.md`, shared decisions 1 and 9 and a line of Crew's QA role | A later tidy of the profile; the step's completion note in `docs/roadmaps/v1.md` |
| ANALYSIS-004 | The drift-check sentence in Layout names no role that acts on it | Same as ANALYSIS-003 |
| ANALYSIS-005 | `scripts/review-identity.ps1` duplicates Crew's script and has no user now | The step's completion note in `docs/roadmaps/v1.md` |

## Completion

- Current reports: [qa-001](qa-001.md) (final target; no finding), [analysis-001](analysis-001.md) (final target), [analysis-002](analysis-002.md) (recheck after fix-1)
- Acceptance: satisfied: every replaced file kept with matching hashes; every comparison row decided and in place; `crew check` no problems; OpenSpec 2.4.1 skills in the project, no write in the home folder
- Findings: 1 verified, 4 deferred (Follow-ups), 0 open
- Gaps not verified: the Codex start check of design decision 6 (Claude Code passed on 2026-12-21); the macOS job of `Validate` (no runner)
- Trial: step 8g ran under Crew and followed the profile (History, 21:40Z)
- Commit: `1e48e47` on `change/adopt-crew`, merged into `main` as `adc9308`; published with step 8g's push. CI: `Validate` run 50900193335 on `102cb38`: Windows passed, macOS cancelled with no runner. Tag `pre-crew` on `715dfb2`: local only until the user approves its push
- OpenSpec tasks: all done
