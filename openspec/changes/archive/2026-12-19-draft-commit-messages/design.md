# Design

## Context

The commit box of step 6 holds a summary and a description and commits the staged changes. The roadmap's notes for step 7 record the experiments of 2026-12-19: the command lines that draft without tools, sessions or hooks for Claude Code 2.1.353 and Codex CLI 0.178.0, their sign-in checks, and Codex's `.cmd` wrapper on Windows. The user approved the decisions on 2026-12-19.

## Decisions

1. **Shared prompt, thin adapters.** One prompt file, embedded in the server, asks for a summary of at most 72 characters, a blank line and a wrapped body, in the style of the recent subjects, following the user's instructions. `IDraftClient` has two implementations. Each knows its program name, its sign-in check, its command line and how to read its answer; nothing else differs.
   - Claude Code: `claude -p --safe-mode --tools "" --no-session-persistence --output-format json`, prompt and diff on standard input, answer from the JSON `result`. The JSON also says whether a tool ran.
   - Codex: `codex exec - --ephemeral --ignore-user-config --ignore-rules --disable hooks -s read-only --skip-git-repo-check --json -C <empty folder> -o <file>`, everything on standard input, answer from the output file; the JSON events show whether a command ran. The approval warning on standard error is ignored.
   - No `--model` flag for either: each client's own default (user decision).
2. **Finding the programs.** Resolve `claude` and `codex` through `PATH`; on Windows also `.cmd` and `.exe`, and a `.cmd` runs through `cmd.exe /c` with no prompt text in its arguments. On macOS, when a program is not on the app's `PATH`, ask the login shell once (`$SHELL -lc 'command -v claude'`) and also try `~/.local/bin`, `/opt/homebrew/bin` and `/usr/local/bin`. The result and the sign-in state (`claude auth status` → `loggedIn`; `codex login status` exit code) are cached for the run and checked again when the user opens the commit box after a failure. Output of these checks is never shown or logged in full.
3. **Long work over the live connection.** A draft takes seconds, so under the rule in `docs/architecture.md` it starts with `POST /api/repositories/{id}/drafts`, which answers at once with an id, and reports `draftReady`, `draftFailed` or `draftCancelled` over the live connection; `DELETE /api/repositories/{id}/drafts/{draftId}` cancels by killing the process tree. A draft is a read of the repository, not a write, so it does not wait in the write queue. One draft per tab at a time. Timeout two minutes.
4. **The diff budget.** The server builds the input from `git diff --cached` (with Amend, from `HEAD^` against the index, or the root commit's diff when there is no parent). Lock files (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `packages.lock.json`, `Cargo.lock`, `poetry.lock`, `composer.lock`, `Gemfile.lock`, `go.sum`, `*.lock`), files git marks `linguist-generated`, minified files (`*.min.js`, `*.min.css`) and binary files are listed by name and counts. Other files are added whole in the diff's order until about 100 kB; the rest are listed by name and counts, with a line saying the diff is partial. The last 10 subjects come from `git log -10 --format=%s` on the current branch.
5. **Instructions.** Preferences gain `draftClient` (null until chosen), `draftInstructions` and `draftInstructionsByRepository`, keyed by the repository's git common folder so all worktrees of a repository share them. A small settings dialog, opened from the commit box and from the command panel, edits both texts.
6. **Filling the box.** The first non-empty line goes to the summary, the rest (after one blank line) to the description. When either field holds text, the app asks first, using the shared question dialog with the raccoon.
7. **Mascot.** `think` while a draft runs, wherever the raccoon is; the ticket reaction once when the draft fills the box. The ticket reaction comes from the user's mascot research (listed there as an idea for step 7) and is part of the plan the user approved.

8. **After the user's trial (2026-12-19).** The user asked for: a sign that the AI is working (a moving multicolored border on the message box and the Draft action, a CSS gradient animation, still under reduced motion); the branch name in the prompt, so instructions can take a ticket id from it (the draft in the trial invented `DEP-XYZ`); one bordered box with a split line between summary and description and the buttons inside it, as the user sketched; a description that grows with its text; visible keys (Ctrl+Enter, already working, and Ctrl+Shift+Enter for Draft, Cmd on macOS; the full key map stays step 10a); and Replace as the default answer of the replace question. The user then suggested that Ctrl+Enter on an empty box drafts: Commit cannot run with an empty summary anyway, so the press is free, and the user reviews the draft and presses Ctrl+Enter again to commit. When Draft is unavailable, Ctrl+Enter on an empty box does nothing, as before. The trial draft also ended with a `Co-authored-by: Claude` trailer that the user had not asked for; the PM decided the prompt asks for no trailers unless the instructions do.

## Choices the user will see at the trial

- Draft asks before replacing typed text.
- With Amend ticked, the draft covers the last commit and the staged changes.
- Instructions live in the app's settings, not in a file in the repository.
- The client choice and instructions are a small dialog, not a settings page.

## Risks

- Client flags change between versions. The adapters check the client version once and record it; a live test per client (gated by an environment variable, run by QA) catches a broken command line.
- Codex loads the user's `~/.codex/AGENTS.md` despite the flags. Harmless for a draft; recorded as a known limitation.
- Cost and privacy: drafting sends the diff to the provider, only on the user's click.

## Testing

- Unit tests: budget (lock, generated, binary, partial), the prompt, both adapters with fake processes (command line without prompt text, answer parsing, tool-use detection, cancel, timeout, missing program, signed out), program resolution on Windows and macOS paths, preferences.
- Interface tests: commit box states, replace question, cancel, settings dialog, command panel actions, mascot poses.
- Live checks by QA on Windows with both installed clients: a real draft each, no traces (files, index, sessions, history, hooks). macOS goes to the friend's checklist (finding the clients from a Finder-started app).
