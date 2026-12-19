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

## Trial on 2026-12-19

macOS 26.7.3, Apple M3, zsh. Build `695c387` (`main` at `9393bb8` with PR #1), made with `scripts/build-macos-app.sh` and started from `/Applications`. Git is `/usr/bin/git` 2.54.0. Claude Code CLI 2.1.195 installed with npm (`/usr/local/bin/claude`) and signed out; Codex not installed; no nvm. Pointer checks used a synthesized pointer, not a physical mouse or trackpad.

| Item | Result |
| --- | --- |
| Second start brings the window forward | ✅ Passed with PR #1. On `main` the running app crashed on every handover (`WindowHandle` read on macOS, fixed in PR #1) |
| Size and place after a restart | ✅ The size (1164×659) came back after Cmd+Q and a start from Finder; a moved place was not tried |
| Icon in the Dock | ✅ Passed with PR #1 (on `main` the Dock shows the default icon); macOS windows have no title-bar icon |
| Menu bar, Cmd+Q | ✅ Cmd+Q quits. The app menu exists, but it reads "Quit switchyard" (lower case) and holds the edit items, with no Edit menu |
| Cmd+P, commit and draft keys | ✅ Cmd+P opens the panel; the buttons read Cmd+Enter and Cmd+Shift+Enter; Cmd+Enter committed. Cmd+Shift+Enter with a signed-in client not tried |
| Themes follow the system | ✅ Light, dark and system; system followed a change of the macOS appearance while the app was open |
| Repository with a space in its path | ✅ Through a second start with the folder and through the folder dialog |
| File watching | ✅ An edit and a commit made outside the app showed up without a refresh |
| Git version in the status bar | ✅ "Git 2.54.0 (Apple Git-157)" |
| File icons | ✅ |
| All files, List and back | ✅ The folder still shows its files |
| Command panel hover | ✅ Hover marks an entry; typing with the pointer still keeps the mark on the first result; the theme page previews the hovered theme. "While branches load" not reproduced (they loaded at once) |
| Clients found when started from Finder | ✅ Claude Code found; Codex listed as not installed, with the install hint |
| Signed out of a client | ✅ Draft is off and says "Sign in to Claude Code by running claude in a terminal", with no account details |
| Real draft, cancel, no session in the client's history | Not tried: needs a signed-in Claude Code CLI |
| nvm, fish, shell banner | Do not apply to this Mac |

Also seen: `DraftRunnerTests.The_input_arrives_on_standard_input_in_an_empty_folder_that_is_removed_afterwards` fails on macOS, also on `main`, because `/var` is a link to `/private/var`.
