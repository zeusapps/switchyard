Ledger format: 1

# Ledger: release-without-macos

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-31 00:34
- Stage: closed
- Target: the change commit `66e13c7`, merged into `main`
- Waiting for the user: nothing. The user reviews the PM's decisions of the night
- Next: nothing. The tag `v0.1.5` showed on 2026-12-31 that a tag run skips the macOS job and publishes

## Current orchestrator

- Client / version: Claude Code 2.1.358
- Session identity: PM session of 2026-12-30, the same that runs step 10f
- Since (UTC): 2026-12-30 23:03
- Previous owner: none

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-30 23:01 | Before an unattended night the user allowed the PM to finish step 10f and to release everything, said that the app is at an early stage, that the PM resolves issues itself and records each decision for a review the next day, and that macOS does not hold a release (no Mac package is published, and a Mac runs a build from the repository), so the macOS tests can be skipped | This change. The PM told the user its reading, a small change that makes a version tag run the Windows checks only, and the user answered with a go-ahead. The PM approves this plan at gate A in the user's place, because the user named what the change does, and passes gate B the same way. Both are listed for the user's review |
| 2026-12-30 23:08 | PM's choice while the user is away, for the user's review. The developer returned a choice: GitHub's documentation does not say whether the skipped macOS job would also skip the `publish` job, and a report of a user says that it would. The PM chose to give `publish` a condition of its own (it starts when the run is not cancelled and the called Validate succeeded). The other option was to leave `release.yml` unchanged and find out at the next version tag | The plan has the reason in design decision D1 and the new task 1.3. The condition does not let a release start after a failed Validate. The user can see the line in `.github/workflows/release.yml` under `publish` |
| 2026-12-30 23:16 | Gate B, passed by the PM in the user's place under the permission of the first row. The user did not try the result: nothing of it can be tried before a version tag | The PM pushes the branch, merges after the Windows job of the hosted check, archives and cleans up. PM's choices for the user's review: (1) the macOS job is skipped only for a version tag, and a push to a branch keeps it; the other option was to take the macOS job out of Validate altogether. (2) The `publish` job got a condition of its own; the other option was to leave `release.yml` unchanged. (3) Two document sentences outside the first plan were corrected in this change; the other option was to leave them for later. The user can see all three in the two workflow files and in `docs/releases.md` |
| 2026-12-30 23:43 | PM's choice while the user is away, for the user's review. The hosted check of the branch failed on Windows in one browser test of the keyboard, in a change that holds no product code. The PM chose to run the failed job once more and to have the test's wait repaired in step 10f, whose fix round opens that test file. The other option was to stop the night's work until the user is back | The merge waits for a green Windows job. The repair of the test is recorded in the ledger of `browse-openspec-changes` |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default) | none | Group 1: tasks 1.1-1.2 | `3a953b5` | 2026-12-30 23:03 | 2026-12-30 23:08 | done: tasks 1.1 and 1.2 edited; the YAML parse and the searches passed on Windows; one point of the documentation not confirmed, returned to the PM as a choice | 3 changed files; handoff in History | none |
| Build 2 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default; the same developer, continued) | none | Task 1.3 | `3a953b5`, `files=3 diff=2a13ffce8a26 untracked=0/e3b0c44298fc` | 2026-12-30 23:08 | 2026-12-30 23:09 | done: task 1.3; the YAML parse passed on Windows | 1 changed file; handoff in History | none |
| QA 1 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 (role default; the report confirms the model) | none | Light final review: correctness and safety of the two workflows, the documents, hygiene | `3a953b5`, `files=4 diff=1fe772485d1f untracked=0/e3b0c44298fc` | 2026-12-30 23:09 | 2026-12-30 23:13 | done: the workflows and the documents pass and are safe to merge; 2 findings, both in the records and the spec; the path of a version tag is not verified | `reports/qa-001.md` | QA-001 to QA-010 |
| Analysis 1 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6 (role default; the report confirms the model) | none | Light final review: the two conditions and their comments; reads only | `3a953b5`, `files=4 diff=1fe772485d1f untracked=0/e3b0c44298fc` | 2026-12-30 23:09 | 2026-12-30 23:13 | done: accept; no critical finding and no warning; 2 suggestions about documents | `reports/analysis-001.md` | ANALYSIS-001 to ANALYSIS-010 |
| Build 3 | developer | Claude Code 2.1.358 / claude-sonnet-5-6 (role default; the same developer, continued) | none | Task 1.4 (ANALYSIS-002, the part in `docs/development.md`) | `3a953b5`, `files=4 diff=1fe772485d1f untracked=0/e3b0c44298fc` over the first four paths | 2026-12-30 23:13 | 2026-12-30 23:14 | done: task 1.4, one sentence | handoff in History | none |
| QA 2 | qa | Claude Code 2.1.358 / claude-sonnet-5-6 (role default; the same reviewer, continued) | none | Recheck of QA-001 and QA-002; regression of the changed sentence | `3a953b5`, `files=5 diff=184e7081e21a untracked=0/e3b0c44298fc` | 2026-12-30 23:14 | 2026-12-30 23:16 | done: QA-001 and QA-002 fixed; no new finding | `reports/qa-002.md` | QA-011 to QA-015 |
| Analysis 2 | code-analyzer | Claude Code 2.1.358 / claude-opus-5-6 (role default; the same reviewer, continued) | none | Recheck of ANALYSIS-002 | `3a953b5`, `files=5 diff=184e7081e21a untracked=0/e3b0c44298fc` | 2026-12-30 23:14 | 2026-12-30 23:16 | done: ANALYSIS-002 fixed; no new finding | `reports/analysis-002.md` | ANALYSIS-011 to ANALYSIS-015 |

## Findings

Open 0 · deferred 0 · verified 3 · dismissed 1 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | QA 1 | Committable content hygiene: the records | critical | yes | verified | PM | QA 2 (`reports/qa-002.md`) |
| QA-002 | QA 1 | Main spec `release-publishing`, "Browser specs run once" | warning | yes | verified | PM | QA 2 (`reports/qa-002.md`) |
| ANALYSIS-002 | Analysis 1 | Task 1.2: the documents say what the workflows do | suggestion | yes (PM's choice) | verified | developer (`docs/development.md`), PM (the Mac checklist) | Analysis 2 (`reports/analysis-002.md`) |
| ANALYSIS-001 | Analysis 1 | `docs/releases.md`: one statement stands twice | suggestion | no | dismissed | PM | |

## History

### 2026-12-30 23:03 · Planned and approved in the user's place; Build 1 starts

- Why: the release workflow publishes only after Validate passed on Windows and on macOS, and the main spec `release-publishing` says so. The macOS job got no machine at both attempts of this evening, and at four of the last ten runs on `main`.
- The plan: a proposal, a spec delta with one modified requirement ("Publishing from a tag"), a design with two decisions, and three tasks. `openspec validate --strict` passes. The roadmap has step 10g and a note with the user's decision.
- Gate A: approved by the PM in the user's place, under the permission of the User decisions table.
- PM's choices, for the user's review: the macOS job is skipped only for a version tag, and a push to a branch keeps it; the requirement "Validate on both systems" keeps its text; the review of this change is light, because it holds one condition of a workflow and two documents.

### 2026-12-30 23:08 · Build 1 handed off; one more task; Build 2 starts

- Build 1 (developer): the macOS job of `validate.yml` has a condition that is false for a tag, with a comment. `docs/releases.md`: the first sentence and step 4 of the checklist. `README.md`: "for every push" became "for every push to a branch".
- Its checks, on Windows: the YAML parse of `validate.yml` passed; a search of `docs/` and `README.md`, outside the roadmap, finds no sentence that says a release waits for macOS. No build and no test ran, because the change holds no product code.
- Documentation, as the developer reports it with the pages named: the context of a called workflow is the caller's, so the condition sees the tag; a tag does not start Validate a second time, because its push trigger has only a branch filter. Not confirmed: whether a job skipped inside a called workflow skips the caller's job that needs the call. The syntax page says that a skipped job skips the jobs that need it unless they have a condition, and a report of a user describes the bad case for a called workflow.
- PM's check: the diff holds what the handoff says, in the three permitted files; the identity after the run is `files=3 diff=2a13ffce8a26 untracked=0/e3b0c44298fc`.
- PM's decision: task 1.3 adds a condition to the `publish` job (see User decisions). The plan is updated: design D1, the proposal's impact, the tasks, the brief. `openspec validate --strict` passes.
- Roadmap: the developer named five older lines that speak of macOS tests and releases. They are history of steps 8a and 8b and stay as written; the note of step 10g says that it ends the rule of step 8b for releases.

### 2026-12-30 23:09 · Build 2 handed off; the light final review starts

- Build 2 (developer): the `publish` job of `release.yml` has the condition `!cancelled() && needs.validate.result == 'success'` with a comment, under `needs: validate`. Nothing else of the job changed. `docs/releases.md` did not change in this build.
- Its checks, on Windows: the YAML parse of `release.yml` passed. By the documented values of a job's result (success, failure, cancelled, skipped), only a success lets the job start.
- PM's check: the diff of `release.yml` is the comment and the condition; the identity is `files=4 diff=1fe772485d1f untracked=0/e3b0c44298fc`. Tasks 1.1 to 1.3 are checked.
- Not verified: on GitHub, that the macOS job is skipped for a tag and that `publish` then starts. Only the next version tag shows it.
- Review: QA 1 and Analysis 1, both light, at the same time on their own reports. Neither runs a build or a test suite: the change holds no product code.

### 2026-12-30 23:13 · QA 1 and Analysis 1 returned; triage; Build 3 starts

- QA 1 (`reports/qa-001.md`): the two workflows and the two documents do what the plan says and are safe to merge; a release cannot be published after a failed Validate; identity before and after `files=4 diff=1fe772485d1f`. Not verified, as the plan says: on GitHub, that a tag run skips the macOS job, that the call then reports a success, and that `publish` starts.
- Analysis 1 (`reports/analysis-001.md`): accept. Both conditions are right and minimal. `!cancelled()` is needed, because a condition with no status function gets an implied check for success of every needed job, and that would bring back the skip. A hypothesis that no page settles: the call's result is a success when its macOS job is skipped; if it is not, nothing is published.
- QA-001 (critical by the rule on private context): five places of the records gave a fact about the users of the product. The PM wrote a general fact in its place in the proposal, the design, the brief, this ledger and the roadmap's note. The value is not repeated here. The branch's earlier record commits are local; the PM replaces them with clean commits before the push, so that no pushed commit holds the sentence.
- QA-002 (warning): the main spec's requirement "Browser specs run once" says "on each system", which is not true of a tag run after this change. The delta now modifies that requirement, with one new scenario. `openspec validate --strict` passes.
- ANALYSIS-002 (suggestion): one sentence of `docs/development.md` implies that the call for a tag also runs the macOS job, and one line of the Mac checklist says "every push". PM's choice: fix both now, because task 1.2 asks that the documents say what the workflows do. The developer gets task 1.4 for `docs/development.md`; the PM corrected the Mac checklist, which is the PM's file.
- ANALYSIS-001 (suggestion): dismissed. The checklist's step 4 repeats on purpose that a tag runs the Windows checks only: a maintainer reads that step alone at a release.

### 2026-12-30 23:14 · Build 3 handed off; the rechecks start

- Build 3 (developer): in "Continuous integration" of `docs/development.md` the sentence about the call from `release.yml` now says that for the run of a version tag only the Windows job runs. Its second half became a sentence of its own with the same words. Nothing else of the file changed.
- PM's check: the diff of the file is that one line; the identity over the five paths is `files=5 diff=184e7081e21a untracked=0/e3b0c44298fc`. Task 1.4 is checked.
- Rechecks: QA 2 for QA-001 and QA-002 and the changed sentence; Analysis 2 for ANALYSIS-002. Both read only.

### 2026-12-30 23:16 · Rechecks passed; accepted; clean commits; the branch is pushed

- QA 2 (`reports/qa-002.md`): QA-001 fixed, QA-002 fixed, no new finding. `openspec validate --strict` passed. The four files of QA 1 are unchanged, and the diff of `docs/development.md` is one line. The hygiene patterns and the reading of the added text passed. Identity before and after `files=5 diff=184e7081e21a`.
- Analysis 2 (`reports/analysis-002.md`): ANALYSIS-002 fixed in both places, no new finding, the same identity.
- PM's hygiene search over every file of the change and the diff of the implementation files: no hit but the reports' own lists of patterns and their mention of baseline text.
- Redaction: the earlier local record commits of the branch held the sentence of QA-001 in older versions of four files. The PM replaced them with one clean commit before the first push, so no pushed commit holds it. The value is not repeated here.
- Accepted by the PM. No scenario can run before a version tag; QA covered the five scenarios of "Publishing from a tag" by reading the workflows. The PM read the diff of the two workflows.
- Gate B: passed in the user's place (see User decisions). The branch is pushed under the user's permission for the night.

### 2026-12-30 23:43 · The hosted check of the branch failed in one browser test; second attempt planned

- Validate run 52860457234 on the change commit, first attempt. Windows: every step passed but the browser tests, with 735 passed, 129 skipped and 1 failed. The failed test is "Open key file makes a file that changes no key until a line is taken in, and leaves an existing one alone" in `ui/e2e/keyboard-operation.spec.ts`: after the second "Reload key map" the new key did not open the search within 15 seconds. The macOS job got a machine this time and was still running when this was written.
- Cause, as the PM reads the test: after the second reload the test waits only for a notice to be hidden, which is true at once, so the key can be pressed before the app has taken in the new key map. After the first reload the test waits for the app's message. This is a fault of the test's timing. The change holds two workflow conditions and document sentences and cannot cause it.
- This is the second test that failed once on the hosted Windows machine within a day; the first is the diff view test that the roadmap marks for a later review. Browser tests have no retry in Validate.
- Decision: see User decisions.

### 2026-12-31 00:34 · The hosted check passed at its second attempt; merged, archived, closed

- Validate run 52860457234 on `66e13c7`. First attempt: Windows failed in the one browser test named above; macOS passed in full, so a push to a branch still runs the macOS job with the new condition. Second attempt, the failed job only: Windows passed in full.
- Merged into `main` without fast-forward. The delta is synced into the main spec `release-publishing`: "Publishing from a tag" and "Browser specs run once". The change is archived, the roadmap has step 10g as done with its completion note, and task 2.1 is checked.
- The worktree and the local branch are removed. The branch on GitHub goes after the push of `main`.
- The repair of the failed test's wait is task 5.10 of `browse-openspec-changes`.

### 2026-12-31 01:06 · Pushed; the hosted check on `main`

- `main` is pushed with the merge `b52d59e` and the archive commit `b2dd69e`. The branch is removed on GitHub too.
- Validate run 52871697058 on `b2dd69e`: Windows passed in full, with the package and its smoke test. The macOS job got no machine and was cancelled with no step run; it had passed for the same content on the change's branch. By the user's standing rule a Mac job without a machine holds nothing, and it was not started again.

### 2026-12-31 06:24 · The first version tag: the change does what it says

- The tag `v0.1.5` on `9eda399` started the release run 52912012694. The macOS job of the called Validate was skipped, the Windows job passed, the call reported a success, and `publish` started and published version 0.1.5 with its four files. The release took 26 minutes from the tag.
- This closes the gap that was left open at the close of the change.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: `qa-002.md` and `analysis-002.md` on the last target; `qa-001.md` and `analysis-001.md` on the target of before the fixes
- Acceptance: accepted by the PM on 2026-12-30; gate B passed by the PM in the user's place on 2026-12-30, for the user's review
- Findings: 3 verified, 1 dismissed, none open
- Gaps not verified: none. The release run 52912012694 for the tag `v0.1.5` skipped the macOS job, reported a success and published
- Commit: `66e13c7`, the change with its artifacts; merged into `main` as `b52d59e`; archive commit `b2dd69e`. Validate run 52871697058 on `main`: Windows passed, the macOS job got no machine. Validate run 52860457234 on that commit: the first attempt failed on Windows in one browser test outside this change and passed on macOS; the second attempt passed on Windows. Merged into `main` after that
- OpenSpec tasks: 5 of 5 done
