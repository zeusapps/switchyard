# Proposal

## Why

Agents write many of the user's changes, and writing their commit messages by hand is slow. Step 7 of the [roadmap](../../../docs/roadmaps/v1.md) lets the user draft a commit message from the staged changes with Claude Code or Codex, whichever is installed, and edit it before committing. The user approved the plan and its decisions on 2026-12-19; the night's experiments showed that both clients can draft without tools, sessions or hooks.

## What Changes

- A Draft button in the commit box sends the staged diff, with the last 10 commit subjects and the user's instructions, to the chosen client, and fills the summary and description. Nothing is committed automatically.
- The app finds Claude Code and Codex, checks that each is signed in, and explains in the button how to install or sign in when one is not, without showing account details.
- A setting chooses the client; the first installed one is the default. Each client uses its own default model.
- Instructions for drafts can be set for all repositories and for one repository, in the app's settings.
- Up to about 100 kB of diff is sent; lock files and generated files are listed only by name and line counts, and a larger diff is cut with a note to the model.
- Cancel stops a running draft at once.
- One shared prompt and a thin adapter for each client. A draft never edits files, leaves a session behind or starts the user's hooks.
- The raccoon thinks while a draft runs and holds out the drafted ticket when it is ready.

## Capabilities

### New Capabilities

- `commit-message-drafts`: drafting a commit message with an AI client: finding the clients, choosing one, what is sent, the run's safety, cancelling, instructions, and filling the message box.

### Modified Capabilities

- `mascot`: a new requirement for the raccoon during a draft (thinking, then holding out the drafted ticket).

## Non-goals

- Explaining a commit with AI, and reviewing changes with AI (open question; after step 7 and after step 12).
- Branch and remote operations (step 8), worktrees (step 9), drag and drop (step 10), the key map (step 10a), conflicts (step 11), comments (step 12), releases (step 13).
- A choice of model in the app, and API keys: the app uses the clients' own sign-in.
- Drafting anything other than a commit message.

## Impact

- New server code in `src/ZeusApps.Git.Core` (client discovery, prompt, adapters, diff budget) and `src/ZeusApps.Git.Server` (draft endpoints and live events); a shared prompt file.
- Interface: the commit box, settings for the client and instructions, command panel actions, the mascot.
- Preferences gain the client choice and the instructions.
- Runs the user's installed `claude` and `codex` programs, which send the diff to their providers only when the user asks.
