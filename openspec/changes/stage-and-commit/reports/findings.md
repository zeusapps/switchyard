# Findings: stage-and-commit

Orchestrator-owned ledger. Preserve entries and dated history across rechecks, resumption and archive.

## Current orchestrator

- Client / version: Claude Code 2.1.352
- Session identity: 34600cc8-e160-42ff-b16f-c6627b7385c9
- Since (UTC): 2026-12-18 00:00
- Previous owner: none

## Gates

- Gate A: on 2026-12-17 the user asked for steps 5a and 6 to be built overnight and let the PM approve both plans. The PM approved this plan after `openspec validate --strict` passed.
- Gate B, merge into the local `main`: waits for the user, after steps 5 and 5a.
- Nothing is pushed. The branch `change/stage-and-commit` is built in the worktree `D:/Code/ZeusApps.Git.6` and starts at step 5a's last commit `11cc17d`.
- On 2026-12-18 the user ended the break and asked to resume step 6: recheck Build 15, then rebase onto `main` and the trial.
- On 2026-12-18, late, the user went to sleep and asked the PM to finish step 6 up to the trial, then build step 6a and experiment with step 7. The merge waits for the user's trial.
- Two milestones: task group 1 (writing in Core and Server), then task group 2 (interface), each reviewed by QA and the code analyzer.

## Choices for the user's review

The PM made these choices in place of the user. Each can change after the trial.

1. Staging and unstaging never ask; discarding always asks and names what is lost; discarding an untracked file deletes it permanently (no recycle bin).
2. Hunk and line staging only in the source view. Untracked files, rendered Markdown and diffs with whitespace ignored offer whole-file actions only.
3. Line choice: click a changed line's gutter, Shift extends, Ctrl toggles, Space for the keyboard; a bar above the diff offers the action.
4. Commit box at the bottom of the details panel with a summary and a description, "Commit N files", Ctrl+Enter, and an Amend checkbox that fills the last message.
5. The draft message lives per tab while the app runs and is not saved across restarts.
6. Amending a commit that a remote branch contains asks first. Committing during a merge, rebase, cherry-pick or revert is unavailable until steps 10 and 11.
7. Hooks and signing run as git is configured. There is no "skip hooks" option and no timeout.
8. Conflicted files offer no staging action in this step.
9. In All files, only changed entries offer staging actions.
10. A typed commit message keeps lines that start with `#` (issue references such as `#123`); git only trims trailing spaces and blank lines.
11. Single lines cannot be chosen in a renamed file or in part of an added or deleted file; whole-file actions remain.
12. A line choice at the end of a file without a final newline must include the last change; otherwise it is refused with a reason.
13. Choosing several files: Ctrl or Cmd+click, Shift+click, Ctrl+Space and Shift+arrows, within one group.
14. In the diff, the arrow keys move between changed lines while lines can be chosen; Page keys and the wheel still scroll; Escape clears a choice before it closes the diff.
15. The commit box has a summary and a description field; the question about a pushed commit comes when Commit is pressed, not when Amend is ticked.
16. git's message for a failed file action shows under the file list, named by group; a refused line choice shows in the bar above the diff.
17. The row buttons are reached by mouse; by keyboard, files are staged through the context menu (Shift+F10) or the command panel, not by a single key.
18. The tab-close question keeps its focus on the close button for now (ANALYSIS-036 item 3 would change that).

## Assignments and reservations

| Assignment | Role / owner | Client / model | Model override rationale | Task IDs / target | Report / evidence paths | Reserved new finding IDs | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | Developer | Claude Code | none: role default | Tasks 1.1–1.4 | inline handoff | none | Received |
| QA 1 | QA | Claude Code | none: role default | Milestone 1: tasks 1.1–1.4 | `qa-001.md` | QA-001–020 | Received |
| Analysis 1 | Code analyzer | Claude Code | none: role default | Milestone 1: tasks 1.1–1.4 | `analysis-001.md` | ANALYSIS-001–020 | Received |
| Build 2 | Developer | Claude Code | none: role default | ANALYSIS-001–008, QA-001 | inline handoff | none | Received |
| Analysis 2 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-001–008 | `analysis-002.md` | ANALYSIS-021–030 | Received |
| Build 3 | Developer | Claude Code | none: role default | Tasks 2.1–2.4, ANALYSIS-021–023 | inline handoff | none | Received |
| QA 2 | QA | Claude Code | none: role default | Milestone 2: tasks 2.1–2.4 | `qa-002.md` | QA-021–040 | Received |
| Build 4 | Developer | Claude Code | none: role default | ANALYSIS-031–036, QA-021–025, QA-027 | inline handoff | none | Received |
| QA 3 | QA | Claude Code | none: role default | Fix recheck: QA-021–025, QA-027; full Edge and WebKit runs | no report (stopped) | QA-041–060 unused | Stopped |
| Build 5 | Developer | Claude Code | none: role default | ANALYSIS-051–055 and two notes of Analysis 4 | inline handoff | none | Received |
| QA 4 | QA | Claude Code | none: role default | Recheck: QA-021–025, QA-027; full Edge and WebKit runs; Build 5 | `qa-004.md` | QA-061–080 | Received |
| Build 6 | Developer | Claude Code | none: role default | Task 3.2; ANALYSIS-071, 072; QA-061, 062; the commit-box focus test | inline handoff | none | Received |
| Build 7 | Developer | Claude Code | none: role default | Shared write queue per git common folder | inline handoff | none | Received |
| QA 5 | QA | Claude Code | none: role default | Completion: task 3.1; rechecks of QA-023, 061, 062 and the focus test | `qa-005.md` | QA-081–100 | Received |
| Build 8 | Developer | Claude Code | none: role default | ANALYSIS-091–093, 095, 096; the exception note for 094; QA-081 | inline handoff | none | Received |
| QA 6 | QA | Claude Code | none: role default | Fix recheck of ANALYSIS-095 in the browser; pictures of the gutter | `qa-006.md` | QA-101–120 | Received |
| Build 9 | Developer | Claude Code | none: role default | ANALYSIS-111, 112; the stale hash comment | inline handoff | none | Received |
| QA 7 | QA | Claude Code | none: role default | Fix recheck of ANALYSIS-112 in the browser; the full Edge suite on the final target; the `overlays` failure | `qa-007.md` | QA-121–140 | Received |
| Analysis 8 | Code analyzer | Claude Code | none: role default | Fix recheck of ANALYSIS-111 and the code of 112 | `analysis-008.md` | ANALYSIS-131–150 | Received |
| Build 10 | Developer | Claude Code | none: role default | TRIAL-001 of step 5's trial (the count of uncommitted changes and the file list disagree) | inline handoff | none | Received |
| QA 8 | QA | Claude Code | none: role default | Fix recheck of TRIAL-001 in the browser | `qa-008.md` | QA-141–160 | Received |
| Analysis 9 | Code analyzer | Claude Code | none: role default | Fix recheck of TRIAL-001 in the code | `analysis-009.md` | ANALYSIS-151–170 | Received |
| Analysis 7 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-091–093, 095, 096 and the hash note | `analysis-007.md` | ANALYSIS-111–130 | Received |
| Analysis 6 | Code analyzer | Claude Code | none: role default | Completion: the whole change; rechecks of ANALYSIS-071, 072; task 3.2 notes | `analysis-006.md` | ANALYSIS-091–110 | Received |
| Analysis 5 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-051–055 | `analysis-005.md` | ANALYSIS-071–090 | Received |
| Analysis 4 | Code analyzer | Claude Code | none: role default | Fix recheck: ANALYSIS-031–036 | `analysis-004.md` | ANALYSIS-051–070 | Received |
| Analysis 3 | Code analyzer | Claude Code | none: role default | Milestone 2: tasks 2.1–2.4; recheck ANALYSIS-021–023 | `analysis-003.md` | ANALYSIS-031–050 | Received |
| QA 12 | QA | Claude Code (resolved `claude-sonnet-5-5`) | none: role default | Fix recheck of Build 15: QA-181, 192, 193; regression at `overlays.spec.ts:130`, `:230`; target `head=07ec068 baseline=549d9d6 files=9 diff=d4da2b934746` | `qa-012.md`, `screenshots/qa-012-*.png` | QA-201–220 (201, 202 used) | Received |
| Analysis 15 | Code analyzer | Claude Code | none: role default | Fix recheck of Build 15: ANALYSIS-221, 222; same target; no browser suites while QA 12 runs | `analysis-015.md` | ANALYSIS-231–250 (unused) | Received |
| Build 16 | Developer | Claude Code | none: role default | QA-202; QA-192 second round (with QA-201) | inline handoff | none | Received |
| QA 13 | QA | Claude Code | none: role default | Fix recheck of Build 16: QA-202, QA-192 (QA-201); target `head=07ec068 baseline=549d9d6 files=9 diff=2aba389608f9` | `qa-013.md`, `screenshots/qa-013-*.png` | QA-221–240 (unused) | Received |

## Summary

| ID | Source report(s) | Task / requirement | Severity | Blocking decision | Status | Owner | Latest verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-001 | [QA 1](qa-001.md) | 1.3, a no-final-newline replacement | warning (raised by the PM from suggestion) | Yes | duplicate | ANALYSIS-001 | Same cause: a line without a final newline is joined to the next |
| QA-002 | [QA 1](qa-001.md) | 1.3, a staged line that differs only in invalid UTF-8 bytes | suggestion | No: whole-file actions work | deferred | Task 3.2 notes | The diff classification predates this step; recorded as a known limitation |
| ANALYSIS-001 | [Analysis 1](analysis-001.md) | 1.3, `PatchBuilder` joins a line without a final newline to the next | critical | Yes: git applies it and changes lines the user did not choose, in the index or the working tree | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-002 | [Analysis 1](analysis-001.md) | 1.3, mode lines go with a partial patch | warning | Yes: unstaging one line drops a staged executable bit | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-003 | [Analysis 1](analysis-001.md) | 1.3, diff read without fixed prefixes | warning | Yes: with `diff.noprefix` a line goes to the wrong file | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-004 | [Analysis 1](analysis-001.md) | 1.2, unstage before the first commit | warning | Yes: a file edited after staging cannot be unstaged | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-005 | [Analysis 1](analysis-001.md) | 1.4, last message read without plain log options | warning | Yes: a signature check can fill the Amend box | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-006 | [Analysis 1](analysis-001.md) | 1.2, nested repository refused after other paths changed | suggestion | No, taken along: the refusal must come before any change | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-007 | [Analysis 1](analysis-001.md) | Design against code, and two comments on 400 | suggestion | No; the PM corrected decisions 1, 2, 3 and 5 on 2026-12-18; the comments go to Build 2 | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-008 | [Analysis 1](analysis-001.md) | Two diff parsers must number lines alike | suggestion | No, taken along: a small count check | verified | Build 2 | [Analysis 2](analysis-002.md) |
| ANALYSIS-021 | [Analysis 2](analysis-002.md) | 1.3, the property test compares lines as a multiset | suggestion | No, taken along: it is the only regression guard for the final-newline rule | verified | Build 3 | [Analysis 3](analysis-003.md) |
| ANALYSIS-022 | [Analysis 2](analysis-002.md) | 1.3, `diff.suppressBlankEmpty` cuts a diff at a blank context line | suggestion | No, taken along: one option in `DiffBase`, like ANALYSIS-003; recorded by the PM from the report's notes | verified | Build 3 | [Analysis 3](analysis-003.md) |
| ANALYSIS-023 | [Analysis 2](analysis-002.md) | 1.3, the refusal message names the wrong side | suggestion | No, taken along: wording; recorded by the PM from the report's notes | verified | Build 3 | [Analysis 3](analysis-003.md) |
| ANALYSIS-031 | [Analysis 3](analysis-003.md) | 2.2, a discard confirmation sends old line numbers with a newer hash | critical | Yes: it can discard lines the user did not choose, against design Goals and the staging spec | verified | Build 4 | [Analysis 4](analysis-004.md) |
| ANALYSIS-032 | [Analysis 3](analysis-003.md) | 2.2, `hunksOf` recounts from the top for every hunk (247 ms at 100,000 lines and 2,000 hunks) | warning | Yes: large diffs must not get slower | verified | Build 4 | [Analysis 4](analysis-004.md) |
| ANALYSIS-033 | [Analysis 3](analysis-003.md) | 2.1, every refresh clears the chosen entries, cursor and scroll of the file list | warning | Yes: several chosen entries must act together | verified | Build 4 | [Analysis 4](analysis-004.md) |
| ANALYSIS-034 | [Analysis 3](analysis-003.md) | 2.4, lists and diff read twice after a write; commit state read up to three times, stale answers not discarded | suggestion | No | verified | Build 4 | [Analysis 4](analysis-004.md) |
| ANALYSIS-035 | [Analysis 3](analysis-003.md) | 2.2, Space on a focused hunk button chooses a line | suggestion | No | verified | Build 4 | [Analysis 4](analysis-004.md) |
| ANALYSIS-036 | [Analysis 3](analysis-003.md) | Structure: writes in the changes feature, line choice in the view, two question dialogs | suggestion | No | verified | Build 4 | [Analysis 4](analysis-004.md) |
| ANALYSIS-037 | [Analysis 3](analysis-003.md) | Design decision 6 and the committing spec lag behind Build 3 | suggestion | No | verified | PM | Corrected by the PM on 2026-12-18: the spec example and decision 6 (choices 13, 14, 16); `openspec validate --strict` passed |
| QA-021 | [QA 2](qa-002.md) | 2.1, Stage all, Unstage all and Discard fail with a bare 500 on many files (Windows command length) | warning | Yes: a repository with many changes cannot be staged at once | verified | Build 4 | [QA 4](qa-004.md) and QA 3 |
| QA-022 | [QA 2](qa-002.md) | 2.1, hover buttons cover the untracked tag and hide the counts | warning | Yes: visible flaw on every hovered row (found by the PM in Build 3's picture, confirmed by QA) | verified | Build 4 | [QA 4](qa-004.md) |
| QA-023 | [QA 2](qa-002.md) | 2.2, the no-newline label overlaps the next line in the unified layout | warning | Yes: it covers the very line the final-newline rule asks the user to choose | verified | Build 6 | [QA 5](qa-005.md) |
| QA-024 | [QA 2](qa-002.md) | 2.2, 2.3, focus falls to the page after a commit, a refused commit and a line or hunk action | warning | Yes: after a refused commit Ctrl+Enter does nothing until a click | verified | Build 4 | [QA 4](qa-004.md) (the commit-box half has no guarding test; Build 6 adds one) |
| QA-025 | [QA 2](qa-002.md) | 2.1, a failed message starts with the group name, which reads like a verb | suggestion | No, taken along: wording | verified | Build 4 | [QA 4](qa-004.md) and QA 3 |
| QA-026 | [QA 2](qa-002.md) | 2.2, arrow keys move only between changed lines | suggestion | No | dismissed | PM | Build 3's choice 14, already on the user's review list; QA's note goes to the user's trial |
| QA-027 | [QA 2](qa-002.md) | 2.3, the commit box shrinks when the hint hides, so the list jumps | suggestion | No, taken along: small layout fix | verified | Build 4 | [QA 4](qa-004.md) |
| ANALYSIS-051 | [Analysis 4](analysis-004.md) | 2.2, a click between a diff re-read and the next render sends old line numbers with the new hash | warning | Yes: the last route to ANALYSIS-031's loss | verified | Build 5 | [Analysis 5](analysis-005.md) |
| ANALYSIS-052 | [Analysis 4](analysis-004.md) | 2.2, a pending return of focus stays armed after a write that empties the diff and later takes the focus | warning | Yes: it takes the focus from the commit summary | verified | Build 5 | [Analysis 5](analysis-005.md) |
| ANALYSIS-053 | [Analysis 4](analysis-004.md) | 2.1, the file list's reset key has no tab, so chosen entries carry over to another tab | warning | Yes: a write can act on entries chosen in another repository | verified | Build 5 | [Analysis 5](analysis-005.md) |
| ANALYSIS-054 | [Analysis 4](analysis-004.md) | 2.4, the interface re-reads after a refused write although the notice does | suggestion | No, taken along: removes a second mechanism and two wrong comments | verified | Build 5 | [Analysis 5](analysis-005.md) |
| ANALYSIS-055 | [Analysis 4](analysis-004.md) | 2.2, a wall-clock budget in a unit test | suggestion | No, taken along: the project forbids wall-clock budgets | verified | Build 5 | [Analysis 5](analysis-005.md) |
| ANALYSIS-056 | [Analysis 4](analysis-004.md) | Design decisions 1 and 6 lag behind Build 4 | suggestion | No | verified | PM | Corrected by the PM on 2026-12-18 (decisions 1 and 6, and the keyboard sentence QA 2 found); `openspec validate --strict` passed |
| ANALYSIS-071 | [Analysis 5](analysis-005.md) | 2.2, 2.3, two focus returns still take the focus after a slow write | suggestion | No, taken along with task 3.2: one guard for all three focus returns | verified | Build 6 | [Analysis 6](analysis-006.md) |
| ANALYSIS-072 | [Analysis 5](analysis-005.md) | Leftovers: a misplaced doc comment, a stale comment, a test name, two copies of one rule; and from the notes, keep the path with the hash of the read on screen | suggestion | No, taken along with task 3.2 | verified | Build 6 | [Analysis 6](analysis-006.md) |
| QA-061 | [QA 4](qa-004.md) | 2.2, the no-newline label prints over the end of a long line in the unified layout | warning | Yes: it covers code text | verified | Build 6 | [QA 5](qa-005.md) |
| QA-062 | [QA 4](qa-004.md) | 2.2, the no-newline label is never visible side by side | suggestion | No: same geometry at `59a2084`; taken along with QA-061 | verified | Build 6 | [QA 5](qa-005.md) |
| QA-063 | [QA 4](qa-004.md) | List mode: a very long folder part pushes the file name out of view | suggestion | No: identical at `59a2084`, not caused by this step; recorded by the PM from QA 4's observation | deferred | Roadmap, a later look-and-feel step | Tree mode shows the name |
| ANALYSIS-091 | [Analysis 6](analysis-006.md) | 1.1, other tabs' checks hold the shared queue, so they freeze during a long hook and delay the writing tab | suggestion | No, taken: the user would notice it with several worktrees | verified | Build 8 | [Analysis 7](analysis-007.md) |
| ANALYSIS-092 | [Analysis 6](analysis-006.md) | 1.1, the weak registry and its process-wide test | suggestion | No, taken: simpler, and the test may be flaky | verified | Build 8 | [Analysis 7](analysis-007.md) |
| ANALYSIS-093 | [Analysis 6](analysis-006.md) | 3.2, three wrong sentences and two missing limitations in the notes | suggestion | Yes for task 3.2: the notes must match the code | verified | Build 8 | [Analysis 7](analysis-007.md) |
| ANALYSIS-094 | [Analysis 6](analysis-006.md) | 3.2, the rule for later steps says writes return at once and report over the live connection; step 6's writes answer in their request | suggestion | No for this step | verified | User decision | Decided by the user on 2026-12-18: quick writes answer in their request, network commands and long work report over the live connection. The rule in `docs/architecture.md` was amended and step 6 is no longer an exception; the PM read the change |
| ANALYSIS-095 | [Analysis 6](analysis-006.md) | 2.2, the no-newline mark takes gutter clicks and covers long line numbers | suggestion | No, taken: it blocks the click the final-newline refusal asks for | verified | Build 8 | [QA 6](qa-006.md), [Analysis 7](analysis-007.md) |
| ANALYSIS-096 | [Analysis 6](analysis-006.md) | 1.2, the containment rule written twice | suggestion | No, taken: it is the deletion-safety rule | verified | Build 8 | [Analysis 7](analysis-007.md) |
| QA-081 | [QA 5](qa-005.md) | 2.3, Amend ticked within about 0.5 s of a commit fills the previous message | suggestion | No: faster than a person ticks | verified | Build 8 | [Analysis 7](analysis-007.md) |
| ANALYSIS-111 | [Analysis 7](analysis-007.md) | 1.1, the two tests for 091 check one behaviour, and a regression hangs the run | suggestion | No, taken: a hung run is worse than a failed one | verified | Build 9 | [Analysis 8](analysis-008.md) |
| ANALYSIS-112 | [Analysis 7](analysis-007.md) | 2.2, the scroll width ignores the wider number columns; the tooltip is lost in the unchanged view | suggestion | No, taken: cuts off the end of long lines in files of 10,000 lines and more | verified | Build 9 | [QA 7](qa-007.md), [Analysis 8](analysis-008.md) |
| TRIAL-001 | Step 5's user trial, 2026-12-18 | The row's count of uncommitted changes and the file list disagree when git status lists a file whose content is unchanged | warning | Yes: the user saw it | verified | Build 10 | [QA 8](qa-008.md), [Analysis 9](analysis-009.md) |


### Build 10: TRIAL-001

From step 5's trial: on the user's main checkout the row counted 4 uncommitted files while the list said there were none. The PM read the index there without writing: for `graph-view.scss` it records a size of 2,472 bytes (the file with CRLF endings) while the file has 2,331 (LF, the same as `HEAD`), so `git status` lists it and `git diff` finds no difference. The count came from status and the lists from diff. Build 10 adds to the lists every tracked file that status lists on that side and the diff left out, with a new diff kind `statusOnly` and the sentence "Git lists this file as changed, but its content is the same as in the index. This often comes from line endings or file times. Staging it clears the entry." Reading still never writes the index (a test checks its bytes). The developer reproduced it with a CRLF file; the user's case is an LF file with a stale CRLF size, which QA 8 reproduces. Developer checks on Windows: Release build with 0 warnings, format, .NET 444, interface 667, full Edge suite 329 passed and 61 skipped. No interface test covers the sentence. Handed off at `head=9ddfe2e baseline=9ddfe2e files=11 diff=2be1fac4d37c untracked=0/e3b0c44298fc`, confirmed by the PM.
| ANALYSIS-151 | [Analysis 9](analysis-009.md) | TRIAL-001 fix: a submodule with only untracked files inside is listed, but its view says it has no changes, and the new sentence would be wrong for it | suggestion | No, taken: a wrong sentence | verified | Build 11 | [Analysis 10](analysis-010.md) |
| ANALYSIS-152 | [Analysis 9](analysis-009.md) | TRIAL-001 fix: the staged list runs a status that can never add an entry | suggestion | No, taken: it costs every refresh | verified | Build 11 | [Analysis 10](analysis-010.md) |
| ANALYSIS-153 | [Analysis 9](analysis-009.md) | TRIAL-001 fix: `TrackedChanges` reads the HEAD fields instead of the index and worktree fields, and walks the status records a fourth time | suggestion | No, taken: wrong fields | verified | Build 11 | [Analysis 10](analysis-010.md) |


[Analysis 9](analysis-009.md) reproduced the user's case in a disposable repository and verified that Build 10 lists it once, that staging clears it, that reading leaves the index byte-identical, and that count and lists agree for every status kind it probed. It found ANALYSIS-151 to 153; the PM takes all three into Build 11 once QA 8 has reported.


[QA 8](qa-008.md) reproduced the user's exact case and the developer's in Edge on Windows: count and list agree in both themes, the file opens to the explanation, staging clears it, discarding it loses nothing, and reading leaves the index byte-identical. Full Edge suite 329 passed, 61 skipped. TRIAL-001 is verified. The PM looked at `qa-008-user-open-dark`: the title and the first sentence of the body say the same, so Build 11 shortens the body.
| TRIAL-004 | Step 5's user trial, 2026-12-18 | Diff view: after Show more or Show all, the scrollbar has no change marks; only Whole file has them | suggestion | Yes: the user asked for it | verified | Build 12 | [QA 9](qa-009.md), [Analysis 12](analysis-012.md) |
| TRIAL-005 | Step 5's user trial, 2026-12-18 | Diff view: the buttons of the row of hidden lines fit badly | suggestion | Yes: the user asked for it | verified | Build 12 | [QA 9](qa-009.md), [Analysis 12](analysis-012.md) |


### Build 11

Build 11 read status with all untracked files and gave a submodule that status lists with no diff its own title and sentence (ANALYSIS-151; a real-git test with a submodule), ran the status merge only for the unstaged list (152), built `TrackedChanges` on the existing parsing with the index and working-tree fields (153), and shortened the status-only body to the cause and the way out. Developer checks on Windows: Release build with 0 warnings, format, .NET 445, interface 667, full Edge suite 329 passed and 61 skipped. Handed off at `head=9ddfe2e baseline=9ddfe2e files=11 diff=145be961e2b5 untracked=0/e3b0c44298fc`, confirmed by the PM.

[Analysis 10](analysis-010.md) verified ANALYSIS-151 to 153 and the shorter text with probes of four submodule states, the user's case again and a path with pathspec characters; the index stayed byte-identical. ANALYSIS-171 goes into Build 12. Builds 10 and 11 are committed.

### TRIAL-004 and TRIAL-005

From step 5's trial on 2026-12-18. Both date from step 3 (`e41324b`), and step 6 rewrote the same rows (the hunk buttons and the gutter), so they are fixed on this branch rather than on step 5's. The PM looked at `qa-005-line-choice-light`: the row of hidden lines is a thin bar with three small text links far from its count, unlike the bordered hunk buttons above it, and the run after the last change offers Show more above, which has no meaning there. Added a `code-diff-view` delta: marks in every mode among the rows shown; the row offers only the directions that exist, with buttons in the shared small style beside its text. Task 3.4, Build 12 after Build 11.
| ANALYSIS-171 | [Analysis 10](analysis-010.md) | Build 11 leftovers: a repeated condition in `ChangeReader` and an architecture sentence that still names the staged list | suggestion | No, taken | verified | Build 12 | [Analysis 12](analysis-012.md) |


### Build 12

Build 12 drew the change marks beside the scrollbar from the rows shown in every mode, whenever the view scrolls (TRIAL-004), made the row of hidden lines show its count with bordered small buttons beside it and only the directions that exist (TRIAL-005; a file with no change offers only Show all), and cleared ANALYSIS-171. The row stays 20 px high because the virtual list uses a fixed row size; the 18 px buttons fit in it. Developer checks on Windows: Release build with 0 warnings, format, .NET 445, interface 671, full Edge suite 330 passed, 61 skipped, 1 failed (an older test that picked the wrong fold button; fixed in the test, `code-diff-view` then 20 passed, 1 skipped), WebKit for Windows on `code-diff-view` and the four step specs 76 passed, 7 skipped. The PM looked at `dev-012-run-at-end` (Show more above and Show all before the change, Show more below and Show all after it, buttons beside the count) and `dev-012-context-marks-side-by-side-dark` (marks beside the scrollbar near the top and the bottom of the rows shown). Handed off at `head=549d9d6 baseline=549d9d6 files=8 diff=4b8b7faac251 untracked=0/e3b0c44298fc`, confirmed by the PM.
| ANALYSIS-191 | [Analysis 12](analysis-012.md) | 3.4, the condition for the strip has a dead clause and a second rule for Whole file | suggestion | No, taken | verified | Build 13 | [Analysis 13](analysis-013.md) |
| ANALYSIS-192 | [Analysis 12](analysis-012.md) | 3.4, the row of hidden lines copies the hunk row's rules | suggestion | No, taken | verified | Build 13 | [Analysis 13](analysis-013.md) |
| ANALYSIS-193 | [Analysis 12](analysis-012.md) | 3.4, the new browser tests repeat checks made elsewhere | suggestion | No, taken | verified | Build 13 | [Analysis 13](analysis-013.md) |


[Analysis 12](analysis-012.md) verified ANALYSIS-171 and the code of TRIAL-004 and 005 (positions among the rows shown, an exact rule for the strip, 9 to 26 ms for the marks of a 200,000-line diff, the directions of every kind of run). ANALYSIS-191 to 193 go to Build 13 with whatever QA 9 finds.
| QA-161 | [QA 9](qa-009.md) | 3.4, the focus ring of the row's buttons is clipped at the top and bottom, as in the hunk row | suggestion | No, taken: keyboard users lose the ring | verified | Build 13 | [QA 10](qa-010.md) |
| QA-162 | [QA 9](qa-009.md) | 3.4, after Show all the focus falls to the page body | suggestion | No, taken | verified | Build 14 | [QA 11](qa-011.md) |
| QA-163 | [QA 9](qa-009.md) | `stage-and-commit-commit.spec.ts:75` failed once in the full suite, outside this build; passed 8 of 8 and alone | suggestion | No | deferred | Watch | Recorded; a second failure makes it a finding |


[QA 9](qa-009.md) verified TRIAL-004 and 005 in Edge in 16 combinations of layout, theme, zoom and diff kind: marks exactly on the changed rows, the strip only once the view scrolls, the thumb and dragging untouched, the directions right, the buttons equal to the hunk buttons, nothing clipped at 125 %. Full Edge suite 330 passed, 61 skipped, 1 failed (QA-163, unexplained, passed on repeat). QA-161 and 162 go to Build 13 with ANALYSIS-191 to 193.


### Build 13

Build 13 gave the strip one rule in every mode (ANALYSIS-191), one shared rule for the two rows and their buttons (192), removed the repeated test checks (193), drew the focus ring inside the buttons (QA-161), and moves the focus to the diff body when the clicked button disappears (QA-162; lines cannot take focus). Developer checks on Windows: Release build with 0 warnings, format, interface 670, full Edge suite 331 passed, 61 skipped, 0 failed (`stage-and-commit-commit.spec.ts:75` passed, QA-163). WebKit for Windows on `code-diff-view`: 19 passed, 1 skipped, 1 failed: the CJK horizontal range test at line 617, unchanged by this build, fails about half the time with or without its changes. Handed off at `head=549d9d6 baseline=549d9d6 files=8 diff=556f044a1718 untracked=0/e3b0c44298fc`, confirmed by the PM.
| ANALYSIS-211 | [Analysis 13](analysis-013.md) | 3.4, the browser check for the strip in Whole file opens the file in context mode, so the one behavior ANALYSIS-191 changed has no test | suggestion | No, taken | verified | Build 14 | [Analysis 14](analysis-014.md) |


[Analysis 13](analysis-013.md) verified ANALYSIS-191 to 193 and read the code of QA-161 and 162 as correct; QA 10 checks them in the browser. ANALYSIS-211 goes to a small Build 14 with whatever QA 10 finds. The analyzer ran one `git status` without `GIT_OPTIONAL_LOCKS=0`, which may have refreshed stat data in this worktree's index; no content changed.
| QA-181 | [QA 10](qa-010.md) | 3.4, after Show all on a later run, Tab goes to the first rendered fold row and scrolls about 700 px up | warning | No, taken: a keyboard user loses their place | verified | Build 15 | [QA 12](qa-012.md) (Tab); arrow keys in QA-202 |
| QA-182 | [QA 10](qa-010.md) (recorded by the PM) | `code-diff-view.spec.ts:617`, the CJK horizontal range, fails in WebKit for Windows 6 of 10 at `549d9d6` and 1 of 10 with Builds 12 and 13 | warning | No: older than this work; taken because macOS runs WebKit | verified | Build 14 | [QA 11](qa-011.md) |


[QA 10](qa-010.md) verified the focus ring in both themes, layouts and zooms and the strip rule in every mode, and found that the focus lands in the diff after Show all but Tab then jumps to the first rendered fold row (QA-181). The WebKit test at line 617 was already flaky before this work (QA-182). Edge `code-diff-view` three times: 60 passed, 3 skipped. Build 14 takes ANALYSIS-211, QA-181 and QA-182.


### Build 14

Build 14 moves the focus, when the clicked fold button disappears, to the first button after the run in page order, or to the first row after the run while that button is not drawn yet, and to the diff body only when nothing follows (QA-181). The Whole file check now turns Whole file on (ANALYSIS-211). The WebKit test failed because it set the scroll to the end once, before the view measured its new width; it now goes to the end on every poll, and passed 20 of 20 twice (QA-182; the product was right). Developer checks on Windows: Release build with 0 warnings, format, interface 670, full Edge suite 332 passed, 61 skipped, 0 failed, WebKit for Windows `code-diff-view` 21 passed, 1 skipped. Handed off at `head=549d9d6 baseline=549d9d6 files=8 diff=175bd4aaa348 untracked=0/e3b0c44298fc`, confirmed by the PM.
| ANALYSIS-221 | [Analysis 14](analysis-014.md) | 3.4, after Show all on the last run, or with no drawn control after the run, the focus still goes to the diff body and Tab jumps up; the row fallback usually lands on a reused row inside the opened run, and `docs/architecture.md:49` describes it wrongly | warning | No, taken | verified | Build 15 | [Analysis 15](analysis-015.md), [QA 12](qa-012.md) |
| ANALYSIS-222 | [Analysis 14](analysis-014.md) | 3.4, `expect.poll(goToEnd).toBe(true)` at `code-diff-view.spec.ts:646` can never fail | suggestion | No, taken | verified | Build 15 | [Analysis 15](analysis-015.md) |


[Analysis 14](analysis-014.md) verified ANALYSIS-211 and the test fix of QA-182 (a product that measured too early or never would still fail), and found the focus fix of QA-181 complete only when a drawn button follows the run (ANALYSIS-221). Build 15 waits for QA 11.
| QA-191 | [QA 11](qa-011.md) | 3.4, after Show all on the last run of a file, the first Tab jumps about 660 px up | warning | No | duplicate | ANALYSIS-221 | Same case, seen in the browser |
| QA-192 | [QA 11](qa-011.md) | The new focus test at `code-diff-view.spec.ts:878` failed once in WebKit for Windows, message lost; 13 of 13 alone | suggestion | No, taken: the merge needs a green suite | verified | Build 16 (second round) | [QA 13](qa-013.md): 64 of 64 in WebKit for Windows |
| QA-193 | [QA 11](qa-011.md) | `overlays.spec.ts:78` failed once in the full Edge suite and 1 of 5 alone; `code-diff-view.spec.ts:1013` (5 MB diff) failed once in WebKit for Windows under load | suggestion | No, taken: find whether they are older than this work and fix the cause | verified | Build 15 | [QA 12](qa-012.md), [Analysis 15](analysis-015.md); the command panel race goes to the user |
| QA-201 | [QA 12](qa-012.md) | `code-diff-view.spec.ts:877` timed out at `all.focus()` 2 of 75 times in WebKit for Windows, no trace | suggestion | No | duplicate | QA-192 | Same test, second failure kind |
| QA-202 | [QA 12](qa-012.md) | 3.4, after a Show all that lands on a row, the first arrow or page key scrolls and releases the row, the focus falls to the page body, and later keys do nothing | warning | Yes: a keyboard user can no longer scroll the diff | verified | Build 16 | [QA 13](qa-013.md) |


[QA 11](qa-011.md) verified QA-162 and QA-182 (the WebKit test passes 20 of 20, tolerates a product that measures late and fails one that never measures), and saw ANALYSIS-221's case in the browser (QA-191). Full Edge suite 331 passed, 61 skipped, 1 failed (QA-193). Build 15 takes ANALYSIS-221, 222, QA-192 and 193.


### Build 15

Build 15 takes the analyzer's simpler design for the focus after a fold button disappears: the next drawn button after the run, else a row at the run's place with a temporary `tabindex=-1` and no scroll, the diff body only when no row is drawn (ANALYSIS-221, QA-181, QA-191). Its first version left the focus on a row that the virtual list later recycled, which reset the scroll in `overlays.spec.ts:130` and `:230` (8 of 10 runs; `549d9d6` passed 10 of 10); the row now lets go of the focus on the first scroll and loses its `tabindex` on blur. The dead poll is gone (ANALYSIS-222). The focus test reads its landing only after two reads agree and passed 20 of 20 in WebKit for Windows; the earlier failure never reproduced (QA-192). Neither QA-193 failure reproduced in 40 runs on `549d9d6` and the target; for `overlays.spec.ts:78` the developer suspects the command panel keeps the mark on the search prompt when the branch commands arrive after typing, and the test now waits for them; unproven. `all-files.spec.ts:328` (20,000 files) failed once under load and passed after. Developer checks on Windows: Release build with 0 warnings, format, interface 670, full Edge suite 333 passed, 61 skipped, 0 failed, WebKit for Windows `code-diff-view` and `overlays` 35 passed, 2 skipped. Handed off at `head=549d9d6 baseline=549d9d6 files=9 diff=d4da2b934746 untracked=0/e3b0c44298fc`, confirmed by the PM. The recheck waits for the user's break to end.

### QA 12 and triage

[QA 12](qa-012.md) matched the target before and after. On Windows: Release build with 0 warnings, format, interface 670, one full Edge suite 333 passed, 61 skipped, 0 failed, WebKit for Windows `code-diff-view` and `overlays` 35 passed, 2 skipped. Scripted probes in Edge verified the Tab behavior of QA-181 and QA-191 in both layouts and themes, for middle, last and virtualized runs. `overlays.spec.ts:133` and `:233` passed 20 of 20 each, so there is no regression. `overlays.spec.ts:78` passed 40 of 40, and the 5 MB test 20 of 20. The PM looked at `qa-012-last-unified-dark`: the opened lines are in place with no jump. Found: QA-202, from the analyzer's H2 check, and QA-201, a second kind of failure of QA-192's test. H1 showed a short-lived focus on a reused row after an outside edit, with no scroll change; the PM records it as a limitation. H3 was not confirmed. The command panel race was not reproduced by test or hand.

Triage by the PM on 2026-12-18: QA-181, 191, 193 and ANALYSIS-221, 222 are verified. QA-202 is gated, because it breaks keyboard scrolling, and goes to Build 16 with the fix QA proposed. QA-192 failed its recheck and goes to Build 16 as its second and last round, with QA-201 as its duplicate: trace until it fails, then make the wait explicit. The command panel race, which is older than step 6, goes to the user at the trial with the recommendation of a small separate fix.

### Build 16

Build 16 moves the focus to the diff body, without a scroll, when a landed row lets go of it on the first scroll, and only while the row still holds the focus (QA-202). A new browser test covers a long middle run and the last run in both layouts: it failed all 4 variants without the fix (`scrollTop` stuck at 40) and passed 20 of 20 in Edge and 32 of 32 in WebKit for Windows with it. QA-192: the original test passed 100 of 100 in WebKit for Windows with traces on, so no failure was traced. The likely cause, unconfirmed, is that the button leaves the drawn range after the layout switch; the test now waits for the button to be visible and for the scroll before it focuses. `docs/architecture.md` gained one sentence. Developer checks on Windows: Release build with 0 warnings, format, interface 670, full Edge suite 337 passed, 61 skipped, 0 failed, WebKit for Windows `code-diff-view` and `overlays` 39 passed, 2 skipped. Handed off at `head=07ec068 baseline=549d9d6 files=9 diff=2aba389608f9 untracked=0/e3b0c44298fc`, confirmed by the PM. The harness still showed background work after the handoff, so the PM stopped the agent; the identity did not change.

### QA 13

[QA 13](qa-013.md) matched the target before and after (`diff=2aba389608f9`). On Windows: Release build with 0 warnings, format, interface 670, full Edge suite 337 passed, 61 skipped, 0 failed, WebKit for Windows `code-diff-view` and `overlays` 39 passed, 2 skipped. QA-202 verified: the arrow and page keys kept scrolling after a row landing in 12 of 12 probes (first, middle and last run, both layouts, both themes). The focus is not pulled back after a Tab or a click elsewhere (4 of 4). The 4 new tests fail without the fix (QA's own mutation). QA-192 verified: the focus test passed 64 of 64 in WebKit for Windows, alternating with its neighbour. One runner stall in a first batch, with no test timeout and no app process, is unexplained and is recorded here as a watch item. `overlays.spec.ts:133` and `:233` passed 10 of 10 each. Hygiene passed. The PM looked at `qa-013-keys-last-sideBySide-Light`: the diff is scrolled near the end of the file with the focus ring on the diff body. The harness still showed background work after the handoff, so the PM stopped the agent. An empty temporary folder is left in the system temp folder. Task 3.4 is complete on 2026-12-19.

### Onto `main`

On 2026-12-19 the PM rebased the step's own eight commits onto the local `main` (`86e57e7`, steps 5 and 5a closed) with `git rebase --onto main 11cc17d`, because step 5a's commits on `main` were rewritten after this branch started. The rebase had no conflicts. A preview with `git merge-tree` had shown none. The old branch is kept as `backup/stage-and-commit-pre-rebase` (`b0e7313`). The rebased HEAD is `03eb890`. The completion checks and reviews run again on this target.

### Analysis 15

[Analysis 15](analysis-015.md) matched the target before and after (`head=07ec068 baseline=549d9d6 files=9 diff=d4da2b934746`). From the code it verified ANALYSIS-221: the focus goes to the next drawn button, else to the row at the run's place, else to the body. The virtual list detaches a recycled row, so the focus cannot stay on it, and the row gives up the focus in the scroll event, one frame before rows are recycled. `docs/architecture.md:49` is now correct. ANALYSIS-222 verified. Its view of the test changes: QA-192's two-read wait is sound. QA-193's wait at `overlays.spec.ts:87` avoids a real command panel race that is older than step 6: when the branch commands arrive after typing, the mark stays on the search entry, so Enter searches commits instead of jumping to the branch. No new findings. It ran no browser suite, by assignment; the PM passed its three browser hypotheses (rows changed without a scroll, arrow keys after a row landing, a late scroll in the side-by-side focus test) to QA 12 on 2026-12-18. Pending PM triage after QA 12: the command panel race, either as a known limitation or as a later change.


## Finding details and history

### Build 1

Build 1 built tasks 1.1 to 1.4 (write queue, stage, unstage, discard, hunks and lines, commit, amend) with 86 new .NET tests in temporary repositories and an isolated git configuration. Developer checks on Windows: Release build with 0 warnings, format, .NET 426, interface 622, full Edge suite 273 passed and 55 skipped. Handed off at `head=11cc17d baseline=11cc17d files=16 diff=62da08a7a626 untracked=9/b1da19fbbe18`, confirmed by the PM. The PM folded its choices into the plan on 2026-12-18: the hash comes with the diff; mirrored rules and paired lines for unstage and discard; line choice refused for renamed, copied and type-changed entries and part of an added or deleted file; `#` lines kept in a typed message. Carried to group 2: the interface must skip the outside-change notice when `summary.ownWrite` is set. Open questions for milestone 1: whether the two link discard tests ran on this account; why a form content type gives 404; a rare no-final-newline layout that git refuses; separate queues for two worktrees of one repository.

### QA 1

[QA 1](qa-001.md) matched the target before and after. Release build with 0 warnings, format, .NET 426 and interface 622 passed; 120 of 123 scripted HTTP checks against the real server passed and the other 3 are explained. Both link discard tests ran on this account; discarding a link removed only the link, and a junction or a path below a link is refused. No folder or ignored file was touched. A form or plain-text body gives 404 and writes nothing. An outside change made during a write is folded into the own-write notice, which design decision 1 accepts. Not run: the full Edge suite, macOS, two worktrees of one repository, and discard of a tracked link.

### Analysis 1 and triage

[Analysis 1](analysis-001.md) matched the target before and after. Its property probe of the patch rules (about 4,500 choices against real `git apply`) found every wrong result in one case: a line without a final newline joined to the next (ANALYSIS-001, which QA-001 also found). With final newlines it found no wrong result; recounts, pairing, CRLF, mixed endings and `autocrlf` were right. The queue has no deadlock and no write escapes it; separate queues for two worktrees are correct; the 404 for a form body comes from the catch-all route and writes nothing. The PM decided on 2026-12-18: fix 001 to 006 and 008 in Build 2 before group 2; refuse the joining choice with a reason (the spec now says so); unstage with `git reset -q --`; corrected design decisions 1 to 5 for ANALYSIS-004, 007 and the fixes; QA-002 becomes a known limitation.

### Build 2

Build 2 fixed ANALYSIS-001 to 008: the joining choice is refused with "The file has no newline at its end, so the change at the end of the file has to be chosen too."; partial patches drop mode lines; fixed `a/` and `b/` prefixes; unstage is `git reset -q --`; the last message is read through `GitCommands.LastMessage`; the nested repository is refused before any change; a line-count check between the two parsers. 12 new tests in `StagingEdgeCaseTests.cs`, among them a seeded property test that compares lines as a multiset (not order) and a signed-commit test with a throwaway SSH key. Developer checks on Windows: Release build with 0 warnings, format, .NET 438, interface 622. Handed off at `head=11cc17d baseline=11cc17d files=17 diff=8d2df917f98a untracked=10/88b8303c5848`.

### Analysis 2

[Analysis 2](analysis-002.md), saved by the PM from the analyzer's inline text, matched the target before and after and verified ANALYSIS-001 to 008. Its probe tried 28,204 line choices in both directions with real `git apply` and exact bytes: no wrong result, no git failure, and no choice refused that could have been written; whole hunks are never refused. ANALYSIS-021 to 023 go with Build 3. Milestone 1 is complete and committed with tasks 1.1 to 1.4 checked.

### Build 3

Build 3 built tasks 2.1 to 2.4 and addressed ANALYSIS-021 to 023. The write methods live in the changes feature (no sixteenth store feature); the commit orchestration that needs the graph is in the composed methods of `app.store.ts`. The browser tests' backend now gets an isolated git configuration. Hunk header rows shift row positions by one per hunk; one existing test's scroll arithmetic was changed for that. Developer checks on Windows: Release build with 0 warnings, format, .NET 439, interface 657, full Edge suite 312 passed and 57 skipped, the 39 new browser tests in WebKit for Windows (one flaky test fixed and passed 4 of 4 repeats). The developer left background work running at handoff; the PM stopped that agent, and the identity did not change: `head=59a2084 baseline=59a2084 files=39 diff=cc3f98580f61 untracked=12/e8fdb579ac0d`. The PM looked at `dev-003-working-tree-buttons-light`, `dev-003-line-choice-dark` and `dev-003-commit-box-light`: right, except that on the hovered untracked row the Stage button covers the "untracked" label and leaves a sliver of its outline (passed to QA 2).

### Analysis 3

[Analysis 3](analysis-003.md), saved by the PM from the analyzer's inline text, matched the target before and after, verified ANALYSIS-021 to 023 with deliberate defects that the tests caught, and found ANALYSIS-031 (critical) to 037. The line numbers sent always equal the lines drawn as chosen, in both layouts and with folds; interface hunks group as git's do. Triage waits for QA 2.

### QA 2 and triage

[QA 2](qa-002.md) matched the target before and after. Release build with 0 warnings, format, .NET 439, interface 657, full Edge suite 312 passed and 57 skipped, and WebKit for Windows on eight spec files 107 passed and 4 skipped; the quick-clicks test passed 16 of 16 repeats. Every scenario of the three deltas has a passing browser test; five only touch their scenario and QA probed them by hand; the missing identity and the draft per tab were probed by hand. Used by hand in Edge against a disposable repository: staging by every route, discard with its confirmation, lines and hunks in both layouts with CRLF and the final-newline refusal, commit, amend, the pushed question, hooks, merge and cherry-pick, the outside-change notice. The PM decided on 2026-12-18: Build 4 fixes ANALYSIS-031 to 036 (036 items 1 and 2) and QA-021 to 025 and 027; QA-026 is dismissed as Build 3's choice 14; ANALYSIS-036 item 3 is deferred as a choice for the user. QA left `D:/qa-tmp-6x` (caches only, about 2 MB); its removal and the PM's were blocked by a safety check, so the user deletes it.

### Build 4

Build 4 addressed ANALYSIS-031 to 036 (036 items 1 and 2) and QA-021 to 025 and 027. The discard confirmation now sends the hash of the diff the choice belongs to; its browser test failed with the old code. Paths go to git on standard input; `ls-files` runs in batches. The file list resets only when the list really changes. Focus returns to the summary after a commit and to the diff after a line action. On a hovered row the tag and counts hide and the buttons take their place. The writes and commit state moved to `with-writes.ts`, joined with the changes feature; line choice is a `LineChoiceState` class with unit tests. Beyond the assignment, the PM accepts: an own-write check always publishes the status part, so a second hunk of a file that stays "MM" still refreshes the diff. Developer checks on Windows: Release build with 0 warnings, format, .NET 440, interface 668, full Edge suite 321 passed and 59 skipped (before the last style change), WebKit for Windows 116 passed, 12 skipped, 1 failed (a Ctrl+Enter test pressed too early; fixed, then 26 of 26). Not run after the last style change: the full Edge suite and the label test in WebKit. The developer wrote two scratch files to an existing `D:/tmp` by mistake and removed them. Handed off at `head=59a2084 baseline=59a2084 files=44 diff=0e70753a256b untracked=13/c9a34c03749a`, confirmed by the PM, with no process left. The PM looked at `dev-004-hover-untracked-list-dark` and `dev-004-no-newline-light`: clean.

### Analysis 4 and an unplanned commit

[Analysis 4](analysis-004.md), saved by the PM from the analyzer's inline text, verified ANALYSIS-031 to 035 and 036 items 1 and 2 (032 measured: 2.84 ms against 247 ms) and found ANALYSIS-051 to 056. Build 5 takes 051 to 055, the tab id read in `act()`, and the `UnauthorizedAccessException` mapping from the analyzer's notes; the PM corrected the design for 056.

During the analysis a commit `d344f30` "base" with the author name "qa" appeared on `change/stage-and-commit` at 07:29:32. The PM's reading: QA 3 made its disposable copy by copying the worktree folder, whose `.git` is a file that points at the real repository's worktree records, so a commit in the copy moved the real branch and wrote the shared index. The reviewed content is byte-identical (the analyzer checked the diff and all 13 new files). The PM told QA 3 at once to stop git write commands and to list every git command it ran. QA 3 confirmed it and stopped with a partial result and no report. Its copy (made with `robocopy /XD .git`, which skips only folders) kept the worktree's `.git` file, and five commands in the copy reached the real repository: `git init`, `git config user.email`, `git config user.name qa`, `git add -A` and `git commit -m base`. The `git config` calls wrote a new `[user]` section into the shared `D:/Code/ZeusApps.Git/.git/config`, which every checkout of the repository reads, so the user's next commit would have carried the author "qa". The PM repaired it on 2026-12-18: removed that section (it was the only local `[user]` section, appended at the end; the user's identity comes from the global configuration, which was not touched; `git var GIT_AUTHOR_IDENT` shows the user again), and reset `change/stage-and-commit` to `59a2084` with a mixed reset, which kept every file. The identity is again `head=59a2084 baseline=59a2084 files=44 diff=0e70753a256b untracked=13/c9a34c03749a`; no stash; the main checkout and the 5a worktree are unchanged. The reflog keeps `d344f30`.

QA 3's results before it stopped, on Windows: Release build with 0 warnings, format, .NET 440, interface 668; QA-021 verified in the browser (1,500 files staged, unstaged and discarded; three other git failures shown as messages, not 500); QA-025 verified; QA-022 measured in 8 combinations with one picture viewed. Not done: the full Edge suite (stopped at about 133 of 380 with no failure), WebKit, the mutation checks, QA-023, 024 and 027, the neighbours, hygiene. QA 3 also noticed that in List mode a very long folder part pushes the file name out of view; QA 4 compares it with `59a2084`. Two temporary folders of the stopped run may remain in the system temp folder.

From now on every review assignment says: a disposable copy of a worktree never keeps its `.git` file (make it with `git archive` or exclude the file), and no git write command runs in a copy that has not had `git init` in a folder with no `.git` file. The same rule belongs in the project facts; that change waits for the user.

### Build 5

Build 5 fixed ANALYSIS-051 (the line write sends the hash of the read the choice belongs to; a unit test failed with the old code), 052 (the focus return is consumed on the first re-read and moves the focus only from the page body or the diff), 053 (the tab is part of the list key), 054 (no re-reads after a refusal; `withWrites` no longer depends on `withChanges`), 055, and the analyzer's notes (`UnauthorizedAccessException` gives a 409; a test name). Developer checks on Windows: Release build with 0 warnings, format, .NET 440, interface 668, full Edge suite after the last edit 323 passed and 59 skipped. It ran no git write command. Handed off at `head=59a2084 baseline=59a2084 files=45 diff=fd74b54e10c2 untracked=14/a6671f02281e`, confirmed by the PM, with no local identity in the repository settings and no stash.

### Analysis 5

[Analysis 5](analysis-005.md), saved by the PM from the analyzer's inline text, matched the target before and after, found no local identity in the repository settings, and verified ANALYSIS-051 to 055 and the two notes Build 5 took. Angular runs a view's effects in the same pass as its template, so the hash of the read on screen, the cleared choice and the drawn hunks change together. Design decisions 1, 4 and 6 match the code. ANALYSIS-071 and 072 are suggestions; they go with task 3.2 in Build 6, together with keeping the path next to the hash of the read on screen.

### QA 4 and milestone 2

[QA 4](qa-004.md) matched the target before and after, with the git state unchanged before and after (no local identity, no stash, HEAD `59a2084`); its copies had no `.git` and it ran no git write command. Release build with 0 warnings, format, .NET 440, interface 668, full Edge suite 323 passed and 59 skipped, WebKit for Windows on eight spec files 119 passed and 12 skipped. Mutation checks: QA-021's test and QA-024's diff half catch their defects; the commit-box half of QA-024 has no guarding test (QA 4 proved the fix by hand). By hand: QA-021, 022, 024 and 027 verified; neighbours passed (the discard refusal after an outside edit, the multi-file choice across a refresh and a tab switch, Space on a hunk button, the summary keeping the focus). QA-023 is partly fixed: QA-061 and 062. The PM looked at `qa-004-nonewline-unified-light-0`: the label prints over the code.

Milestone 2 is committed on 2026-12-18 as a working commit with tasks 2.1, 2.3 and 2.4 checked; task 2.2 stays open for QA-061 and 062. Build 6 then does task 3.2 with ANALYSIS-071, 072, QA-061, 062 and the commit-box focus test.

### Build 6 and the shared queue

Build 6 replaced the no-newline label with a mark in the gutter in both layouts (QA-061, 062, and so QA-023), used one focus guard for all three focus returns (ANALYSIS-071), added a browser test that fails without the commit-box focus return (QA-024's gap; shown by a mutation), cleared the leftovers of ANALYSIS-072 and kept the path next to the hash of the read on screen, and wrote the section "Staging and committing (step 6)" in `docs/architecture.md` with one line in `docs/development.md` (task 3.2). Developer checks on Windows: Release build with 0 warnings, format, .NET 440, interface 667, full Edge suite after the last code edit 325 passed and 61 skipped, WebKit for Windows on the step's specs and `code-diff-view` 69 passed and 7 skipped. A PowerShell edit truncated `diff-view.html` once; the developer rebuilt it from `git show HEAD` and redid the edit. Handed off at `head=9cf8f75 baseline=a57cb19 files=12 diff=d6a1ff9e23d5 untracked=1/fd0f001ff385`, confirmed by the PM. The PM looked at `dev-006-no-newline-side-by-side-dark`: the mark sits in the gutter on both sides and the code is untouched.

The developer pointed out that `docs/architecture.md` (Rules for later steps) keys the write queue by git's common folder, so that all worktrees of a repository share it, while step 6 built one queue per open repository. The PM decided on 2026-12-18 to meet the rule in Build 7 instead of changing it, because it is a standing decision of the user's and later steps (network commands) rely on it.

Build 7 added `WriteQueue`: a registry keyed by the normalised common folder (compared as the app compares paths), holding each queue weakly while every open tab holds its own strongly. The writing tab still refreshes under the queue; other tabs learn through their watchers, and their checks wait for a running write. Three new tests with real git: two worktrees as two tabs (a held commit makes the other tab's stage wait, an unrelated repository does not), closing a tab while the other writes, and unused queues dropped. The architecture notes now describe the shared queue; the PM updated design decision 1, the goals and one risk to match. Developer checks on Windows: Release build with 0 warnings, format, .NET 443, interface 667, the step's four browser specs in Edge 52 passed and 6 skipped. Handed off at `head=9cf8f75 baseline=a57cb19 files=15 diff=ca69d2bafc42 untracked=2/e41bd090a820`, confirmed by the PM.

### Analysis 6

[Analysis 6](analysis-006.md), saved by the PM from the analyzer's inline text, matched the target before and after (no local identity, no stash). It verified ANALYSIS-071 and 072, the path kept with the hash, and QA-061 and 062 in the source. The shared queue is thread-safe and cannot drop a queue in use; git's common-folder path is canonical by probe; every write goes through the queue and line writes through the hash guard; design and spec deltas match the code. Triage by the PM on 2026-12-18: ANALYSIS-091, 092, 093, 095 and 096 go to Build 8, with the hash computed only for working tree diffs (a note); ANALYSIS-094 is deferred to the user, with step 6 recorded as a named exception in the notes.

### QA 5

[QA 5](qa-005.md), the completion run of task 3.1, matched the target before and after with the git state unchanged; its copies had no `.git`. Release build with 0 warnings, format, .NET 443, interface 667, full Edge suite 325 passed and 61 skipped. WebKit for Windows on nine spec files: 146 passed, 14 skipped, 1 failed (a 60 s timeout in `all-files.spec.ts:201` while the Edge suite ran at the same time; it passed 4 of 4 alone and the whole spec then passed, 26). All 30 scenarios of the three deltas are mapped to a test or a probe. QA-023, 061 and 062 verified (64 measurements); the commit-box focus test fails with the focus return removed; the shared queue verified in the browser with two worktrees and an unrelated repository. 20 pictures `qa-005-*`; the PM looked at `qa-005-discard-lines-light`. Task 2.2 and task 3.1 are complete.

### Build 8

Build 8 made watcher checks take only their own tab's lock (ANALYSIS-091; a new test shows another worktree's tab refreshing while a hook holds the first tab's commit), replaced the weak registry with a strong one (092), corrected the notes and added the missing limitations (093), recorded step 6's writes as a named exception to the rule for later steps until the user decides (094), let gutter clicks pass through the no-newline mark and widened the number columns with the largest line number (095; a browser test on a 10,000-line file), joined the two containment checks into one helper (096), computed the patch hash only for working tree and index diffs (the Analysis 6 note), and added the known limitation of QA-081. The PM updated design decisions 1 and 4 and one risk to match. Developer checks on Windows: Release build with 0 warnings, format, .NET 443 (write-queue tests 5 times, all passed), interface 667, full Edge suite after the last code edit 327 passed and 61 skipped, WebKit for Windows on the four step specs and `code-diff-view` 72 passed and 7 skipped. Handed off at `head=9cf8f75 baseline=a57cb19 files=19 diff=a7b508ad6334 untracked=2/7026a76a4b39`, confirmed by the PM with no local identity and no stash.

### Analysis 7

[Analysis 7](analysis-007.md), saved by the PM from the analyzer's inline text, matched the target before and after. It verified ANALYSIS-091 (lock order acyclic; mutations show a tab never sees its own write half done), 092, 093, 096, the hash note, the exception note of 094 and the QA-081 line, and found the stated defects of 095 fixed in the code. New: ANALYSIS-111 and 112, both taken into Build 9 with the stale type comment it noted; QA 6's browser recheck of 095 runs at the same time.

### QA 6

[QA 6](qa-006.md) matched the target before and after with the git state unchanged. In Edge on Windows, on files of 2 to 100,000 lines without a final newline, in both layouts and themes with the code scrolled to start and end: 160 of 160 clicks on or beside the mark chose the line, the mark kept 5 px or more from the digits and never met the code (QA-061 holds), and number columns stay 48 px up to 3 digits (54, 61 and 68 px at 4 to 6). Both new browser tests fail on the old CSS, and each half of the fix alone fails them. `stage-and-commit-lines` and `code-diff-view`: 40 passed, 1 skipped. 20 pictures `qa-006-gutter-*`. It noted that in the unified layout an added line's tooltip shows only over the mark; Build 9 puts it on the visible number with ANALYSIS-112. The PM found no headless browser left running after its two stopped runs.

### Build 9

Build 9 kept one tab-level test for other tabs' checks during a held hook, bounded its wait and released the hook in a `finally` (ANALYSIS-111; by mutation in a copy without `.git`, a check waiting for the queue fails the test within the bound with no process left, and a write skipping its tab lock fails the single-tab test), derived the gutter in the horizontal extent from the digit count as the CSS does and put the no-newline tooltip on the visible number (112; a browser test scrolls a 10,000-line file to the end of its long last line in both layouts), and fixed the stale hash comment. Developer checks on Windows: Release build with 0 warnings, format, .NET 443, interface 667; full Edge suite 328 passed, 61 skipped, 1 failed (`overlays.spec.ts:78`, outside this round's files, passed alone; to be settled by QA 7); after the final rebuild `stage-and-commit-lines` and `code-diff-view` 42 passed, 1 skipped; WebKit for Windows 73 passed, 7 skipped, 1 failed (`code-diff-view.spec.ts:617`, the CJK test of QA-042 in step 5a, which also failed 3 of 4 with this round's change reverted). Handed off at `head=9cf8f75 baseline=a57cb19 files=20 diff=d65261e156d3 untracked=2/7026a76a4b39`, confirmed by the PM with no local identity and no stash.

### Analysis 8

[Analysis 8](analysis-008.md), saved by the PM from the analyzer's inline text, matched the target before and after. ANALYSIS-111 verified, with both mutations repeated in a copy without `.git` (the kept test fails in 32 s with no process left; the single-tab test fails when a write skips its tab lock). ANALYSIS-112 verified in the code (the extent equals the CSS gutter in all three views and the old values up to 3 digits; the tooltip is on the visible number); its browser check is QA 7's. The stale comment is fixed. No new findings. Its notes are not taken in this step: an older test of a second worktree's waiting write overlaps the shared-queue test (about 28 lines, harmless), the side-by-side browser case needs 6 digits to catch a return of 112, and the kept test's name says a little more than it asserts.

### QA 7

[QA 7](qa-007.md) matched the target before and after with the git state unchanged. In Edge on Windows, files of 999, 10,000 and 100,000 lines with a long last line, in unified, side by side and the unchanged view, both themes: 18 of 18 with the end of the line inside the code clip (17.7 px or more to spare), and the no-newline `title` on the visible number in every case (ANALYSIS-112 verified). Full Edge suite on the final target: 329 passed, 61 skipped, 0 failed. `overlays.spec.ts:78` passed 13 of 13 on this target and 13 of 13 on `11cc17d`, so step 6 does not make it fail more often; its one failure in Build 9's run stays unexplained and is not recorded as a finding. WebKit for Windows on the four step specs and `code-diff-view.spec.ts:617`: 57 passed, 6 skipped, 0 failed (QA-042 of step 5a passed this time and stays deferred there). 12 pictures `qa-007-*`; the PM looked at `qa-007-100000-unified-light`: six-digit numbers clear of the mark and the end of the line in view. The comparison "as before" at 999 lines was made for the unchanged view only; the two diff layouts cannot stage on `11cc17d`, and by the formula their extent is unchanged up to 3 digits (Analysis 8).

## Completion assessment

Tasks 1.1 to 3.2 are complete on 2026-12-18 at `head=9cf8f75 baseline=a57cb19 files=20 diff=d65261e156d3 untracked=2/7026a76a4b39`, committed on top of `9cf8f75`. Every finding is verified, a duplicate, dismissed or deferred; none is open. Deferred: QA-002 (known limitation), QA-063 (older than this step) and ANALYSIS-036 item 3 (a decision for the user). ANALYSIS-094 was decided by the user on 2026-12-18 and the rule amended. Final checks on Windows: Release build with 0 warnings, format, .NET 443, interface 667 (Build 9), full Edge suite 329 passed and 61 skipped (QA 7), WebKit for Windows on the step's specs with no failure (QA 7). Not verified: macOS (WebKit for Windows is not a Mac check), the native window with a real keyboard and mouse, and the native tooltip. Task 3.3, the merge into the local `main` and the roadmap result, waits for the user's trials of steps 5, 5a and 6, in that order, and the user's approval.
