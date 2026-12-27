Ledger format: 1

# Ledger: operate-by-keyboard

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-27 22:04
- Stage: 2. Build, group A, first part
- Target: head=7df4577 baseline=9c79b06 files=0 diff=e3b0c44298fc untracked=0/e3b0c44298fc (nothing built yet)
- Waiting for the user: nothing. The user is away for the night.
- Next: when Build 1 hands off, check its identity and assign Build 2 (tasks A.6 to A.9); then QA reviews group A

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-27, evening and night
- Since (UTC): 2026-12-27 21:26
- Previous owner: PM session of 2026-12-26, which wrote the first plan

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-19 | The user asked to operate the whole app by keyboard: a key map, shortcuts shown in menus and the command panel, and moving between the panels by keys | Roadmap step 10a |
| 2026-12-26 | In the changed files list, Up and Down show the file at once | Part of step 10a |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | The first plan; it waited at gate A |
| 2026-12-27 evening | The keyboard is a main way to use the app: checking commits, reviewing changes, staging and unstaging by series of strokes that are easy to remember. Buttons show small indicators of their keys. Think in scenarios. A screen for the keys, reached from the command panel | The first plan is too narrow; it is rewritten |
| 2026-12-27 evening | Keys that lie apart on the keyboard lead to wrong strokes; take the whole keyboard into account, not one pair | The default keys are chosen by where the hands are |
| 2026-12-27 evening | The user does not know yet which keys are right and will find out by using them. The foundation must be right; the mapping is secondary | Commands, one key map and the user's own key file with a command that reads it again. The default keys are a first draft |
| 2026-12-27 evening | Key hints on buttons are always visible | Design decision 4 |
| 2026-12-27 evening | No window for editing keys in this step; later | The key file is the way in this step |
| 2026-12-27 evening | The user allows the PM to plan and build `operate-by-keyboard` during the night. Where two options are reasonable the PM chooses and lists each choice in the morning. The PM may push the branch so that Validate runs. No merge, no archive, no release | Unattended work on `operate-by-keyboard`, up to gate B |
| 2026-12-27 evening | The main scenario, step by step: go to the uncommitted changes, look over the file list, choose a file, go through the files in order, read a file's content, the whole file or only the changes, side by side or not, stage the file when it is right, commit, push | The specs are built on this scenario |
| 2026-12-27 evening | The user read the plan page with the scenario, the foundation and the first draft of the keys, and told the PM to start | The page is approved |
| 2026-12-27 21:31 | In the user's place: Gate A, the detailed plan approved. It holds more than the page: design decisions 5 to 17 and 19. The other option: wait for the user | Build may start |
| 2026-12-27 21:31 | In the user's place: a key series waits with no time limit while its strip is shown. The other option: it ends by itself after a pause | Design decision 5 |
| 2026-12-27 21:31 | In the user's place: a key that the strip does not list ends the series and runs nothing. The other option: that key then runs its usual command | Design decision 5 |
| 2026-12-27 21:31 | In the user's place: after a refused git action the focus stays where it was, and the notice is reached by the panel keys. The other option: the focus jumps onto the notice | Design decision 15 |
| 2026-12-27 21:31 | In the user's place: the app never rewrites a key file that exists; "Open key file" makes one with the current keys when there is none. The other option: the app keeps the file complete and current | Design decision 3 |
| 2026-12-27 21:31 | In the user's place: QA reviews after group A and at the end, not after each group. The other option: a review after every group, which the night does not hold | Review settings of the brief |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build 1 | developer | Claude Code / role default | none | Group A, first part: tasks A.1 to A.5 | `9c79b06`, identity files=0 | 2026-12-27 22:04 | | running | handoff in History | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-27 01:25 · Plan written

- The PM had the interface's key handling surveyed, read-only: eight global shortcuts in four places, no table of keys, five commands with a shortcut text, menus and button hints without one, two rules for the modifier, no key that moves to a panel, a diff that cannot always take the focus. The findings are in the design's Context.
- The plan added the capability `keyboard-operation` with nine requirements and changed "Choosing a file" of `changed-files`.
- Four choices were the user's: shortcuts not editable in this step; the default keys; the keys that move between the panels; arrows that show the file, with no switch.
- Step 10b adds three shortcuts of its own. Whichever of the two steps is built second puts them into the key map.

### 2026-12-27 21:31 · Plan rewritten after the user's direction

- The user gave the direction in five messages of this evening; the rows of User decisions hold them. The PM wrote an overnight plan page, the user commented on it line by line, and told the PM to start.
- The PM rewrote the proposal, the design (22 decisions), both spec deltas and the tasks. What changed against the first plan: the foundation of commands, one key map and the user's key file; single keys and key series, which the first plan excluded; key hints as badges on buttons; the main scenario with its needs (land on the first file, step across files, keep the place at a view switch, move on after staging, the focus after a commit, a reachable result of a push); Space stages in the changed files list.
- `keyboard-operation` now has 19 requirements. `openspec validate --strict` passes.
- The macOS menu bar and the window host are out of this change, so no visible check applies.
- The backend is touched for two things only: reading the key file from the data folder, and the preference that hides the badges.
- The work is wider than the first plan and may not fit one night. The groups are ordered so that each is useful alone.

### 2026-12-27 22:04 · The base, and Build 1 assigned

- Step 9d is merged and archived. The branch is on `main` at `9c79b06`, which is the base commit of this change; it holds the profile that the PM read. `9c79b06` is local on `main` and not pushed: it holds only the closing records of step 9d.
- The build runs in the main checkout. The planning worktree in the session's temporary folder is removed.
- Group A is too wide for one run, so it is two developer runs, one after the other: Build 1 with tasks A.1 to A.5 (the probe of the keys, the commands, the key map, the one handler, the series), Build 2 with A.6 to A.9 (the key file, the hints, the shortcuts screen, the browser spec). QA reviews group A after Build 2.
- Task A.1 must not open a window: the developer answers it from the window host's settings and code and from the test browsers, and names what only a real window can show.

## Follow-ups

| ID | What | Moved to |
| --- | --- | --- |

## Completion

- Current reports: none
- Acceptance: not started
- Findings: none
- Gaps not verified: everything
- Commit: plan only, not pushed, and its CI run: not run
- OpenSpec tasks: none done
