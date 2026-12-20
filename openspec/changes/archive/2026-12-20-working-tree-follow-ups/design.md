# Design

## Context

See proposal.md for the motivation. Commit drafts (step 7) already find and check Claude Code and Codex, build an input from the staged diff within a byte budget, send one shared prompt (`DraftPrompt.md`) through thin adapters, run the client in an empty temporary folder, and offer Cancel and a two-minute limit. Discard (step 7) restores tracked files from the index and deletes untracked ones, one file or a selection at a time, after a confirmation. Stash with a message (step 8) opens the shared prompt overlay. This change is implemented after step 8 and step 10 are merged into `main`, on a branch from that `main`.

## Goals / Non-Goals

**Goals:**
- Reuse the commit-draft machinery for stashes with a second input and a second prompt, and nothing else new for the clients.
- Discard all through the existing discard write, in one queue slot.

**Non-Goals:**
- A shared "draft anything" framework beyond the two kinds needed now.

## Decisions

1. **Draft kind on the existing endpoint.** The draft request gets a kind, `commit` (default, unchanged) or `stash`. The server picks the input builder and the prompt by kind; the client adapters, the client choice, the temporary folder, Cancel and the limit stay shared. *Alternative:* a separate stash-draft endpoint and manager, rejected because it would copy the client handling that has to stay identical for both clients (parity rule).
2. **Stash input.** The diff of the working tree against `HEAD` (staged and unstaged together, since the stash takes both) with the same per-file rules as commit drafts (lock and generated files listed by name, binary files listed, whole files first within the 100 kB budget), plus untracked files that are not ignored, read as new files under the same budget and rules. No commit subjects and no branch name: git already adds "On BRANCH:" in front of a stash message, and the line describes the changes only. The user's commit-message instructions are not sent, because they are written for commit messages (ticket ids, trailers). *Alternative:* sending them, rejected because a rule such as "start with the ticket id" would bloat a private one-line note.
3. **Stash prompt.** A second shared file beside `DraftPrompt.md` with the same safety rules and one difference in the answer: a single line of at most 72 characters, no body, no trailing period, describing the work in progress. The answer is cut to its first line if a client adds more.
4. **Prompt overlay.** The stash prompt gains a Draft button (Cancel while running), the replace question when the field holds text, and a small raccoon in the think pose while a draft runs, reusing the mascot art rather than a second animation. Unavailable states reuse the commit box's sentences.
5. **Discard all.** The interface sends every path of the Unstaged group, without conflicted entries, to the existing discard write in one request; the server keeps its rule that only unstaged changes are discarded, so a file staged meanwhile keeps its staged part. The confirmation lists the files from the same list that is sent.
6. **Commit box width.** The commit box's controls wrap onto a second line before they would overflow; the shortcut hints shorten first. One browser test drags the panel to its minimum and checks that every control's box lies inside the commit box.

## Risks / Trade-offs

- [Untracked files can be large or many] → the same budget and listing rules as commit drafts apply, and the request says when the input is partial.
- [A client answers with several lines] → only the first line is used, cut to 72 characters at a word boundary.
- [Discard all removes work that cannot be recovered] → the confirmation names the files and says new files are deleted; there is no shortcut key for it.
