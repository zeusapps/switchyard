# Design

## Context

See proposal.md for the motivation. What exists:

- Bell Tower has the command `bell-tower list`. It prints the live sessions as a JSON array. Read on 2026-12-26 in Bell Tower's source (`ListCommand`, `SessionSummary`, `SessionState`): each entry has `key` (the client and the session's ID, for example `codex:<id>`), `activity` (`working`, `background work`, `idle`, `unavailable`), `reason` (done, question, permission, error; may be absent), `checkout` (the working folder), and `identity` with the session's names. The shape is not promised. The command accepts `--data-dir`.
- `ProgramLocator` in `src/ZeusApps.Git.Core/Drafts` finds the programs of the AI clients, with an environment that tests replace. The test helper (`tests/ZeusApps.Git.Tests.Helper`) stands in for programs in tests.
- The worktree list reaches the interface through `RepositoryEndpoints` and `WorktreeReader`. The worktree row and the tab already carry marks (uncommitted changes, merged, gone).
- Remove worktree and Discard all already ask a question. A check-out, a stash and a single discard do not.

## Goals / Non-Goals

**Goals:**

- One reader for the list, with one rule for what a readable session is.
- A list that is missing, slow or broken costs the user nothing: no badge, no error, no wait.
- No new stop in any action.

**Non-Goals:**

- Live updates pushed by Bell Tower. The app asks again at a slow pace.
- A setting to turn the badge off. Without Bell Tower there is none; a setting waits for a wish.

## Decisions

1. **Read the list by running the command, not by reading Bell Tower's state files.** The command is Bell Tower's own reader and stays right when its files change. Other option: parse `state.json` and the identity files, which saves a process start but ties Switchyard to a private format with many more fields.
2. **Find the program in three places, in this order.** The user's Bell Tower is not on `PATH` (the user said so on 2026-12-26; on the user's machine its launcher stands in `Programs\ZeusApps.BellTower` under the local application data). So the search is: `PATH`, with the search of `ProgramLocator`; then that folder; then the folder of a running `bell-tower` process, which covers an installation in any other place while its tray runs. The app always runs the launcher at the top of the installation, never a file of a version folder, so that Bell Tower chooses its version. The developer's first task confirms from Bell Tower's documents that the folder is its usual place. When the program is not found, the search runs again at the next regular read at the earliest, because the tray can start later. Other option: a setting for the path, which waits for a wish.
3. **What the app reads.** `key` up to the first colon gives the client: `claude` and `codex` are named, anything else is shown as "agent". `checkout` gives the folder. `activity` gives the look: `working` and `background work` are the working look, every other word is the open look. `reason` and `activity` together give the words of the hover text. The name is the first of the session's manual name, its native title and its default name that is present; the developer confirms the field names in the first task. Everything else is ignored.
4. **Which worktree a session belongs to.** The worktree whose folder is the session's folder or the nearest folder above it, compared as full paths, without regard to case on Windows, and without following a link. A session outside every worktree of the open projects is dropped.
5. **One read at a time, with a limit.** The server reads the list when the interface asks, keeps the answer for a few seconds, and never runs two reads at once. A read that takes longer than about 3 seconds is ended and counts as an empty list. The process is started with no window.
6. **When the interface asks.** About every 30 seconds while the window has the focus, once when the window gets the focus back, and when Remove worktree or Discard all opens its question. Not while the window is in the background. One request covers all open projects.
7. **Where the badge stands.** Beside the marks that the worktree row and the tab already have, with an icon and a shape that differ between the two looks, and with the text of the hover also reachable by keyboard and by a screen reader. The developer follows the look of the existing marks and shows both looks in the screenshots.
8. **The line in the two questions** is plain text above the choices: "An agent works here now: <name> (<client>)." It changes no choice and no default.
9. **Tests.** The test helper gets a mode that prints a list from a file beside it, waits, or fails, so that the reader's tests and the browser tests never start the user's Bell Tower. The server takes the program's path from the same kind of override that the fake AI clients use. No test reads the user's Bell Tower data.

## Risks / Trade-offs

- [Bell Tower renames one of the five fields] → the badge disappears, and nothing else breaks. The roadmap notes an optional test in Bell Tower that pins the names.
- [The badge is up to about 30 seconds old] → accepted; it is a hint, and the two questions read the list again when they open.
- [A process start every 30 seconds] → only while the window has the focus. The developer measures one read and records the time in `docs/architecture.md`; when it is above about 300 ms, the pace becomes 60 seconds.
- [A session whose folder Bell Tower took from the launch folder, while the agent works in another worktree] → the badge stands on the launch folder. Bell Tower's own choice of the folder is taken as it is.
- [macOS] → no Bell Tower, so no badge. The reader returns an empty list there before it searches for a program; the tests that need the stand-in run on both systems.
- [The user acts in a worktree where an agent works and does not look at the badge] → accepted by the user's decision: a mark only, no question.
