# macOS checklist

A short check of the parts of Switchyard that behave differently on a Mac. The tester builds from source on their own Mac with `docs/development.md`, runs the app from Finder (not only from a terminal), and reports each item as passed, failed (with what happened) or not tried, with the macOS version and the Mac's chip. No AI client account details belong in the report. Use a throwaway repository for the AI drafts: a draft sends the staged changes to the client's provider.

Prepared by the PM on 2026-12-19, after step 7. New steps add their items here.

## Window and keys

- [ ] The app opens a window, remembers its size and place after a restart, and a second start brings the open window forward.
- [ ] The app icon shows in the Dock and the window.
- [ ] The menu bar has the app's menu; Cmd+Q quits.
- [ ] Cmd+P opens the command panel. In the commit box the keys read Cmd+Enter (commit) and Cmd+Shift+Enter (draft), and they work.
- [ ] Light, dark and system theme follow the system setting.

## Repositories and files

- [ ] Opening a repository by its folder works, also one with a space in its path.
- [ ] A change made in an editor appears without a manual refresh (file watching).
- [ ] The app finds git (`/usr/bin/git` or Homebrew's) and shows its version in the status bar.
- [ ] File icons show in the changed files lists (step 6a).
- [ ] In a long list of working tree changes, the Unstaged or Staged header stays pinned at the top while scrolling, with no sliver of rows above it, also with macOS's thin overlay scrollbars and the mouse wheel over the header (step 7a).
- [ ] All files: open a folder, switch to List and back; the folder still shows its files (step 6b).

## Command panel hover (step 6b)

- [ ] In the command panel, type part of a branch name while branches load and keep the pointer still over the list: the mark does not jump. Moving the mouse over another entry marks it, and on the theme page it previews the theme. Try a mouse and the trackpad.

## AI commit message drafts (step 7)

- [ ] With Claude Code and Codex installed the usual way (Homebrew or npm), started from Finder: Draft is available, and the client dialog lists both.
- [ ] With Node installed through nvm, set up in `~/.zprofile` or `~/.zshrc`: say which file, and whether the clients are found. (Setup only in `~/.zshrc` may not be found; that is a known gap to confirm.)
- [ ] With fish or another non-default login shell, if the tester uses one: the clients are found.
- [ ] A shell startup file that prints a banner does not break client finding.
- [ ] Signed out of a client: Draft says so, with no account details on screen.
- [ ] One real draft with each client: the moving colored border shows while it runs, the box fills, the raccoon holds out a ticket.
- [ ] Cancel during a draft: nothing fills in, and no `claude` or `codex` process is left (Activity Monitor).
- [ ] After drafts, no new session appears in each client's own history.
