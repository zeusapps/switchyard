Ledger format: 1

# Ledger: zoom-images

PM-owned ledger. Only the PM writes it. The rules for each section, including what the PM may rewrite, are in the ledger format, `docs/ledger.md` in the kit.

## Now

- Updated (UTC): 2026-12-29 09:39
- Stage: 2. Build, group 1
- Target: the developer's handoff of group 1, not there yet
- Waiting for the user: nothing
- Next: when the developer hands off, the final review by QA and the code analyzer; QA runs the full browser suite once, in Edge with two workers, and the diff view's specs in WebKit

## Current orchestrator

- Client / version: Claude Code
- Session identity: PM session of 2026-12-29, after the release of 0.1.4
- Since (UTC): 2026-12-29 09:34
- Previous owner: Claude Code, PM session of 2026-12-26, continued in the night of 2026-12-27

## User decisions

| Date (UTC) | Decision | Effect |
| --- | --- | --- |
| 2026-12-26 | The user asked for a zoom into images, because screenshots from agents are hard to read in the preview | Roadmap step 10c |
| 2026-12-27 | While the user is away for the night: explore steps 10a, 10b and 10c and write their plans; no build | This plan; it waits for the user at gate A and is not approved by the PM |
| 2026-12-29 | The user asked to remove the leftover planning worktree first and then to revise the plans of steps 10b and 10c | The branch moved onto `main` with step 10a; the plan revised; gate A still open |
| 2026-12-29 | Gate A: the user approved the plan with every recommended choice (design decisions 1, 2 and 5), and the build of steps 10b and 10c at the same time | The build starts in the change's own worktree |

## Runs

| Run | Role | Client / model | Override reason | Scope | Base | Started (UTC) | Ended (UTC) | Outcome | Outputs | Reserved IDs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | developer | Claude Code / sonnet (role default) | none | Group 1: 1.1-1.4, 2.1-2.4 | BASE | 2026-12-29 09:39 | | running | implementation in the permitted paths; `screenshots/` | none |

## Findings

Open 0 · deferred 0 · verified 0 · dismissed 0 · duplicate 0

| ID | Source | Task / requirement | Severity | Blocking | Status | Owner | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- |

## History

### 2026-12-27 01:20 · Plan written

- The PM read the preview's template and the main spec `code-diff-view`: the picture's data is in the page in full, so the zoom needs no backend work; the existing requirement keeps the fit as the start.
- The plan adds five requirements to `code-diff-view`. `openspec validate --strict` passes.
- A visible check does not apply by the profile's rule: the change touches neither the window host, the startup nor the packaging. Ctrl with the wheel is the one place where the two window hosts may differ; the design names it as a risk.
- Three choices are the user's: zoom in place or in an overlay; how it is operated; whether the zoom is remembered.

### 2026-12-29 09:34 · Plan revised after step 10a

- The PM took the change over from the planning session of 2026-12-27, whose temporary worktree was clean and is removed. The branch was moved onto `main` at `47f322d` (version 0.1.4), with no conflict.
- Step 10a changed what the plan stood on: every key is an entry of one key map and runs a command, buttons show key hints, the user's key file changes keys, and a picture in the diff view takes the focus with the diff's keys, where Left goes back.
- Revised: the four zoom actions are commands of the diff with default keys in the key map (decision 2, still the user's choice); the controls show their keys; the arrows move a picture that is larger than its frame, and Left goes back from one that fits; a task for the commands and one for the README's key list; the brief's base commit. The requirement for the keyboard is reworded and has two scenarios more.
- `openspec validate --strict` passes. The three choices for the user are unchanged; decision 2 now also holds what Left does.

### 2026-12-29 09:39 · Gate A passed, build assigned

- The user approved the plan with the recommended choices.
- Worktree: a folder `zoom-images` in the project's worktrees folder beside the repository, on `change/zoom-images`. Step 10b is built at the same time in the main checkout. Both changes add entries to `actions.ts`, `keymap.ts` and "The keyboard" of `docs/architecture.md`: the change that merges second is moved onto the result, and its affected checks run again.
- One developer run for the whole change, as the brief's one group says. Reviews come at the end, by the profile's setting.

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
