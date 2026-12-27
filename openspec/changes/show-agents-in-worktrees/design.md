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
3. **What the app reads.** `key` up to the first colon gives the client: `claude` and `codex` are named, anything else is shown as "agent". `checkout` gives the folder. `reason` and `activity` together give the look and the words of the hover text, by the rule of decision 7: a reason of a question, a permission or an error is the waiting look whatever the activity is; otherwise `working` and `background work` are the working look, and every other word is the open look. The name is `identity.name`, which is the name that Bell Tower itself shows (manual name, native title, then the change or the work); when it is absent, the first of the manual name, the native title and the default name that is present. The first form of this decision left `identity.name` out, so a session could have another name here than in Bell Tower (QA-002). Everything else is ignored.
4. **Which worktree a session belongs to.** The worktree whose folder is the session's folder or the nearest folder above it, compared as full paths, without regard to case on Windows, and without following a link. A session outside every worktree of the open projects is dropped.
5. **One read at a time, with a limit.** The server reads the list when the interface asks, keeps the answer for a few seconds, and never runs two reads at once. A read that takes longer than about 10 seconds is ended and counts as an empty list. The limit was 3 seconds at first; Analysis 1 found that the real command starts a launcher and runs four git commands for each session's folder, so that it can take more than a second with several sessions, and a short limit would end every read with no badge and no reason shown. No action waits for a read, so a long limit costs the user nothing. The process is started with no window.
6. **When the interface asks.** About every 60 seconds while the window has the focus (30 seconds at first; changed with decision 5, because one real read is not cheap), once when the window gets the focus back, and when Remove worktree or Discard all opens its question. Not while the window is in the background. One request covers all open projects.
7. **Where the badge stands, and what it is.** Beside the marks that the worktree row and the tab already have. The badge is the built-in picture of the client, which the history already uses for Claude and Codex (asked for by the user on 2026-12-26), one for each client that has a session in the worktree. There are three looks (decided by the user on 2026-12-26, after the trial). Working: the moving gradient border of the commit box's draft (`ai-border` in `commit-box.scss`, moved to a shared place) around the picture, with no glow; the badge grows by the border and the picture keeps its size; with reduced motion the border stands still. Waiting for the user (the reason is a question, a permission or an error, whatever the activity is: Bell Tower keeps the activity `working` while an agent asks in the middle of its turn, and its own window puts such a session under "Needs you" first; found at the user's trial of 2026-12-26): the picture at full strength with a small static amber mark at its corner, in place of the green dot that the working look had. Open: the picture alone, subdued. One picture stands for all sessions of its client in the worktree: waiting wins over working, and working over open, because a working agent needs nothing from the user. The lines in the two questions still follow working only. So the looks differ by a shape, not only by color, and with the text of the hover also reachable by keyboard and by a screen reader. An Escape on a badge whose text is open closes the text and goes no further; without open text the badge stops no key. The developer follows the look of the existing marks and shows both looks in the screenshots.
8. **The line in the two questions** is plain text above the choices: "An agent works here now: <name> (<client>)." It changes no choice and no default.
9. **Tests.** The test helper gets a mode that prints a list from a file beside it, waits, or fails, so that the reader's tests and the browser tests never start the user's Bell Tower. The server takes the program's path from the variable `SWITCHYARD_BELL_TOWER`, which replaces the search of decision 2. Every test backend sets it, and so does the smoke test, with a path that does not exist, so that no automated run can reach the user's Bell Tower. No test reads the user's Bell Tower data.

## Risks / Trade-offs

- [Bell Tower renames one of the five fields] → the badge disappears, and nothing else breaks. The roadmap notes an optional test in Bell Tower that pins the names.
- [The badge is up to about 60 seconds old] → accepted; it is a hint, and the two questions read the list again when they open.
- [A process start every 60 seconds, with git reads inside Bell Tower for each session] → only while the window has the focus. The real time on the user's machine is not measured, because no agent may run the user's Bell Tower; the user times one real `bell-tower list` at the trial. A lighter list in Bell Tower, without the git reads, is the lasting answer and is noted in the roadmap.
- [A session whose folder Bell Tower took from the launch folder, while the agent works in another worktree] → the badge stands on the launch folder. Bell Tower's own choice of the folder is taken as it is.
- [macOS] → no Bell Tower, so no badge. The reader returns an empty list there before it searches for a program; the tests that need the stand-in run on both systems.
- [The user acts in a worktree where an agent works and does not look at the badge] → accepted by the user's decision: a mark only, no question.
