# macOS checklist

A short check of the parts of Switchyard that behave differently on a Mac. Nobody is assigned to it, and no step waits for it: it lists what has not been tried on a real Mac, for whoever offers to try. That person builds from source on their own Mac with `docs/development.md`, runs the app from Finder (not only from a terminal), and reports each item as passed, failed (with what happened) or not tried, with the macOS version and the Mac's chip. No AI client account details belong in the report. Use a throwaway repository for the AI drafts: a draft sends the staged changes to the client's provider.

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

## Reading and staging (steps 4a, 5, 5a and 6)

Their browser tests run in WebKit on GitHub's hosted Mac since step 8b; these items are what only a real Mac shows.

- [ ] A Markdown file with a numbered list whose items have blank lines between them: insert an item in the middle and commit. The rendered diff marks only the new item (step 4a).
- [ ] The command panel's theme page: a VS Code theme of each mode previews on hover and applies on Enter; the details panel's accents follow it (step 5).
- [ ] The raccoon rests on his track under the sidebar, moves in a puff of steam, and stands in a question such as closing a tab, without his lantern (steps 5 and 6).
- [ ] All files shows unchanged files beside the changed ones and opens one as read-only source (step 5a).
- [ ] Stage and unstage a whole file, a hunk and single lines, with the mouse and with the trackpad; discard a hunk after its question; commit, then amend that commit (step 6).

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

## Release and updates (step 8a)

The installed release and its updates are Windows only until step 13; a Mac runs a build from source. GitHub's Validate builds and tests the macOS side on every push to a branch (since step 8b its browser tests, in WebKit, block like every other check there). Since step 10g a version tag runs the Windows checks only, so a release does not wait for the macOS job.

- [ ] `scripts/build-macos-app.sh` still builds the app with the launcher project in the solution, and the app starts from Finder.
- [ ] The status bar says "development build", and the update panel (command panel, Check for updates) says that development builds do not update, with no error and no network check.

## Development builds (step 8e)

A Mac runs a build from source, so it is a development build.

- [ ] The window title reads "Switchyard (development build)".
- [ ] The Dock shows the raccoon with a violet badge, for the app from `scripts/build-macos-app.sh` also in Finder and in `/Applications` (the bundle keeps the name Switchyard). The Finder may keep the old icon for a while.
- [ ] Without `--data-dir`, the app creates and uses `~/Library/Application Support/ZeusApps.Git.Development`, and leaves `~/Library/Application Support/ZeusApps.Git` unchanged. The tabs and settings of an earlier build from source are not carried over.

## Testing on macOS, 2026-12-19

macOS 26.7.3, Apple M3, zsh. Build `695c387` (`main` at `9393bb8` with PR #1), made with `scripts/build-macos-app.sh` and started from `/Applications`. Git is `/usr/bin/git` 2.54.0. Claude Code is installed twice, with npm (`/usr/local/bin/claude`) and with Homebrew (`/opt/homebrew/bin/claude`); started from Finder, Switchyard ran the Homebrew one. Codex not installed; no nvm. Pointer checks used a synthesized pointer, not a physical mouse or trackpad.

| Item | Result |
| --- | --- |
| Second start brings the window forward | ✅ Passed with PR #1. On `main` the running app crashed on every handover (`WindowHandle` read on macOS, fixed in PR #1) |
| Size and place after a restart | ✅ The size (1164×659) and the place (moved to x 92, y 117) came back after Cmd+Q and a start from Finder |
| Icon in the Dock | ✅ Passed with PR #1 (on `main` the Dock shows the default icon); macOS windows have no title-bar icon |
| Menu bar, Cmd+Q | ✅ Cmd+Q quits. The app menu exists, but it reads "Quit switchyard" (lower case) and holds the edit items, with no Edit menu |
| Cmd+P, commit and draft keys | ✅ Cmd+P opens the panel; the buttons read Cmd+Enter and Cmd+Shift+Enter; Cmd+Enter committed. Cmd+Shift+Enter: see its own row below |
| Themes follow the system | ✅ Light, dark and system; system followed a change of the macOS appearance while the app was open |
| Repository with a space in its path | ✅ Through a second start with the folder and through the folder dialog |
| File watching | ✅ An edit and a commit made outside the app showed up without a refresh |
| Git version in the status bar | ✅ "Git 2.54.0 (Apple Git-157)" |
| File icons | ✅ |
| All files, List and back | ✅ The folder still shows its files |
| Command panel hover | ✅ Hover marks an entry; typing with the pointer still keeps the mark on the first result; the theme page previews the hovered theme. "While branches load" not reproduced (they loaded at once) |
| Clients found when started from Finder | ✅ Claude Code found (the Homebrew install); Codex listed as not installed, with the install hint |
| Signed out of a client | ✅ Draft is off and says "Sign in to Claude Code by running claude in a terminal", with no account details. After signing in, a restart of the app was needed before Draft turned on |
| Real draft with Claude Code | ✅ The colored border and "Claude Code is drafting a message" showed, the box filled in 2.2 s. The raccoon's ticket was not caught (the draft was too short to see it) |
| Cancel during a draft | ✅ Cancelled after 0.9 s ("was cancelled" in the log), the box kept its earlier text, and no `claude` process of the app was left |
| No session in the client's history | ✅ Three drafts added no session file and no project folder under `~/.claude/projects` |
| Command panel hover with a physical mouse and trackpad | ✅ Passed in a simulation only (a synthesized pointer with 1–2 px jitter, not a mouse or trackpad): the mark stayed still over the list, moved to the row under the pointer, and highlighted the hovered theme. Physical mouse and trackpad: not tried. A visible colour preview on hover was not seen in a zoom, and the saved theme did not change |
| Cmd+Shift+Enter starts a draft | ✅ With the message box focused and no message typed, the shortcut started a draft (log: started with claude, finished in 2.1 s) and filled the box |
| Raccoon's ticket during a draft | Not confirmed. Per the code (`ui/src/app/state/with-mascot.ts`, `docs/mascot.md`): the raccoon shows the `think` pose (a raised lantern and a thought bubble) while a draft runs, then the one-shot `ticket` reaction holds a text-free ticket out for 1.8 s once the box is filled; it is skipped in calm mode, with reduced motion, and after a cancel or failure. Calm mode and reduced motion were off here. The item seen in the hand during the run is the lantern. The draft finishes in about 2.2 s, so the ticket was not caught in screenshots |
| Codex: found, draft, sign-in, cancel, history | Not tried: Codex is not installed |
| Shell banner in `~/.zprofile` | ✅ A test `~/.zprofile` that printed a banner (created for the test, removed after): Switchyard, started from Finder, still found Claude Code and enabled Draft. Simulated first with a temporary `ZDOTDIR`, then with the real file |
| nvm, fish | Not tried: nvm and fish are not installed on this Mac |

Still open after this round (not tried, or not confirmed):

- Raccoon's ticket during a draft: the ticket comes 1.8 s after the box fills, and drafts here finish in about 2.2 s; a screen recording is needed to confirm it.
- Physical mouse and trackpad for the command panel hover.
- Codex: found, draft, sign-in, cancel, history (not installed).
- nvm (`~/.zprofile` and `~/.zshrc`) and fish: not installed here.
- Signing in to Claude Code needs an app restart before Draft turns on (the app does not re-check on its own).
- The app menu reads "Quit switchyard" in lower case and has no Edit menu.
- The icon is 256 px only, so it may look soft on Retina screens (not checked on screen).
- `ui/package-lock.json` lacks the macOS packages, so `npm ci` fails and the README workaround is needed.

QA review of the macOS changes (code and build script, not a run of the app): [QA 1 report](../../openspec/changes/archive/2026-12-19-run-on-macos/reports/qa-001.md), with the findings in [its ledger](../../openspec/changes/archive/2026-12-19-run-on-macos/reports/findings.md).

Also seen: `DraftRunnerTests.The_input_arrives_on_standard_input_in_an_empty_folder_that_is_removed_afterwards` fails on macOS, also on `main`, because `/var` is a link to `/private/var`.

## Step 7b: follow-up of the first trial

Added by the PM on 2026-12-19 for [`follow-up-macos-trial`](../../openspec/changes/archive/2026-12-20-follow-up-macos-trial/proposal.md). Build from `main` (step 7b is merged).

- [ ] A fresh checkout restores with `npm ci` in `ui/` without the earlier workaround, and `ui/package-lock.json` stays unchanged.
- [ ] `./scripts/build-macos-app.sh --install` while Switchyard runs: it stops before building and says to quit first. With the app quit: it installs, and the app starts from the Finder.
- [ ] The app menu reads Switchyard and its last item reads Quit Switchyard. An Edit menu is there.
- [ ] In the commit message box: Cmd+A, Cmd+C, Cmd+V and Cmd+Z select, copy, paste and undo.
- [ ] Sign out of Claude Code, start Switchyard, sign in again in a terminal, come back to the window: Draft turns on without a restart.
- [ ] The Dock still shows the raccoon.
- [ ] `DraftRunnerTests` passes on macOS: all .NET tests pass.
- [ ] Started from a terminal (`dotnet run` or the program inside the bundle) and as the installed app: does the bold menu title next to the Apple menu read Switchyard in both?
- [ ] Move the window, quit with Cmd+Q, start again: does it open where it was? (Closing with the red button saves the place; Cmd+Q may not.)

## Sync and branches (step 8)

- [ ] A repository with an HTTPS remote: Fetch and Push sign in through the macOS keychain (git's credential helper) without a prompt in the window, or with the helper's own dialog. The status bar shows the progress with Cancel, and the sign-in hint after about five seconds without progress.
- [ ] A repository with an SSH remote whose key is in the ssh agent: Fetch and Push work without a prompt.
- [ ] Started from a Terminal, with an SSH key that is not in the agent: ssh may ask for the passphrase in that terminal and wait; Cancel in the status bar ends the operation (ANALYSIS-008).
- [ ] The toolbar (Fetch, Pull, Push, Branch, Stash, Pop), the prompts for a branch, a tag and a stash message, and the menus of branches, remote branches, tags and stashes work by mouse and by Ctrl+click; Ctrl+click opens the menu without selecting the row.
- [ ] Cancel of a push that runs (use a repository with a slow `pre-push` hook): the push ends, the status bar says "Cancelled." and the repository still works.
- [ ] The mascot waves the green flag during a push that lasts longer than a moment, holds the red signal after a rejected push until the notice is dismissed, and plays the crate once for a stash and for a pop.

## Merge and rebase (step 10)

- [ ] Drag a local branch from the sidebar onto another with a trackpad and with a mouse: nothing starts before the pointer has moved a few pixels, then a label follows the pointer and the branches that accept the drop are marked. A plain click still selects, and a Ctrl+click or a two-finger click opens the branch's menu without selecting the row.
- [ ] The same drag from a branch label in the graph. Near the top or bottom edge of the sidebar or the graph, the list scrolls while the pointer is held there. Escape ends the drag with no menu, and so does letting go on nothing.
- [ ] Dropping on a branch opens the drop menu at the pointer: Fast-forward only where it can, Merge, Rebase, and a disabled entry that names the folder when another worktree holds the branch. Nothing runs before an entry is chosen.
- [ ] A merge that stops on conflicts: the bar above the graph names the branches and the number of conflicted files, Continue stays off until every file is resolved, and the mascot holds the red signal. Open in editor on a conflicted `.txt` file opens it in its default application (say which one).
- [ ] Open in editor refuses a conflicted file named `.command`, `.app`, `.jar` or `.webloc` with "This file type would run, not open.", and a conflicted file that has the execute bit (`chmod +x`), without starting anything.
- [ ] Mark resolved on a file that still has conflict markers asks first; after the markers are removed it stages the file, and the mascot plays the green signal when the last file is done. Continue finishes the merge with git's own message, and no editor or terminal prompt appears.
- [ ] A rebase that stops on conflicts: the bar shows the step and the total, Continue goes on to the next commit or finishes, and Abort (after its question) returns the branch to where it was.
- [ ] Pull and merge and Pull and rebase from the notice of a diverged pull (a throwaway repository with a local remote): both run, and either one stops on conflicts or finishes.
- [ ] The tests of the open-in-editor rules pass in the macOS CI job, including the case of a file under `.GIT/config` on a case-insensitive disk.
- [ ] In Safari's WebKit (the window uses WKWebView), the mascot's merge lever, red conflict signal and green signal poses draw correctly and are not cut off.

## Working tree follow-ups

Items for [`working-tree-follow-ups`](../../openspec/changes/archive/2026-12-20-working-tree-follow-ups/proposal.md). Use a throwaway repository and a fake or real client; a draft sends the changes to the client's provider.

- [ ] A stash draft in a repository with untracked files: the repository's `.git` is unchanged afterwards (compare a listing with file hashes before and after, for example `find .git -type f | sort | xargs shasum`), `git status` is the same, no stash was made, and no `switchyard-objects-*` or `switchyard-index-*` is left in the temp folder (`$TMPDIR`). Try it after an answer, after Cancel, and after a failure.
- [ ] Loose-object permissions and cleanup: git writes the temporary loose objects read-only; the temp folder is still removed, and nothing is left behind.
- [ ] A repository whose path holds a colon (for example `~/Code/a:b`): a stash draft with an untracked file works and the input names the file.
- [ ] A symlink and a file that is not UTF-8 (for example Latin-1 text) among the untracked files: the stash draft runs, and both are listed as added files.
- [ ] Discard all, on the Unstaged list: it asks first, restores tracked files, deletes untracked files, and keeps the staged part and conflicted files.
- [ ] The commit box at the narrowest panel, in light and dark: every control stays inside the box, and a long message does not push anything out.

## Author pictures (step 8g)

Items for [`show-author-avatars`](../../openspec/changes/archive/2026-12-21-show-author-avatars/proposal.md). Use a throwaway repository. With pictures on, the app asks Gravatar about the authors whose commits are on screen.

- [ ] In the graph, a commit by `583231+octocat@users.noreply.github.com` shows GitHub's octocat picture in a 20 px circle with a ring in the lane's color, sharp on a Retina screen, in light and dark.
- [ ] A co-author line `Co-authored-by: Claude <noreply@anthropic.com>` and one with `Codex <noreply@openai.com>` show their built-in pictures in the details panel; a person without a picture shows initials.
- [ ] The cache folder `avatars/` appears in `~/Library/Application Support/ZeusApps.Git.Development` (or the `--data-dir` folder), and its file names hold no email.
- [ ] With Wi-Fi off, after a restart, cached pictures still show and nothing reports an error.
- [ ] The command panel's "Show author initials instead of pictures" switches at once, and "Show author pictures" brings the pictures back at once without a restart.

## Mac fixes found by the browser tests (step 8b)

Items for [`fix-macos-browser-tests`](../../openspec/changes/fix-macos-browser-tests/proposal.md). The hosted Mac's WebKit showed two bugs that are fixed; these items check them in the real window (WKWebView).

- [ ] Right-click the name of a tab, with a mouse and with a two-finger click on the trackpad: the tab's own menu opens, and the name is not selected.
- [ ] Open a long diff, use Show all on a run of hidden lines with the keyboard (focus the button, press Enter), then press the Down arrow once: the diff scrolls by about one line. Page Down scrolls by about a page. Try both the unified and the side-by-side layout.
- [ ] In System Settings, Keyboard, with "Keyboard navigation" on and off: Tab, and Option+Tab, reach the buttons of the commit box and of a run of hidden lines as the setting says.

## Worktree tabs (step 9)

Items for [`group-worktree-tabs`](../../openspec/changes/archive/2026-12-23-group-worktree-tabs/proposal.md). Use a throwaway repository with two or three worktrees in `Project-worktrees`.

- [ ] Open the main folder and two worktrees: the tabs stand in one group with the project name, Main first, and each worktree shows its folder name. After a restart the group is the same.
- [ ] Drag a worktree tab inside its group, then drag the group by its name past another tab, with a trackpad and with a mouse: the group stays together and Main stays first.
- [ ] Change a file in a worktree whose tab is in the background: its tab and its sidebar entry get the mark for uncommitted changes. In the sidebar, a worktree without a tab shows its mark after the window returns to the foreground.
- [ ] Remove the worktree of an open tab in a terminal (`git worktree remove`): the tab says that the worktree was removed and leads to the main worktree.
- [ ] Check out a branch that another worktree holds: the app offers to open that worktree, and Enter opens it.
- [ ] A repository under a path with a symbolic link (for example under `/tmp`): the worktrees still form one group, and the sidebar finds the open tabs.
- [ ] Two projects with worktrees have different colors on the name and the top line. Right-click a project name, with a two-finger click and with Ctrl+click: the group's menu opens, no drag starts, and the active tab stays. Another color shows at once and is there after a restart.
- [ ] Open all worktrees, Close all but Main and Close group from that menu: the tabs change as named, the last two ask first, and `git worktree list` is the same before and after.
- [ ] Right-click a single tab, also with a two-finger click: it has the eight colors and No color. A chosen color shows as a line at the top, and as the whole border while the tab is selected. It is there after a restart, and No color removes it.

## Update any branch (step 8h)

Items for [`update-any-branch`](../../openspec/changes/archive/2026-12-23-update-any-branch/proposal.md). Use a throwaway repository with its own bare remote, a few branches that are behind, and one worktree.

- [ ] Click the count of commits behind on a branch that is not checked out, with a mouse and with a tap on the trackpad: the branch moves, the row is not selected, and nothing is checked out. A double-click pulls once.
- [ ] Right-click such a branch, with a two-finger click and with Ctrl+click: Check out and pull, Pull and Push are there, and Pull moves only that branch.
- [ ] The menu beside Pull opens and closes with the mouse and the keyboard. Update all branches shows its progress, and a notice names each branch that it left out.
- [ ] Pull a branch that another worktree has open in a tab: its files change, and that tab shows the new commit when you go to it.
- [ ] Push a branch that is not checked out to a remote that needs a sign-in: the system's sign-in works as for the checked-out branch.

## Rename tabs (step 8i)

Items for [`rename-tabs`](../../openspec/changes/archive/2026-12-24-rename-tabs/proposal.md). Use a throwaway repository with one worktree, and a second repository.

- [ ] Rename a worktree tab, a group and a single tab from their menus, also opened with a two-finger click: the field has the old name selected, Enter keeps the new name, Escape keeps the old one. The names are there after a restart.
- [ ] Type a name with an accent through the press-and-hold popup and with an input method such as Pinyin: the Enter that accepts a candidate does not close the field.
- [ ] While the field is open, select text in it with the mouse: no tab is dragged.
- [ ] Click a tab in the background and right-click it at once: its menu stays open.

## Explain merge and rebase (step 8j)

Items for [`explain-merge-and-rebase`](../../openspec/changes/archive/2026-12-24-explain-merge-and-rebase/proposal.md). Use a throwaway repository with its own bare remote and two branches that have diverged.

- [ ] Drag one branch onto the other, with a mouse and with a trackpad: each entry of the menu has its picture and a sentence, sharp on a Retina screen, in light and dark, and no name is cut or lies over another.
- [ ] Open "What is the difference?" from the notice after a pull that diverged: the window opens at its top, Tab and Shift+Tab reach its buttons, and Escape closes it.
- [ ] With VoiceOver on, each choice is read with its name and its sentence, and the picture is skipped.

## Remove worktrees (step 9a)

Items for [`remove-worktrees-safely`](../../openspec/changes/archive/2026-12-24-remove-worktrees-safely/proposal.md). Use a throwaway repository with several worktrees, never one with real work.

- [ ] A worktree with a symbolic link to a folder outside it, and one to a read-only file outside it: after Remove worktree both targets are unchanged, and the file is still read-only.
- [ ] A worktree with an untracked file, a `.env` and an ignored folder: the question names all three, and Enter does not remove.
- [ ] A worktree with a file open in an editor is removed; macOS does not refuse this. A terminal that stands in the folder does not stop the removal either (known limit).
- [ ] Clean up worktrees lists the merged ones, one whose branch is gone on the remote and one whose folder was deleted, and removes the chosen ones. With the choice on, exactly the branches that the window named are deleted.
- [ ] The checkmarks and exclamation marks of the question are sharp on a Retina screen, and VoiceOver reads each line with words that say whether it is lost.
- [ ] The marks `merged` and `remote gone` are read out by VoiceOver.

## Create worktrees (step 9c)

Items for [`create-worktrees`](../../openspec/changes/archive/2026-12-25-create-worktrees/proposal.md). Use a throwaway repository with its own bare remote and a worktree that has a symbolic link to a folder outside it.

- [ ] Command panel, New worktree, a name, Enter: the tab opens, the branch starts at the remote's newest commit, and the folder is `<Project>-worktrees/<name>`.
- [ ] Choose the offered link: the new worktree has the same symbolic link, and the target is unchanged. The next New worktree has it chosen already.
- [ ] All files shows the link with its target; Open target folder opens Finder at the target. A link to an application is refused.
- [ ] Type a folder below `/tmp`: the worktree opens as a tab, although macOS keeps that folder in another place.
- [ ] A name that differs from an existing branch only in upper and lower case is refused.
- [ ] With VoiceOver on, the window reads the name field, what the name will do, and each link with its warning.

## Keyboard (step 10a)

Items for [`operate-by-keyboard`](../../openspec/changes/archive/2026-12-29-operate-by-keyboard/proposal.md). The default keys are in the README, "Keyboard". Use a throwaway repository with its own bare remote and several changed files.

- [ ] Cmd+0 goes to the uncommitted changes; Cmd+1 to Cmd+4 go to the sidebar, the main view, the changed files and the commit message, and F6 and Shift+F6 go around them. None of these keys is taken by the system or by the window's own menu.
- [ ] Review, stage, commit and push by keys alone: the arrows show each file, Cmd+Down and Cmd+Up step through the changes with each change in the middle of the view, Space stages the file also from inside its diff, Shift+Space stages one change, Cmd+Enter commits, Cmd+G then P pushes.
- [ ] Backspace discards and asks first, naming the file. Cmd+G shows the strip of the series, and the second key works with Cmd held and with Cmd let go; Cmd+G then H makes a stash and does not hide the window.
- [ ] The keycaps on buttons, in menus, in the command panel and on the shortcuts screen (F1) show the Mac's keys with their signs, sharp on a Retina screen, in the light and the dark theme.
- [ ] Letters typed into the commit message, the filter, the search and a prompt are typed and run nothing, also with a key file that gives commands single letters.
- [ ] Next file and at once Space, as fast as the hand can: the file that is shown is staged, never the one before.
- [ ] With VoiceOver on: each button and menu entry is read with its keys by words, and the panels are named when a key goes to them.
- [ ] With a second keyboard layout chosen in the system, the keys of the key map still run their commands.

## Collapse the side panels (step 10b)

Items for [`collapse-side-panels`](../../openspec/changes/archive/2026-12-29-collapse-side-panels/proposal.md). No macOS run of Validate covered this step before its merge. Use a throwaway repository with several changed files.

- [ ] Cmd+B collapses and opens the sidebar, Cmd+Option+B the details panel, Cmd+Shift+B both. None of these keys is taken by the system or by the window's own menu, and Cmd+Option+B types no character.
- [ ] The two buttons at the right of the tab bar do the same, show the Mac's keys, and look clearly different for an open and a collapsed panel, in the light and the dark theme.
- [ ] Drag a panel's border clearly past its smallest width: the panel collapses. Drag its edge inward, or double click it: it opens at its earlier width.
- [ ] Collapse the details panel, quit and start again: it is still collapsed, and it opens at its earlier width.
- [ ] With the details panel collapsed, Cmd+3 opens it with the focus in the changed files; F6 skips a collapsed panel.
- [ ] With the sidebar collapsed the raccoon and his home are gone; they are back in the current state when it opens.
- [ ] With VoiceOver on, each button says whether its panel is open.

## Zoom into images (step 10c)

Items for [`zoom-images`](../../openspec/changes/archive/2026-12-30-zoom-images/proposal.md). Validate ran this step's tests on macOS in WebKit; that is not a trial on a real Mac. Use a throwaway repository with a changed screenshot, a new small icon and a modified picture.

- [ ] A large screenshot opens fitted. `1` shows it at its actual size, the preview says 100%, and the text in it can be read; `0` returns to the fit.
- [ ] On a Retina screen, at the actual size one pixel of the picture is one pixel of the screen, and at 400% and more the pixels are sharp squares, with no doubled or missing row while the diff view scrolls.
- [ ] Cmd with the wheel, and a pinch or two fingers on a touchpad if they zoom, keep the detail under the pointer in place. The wheel without Cmd over a fitted picture scrolls the diff view.
- [ ] `=`, `+` and `-` zoom, also with Shift and on a number pad. None of these keys is taken by the system or by the window's own menu.
- [ ] A zoomed picture moves by a drag, the wheel and the arrow keys, and stops at its edges. Left in a fitted picture goes back to the changed files.
- [ ] With Before and After, both sides show the same part at the same zoom.
- [ ] The next file opens fitted.
- [ ] With VoiceOver on, the zoom controls have names and a change of the zoom is said as its percentage.

## Keep the file list's cursor in view (step 10e)

Items for [`keep-file-cursor-in-view`](../../openspec/changes/archive/2026-12-30-keep-file-cursor-in-view/proposal.md). The step's tests passed in WebKit for Windows; that is not a trial on a real Mac. Use a throwaway repository with more changed files in nested folders than the list shows.

- [ ] After a switch from List to Tree, and after a commit message of several lines, the down arrow keeps the cursor's row inside the list at every step, and at the last file the list is scrolled to its end.
- [ ] With the cursor on the last file and its row hidden after the message box grew, the down arrow brings the row into view.
- [ ] After a key on the list and a scroll away by the touchpad, a change of the window's height leaves the list where it is; the next arrow returns to the cursor.
- [ ] Known limit to confirm: after a mouse click on Tree the chosen row can end below the edge of the list until the next key. WebKit for Windows showed 32 px.

## OpenSpec view (step 10f)

Items for [`browse-openspec-changes`](../../openspec/changes/archive/2026-12-31-browse-openspec-changes/proposal.md). The step's tests passed in WebKit for Windows; that is not a trial on a real Mac. Use a throwaway repository with an `openspec` folder that holds two changes with tasks, and a second one where git ignores the folder and a worktree holds a symbolic link to it.

- [ ] The button OpenSpec stands between Tree and All files only where the checkout has the folder. `O` shows the view, `L` shows All files and `T` switches the flat list and the tree; the buttons show these keys.
- [ ] The change of the worktree stands first and open, with its task progress. Check a task in `tasks.md` in an editor: the count changes without a reload, in the committed folder and in the ignored one.
- [ ] Behind the symbolic link: an edit of a file in the link's target shows in the view and in an open file. Rename or remove the target: the view goes away with no error, and comes back with the target.
- [ ] With the checkout opened through a path that the system resolves to another one, such as a folder below `/tmp`, the view still follows the disk.
- [ ] On a case-sensitive volume, note what the view shows for a folder `OpenSpec` and for a file `Tasks.md`. The app looks for the names in lowercase.
- [ ] A link target on a network place: note whether an edit shows at once. The known limit is that it shows when the view is entered or the window comes back to the foreground.
- [ ] Cmd+0 from the view goes to the uncommitted changes, switches the list to Tree and puts the keyboard on the first changed file.
- [ ] The icons of the specs, the archive, the other changes and the three plan files are clear in the light and the dark theme.

## Comparison with the uncommitted changes (step 10j)

Items for [`compare-with-uncommitted`](../../openspec/changes/archive/2027-01-01-compare-with-uncommitted/proposal.md). The step's tests passed in WebKit for Windows; that is not a trial on a real Mac. Use a throwaway repository with a few commits, a changed file and an untracked file.

- [ ] With a commit selected, Cmd+click on the row of the uncommitted changes compares the two, and the untracked file is in the list.
- [ ] An edit in an editor shows in the list and in the open diff without a reload.

## Ignore, the menu of the uncommitted changes and dialogs (step 10k)

Items for [`act-on-uncommitted`](../../openspec/changes/archive/2027-01-02-act-on-uncommitted/proposal.md). The step's tests passed in WebKit for Windows; that is not a trial on a real Mac. Use a throwaway repository with a changed file and a few untracked files, some of them in a folder.

- [ ] A right click and Ctrl+click on the row of the uncommitted changes open its menu, and each entry does what it says.
- [ ] "Ignore" on an untracked file, its folder and its ending adds one line to `.gitignore`, and the files leave the list.
- [ ] In the question before all untracked files are ignored, the Enter hint stays on "Ignore" while the mouse presses "Cancel" or the text, and after a release beside the button.
- [ ] Text in a dialog can be selected and copied, and Enter still acts from the button with the hint.
- [ ] A drag that starts in a dialog and ends beside it does not close the dialog. A click beside it does.
- [ ] In All files, open a folder behind a link, delete a folder inside its target in a terminal, and click the folder's row at once: the row closes. The hosted Mac check of 2027-01-02 failed here once (`worktree-creation.spec.ts`, "a link to a folder opens like a folder"): the row stayed open after the click. The cause is not known.

## Key words and key hints (step 10l)

Items for [`tidy-keys-and-selectors`](../../openspec/changes/tidy-keys-and-selectors/proposal.md). The step's tests passed in WebKit for Windows; that is not a trial on a real Mac. The words for a Mac were checked on Windows only, with a replaced platform name.

- [ ] In the empty main view, the hint on "Open repository" and its tooltip name the key as a Mac writes it, and the hint lights up while Cmd is held.
- [ ] The tooltips of the three search buttons of the graph name their keys as a Mac writes them.
- [ ] A prompt for a branch name and the window for a new worktree say "Press Tab to complete" when a completion is offered.
- [ ] The hints of Commit, Draft and Commands have the size, the color and the place that they had before.
- [ ] The keys that go to the panels still reach each panel.
- [ ] A question with a dangerous confirmation, a question with a primary one, and the rows of linked folders in the file list look as before.
