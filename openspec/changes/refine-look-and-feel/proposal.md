# Proposal

## Why

The reading views work, but they were built one at a time and look like it. The details panel reads as one block, actions are scattered over small buttons, and the browser's own menu shows through. Step 5 of the [version 1 roadmap](../../../docs/roadmaps/v1.md) makes the app pleasant to use every day before the writing steps add more controls. It also introduces the mascot that the user designed.

## What Changes

- **Details panel.** Clear headings, spacing and emphasis for the message, people, parents and files. Show the short hash with its copy button, name the author and committer once when they are the same person, and show co-authors as labeled badges.
- **One look.** Buttons, headings, text sizes and spacing follow one small set of styles in all reading views.
- **VS Code color themes.** Choose one theme for light and one for dark from the 65 that the code highlighter already contains, for the whole window, with a live preview. Today's colors stay as the Switchyard theme and the default.
- **Graph.** Merge commits get a smaller node and stashes an icon of their own.
- **Command panel.** Ctrl+P (Cmd+P on macOS), or a button in the top bar, opens one box to run an action, jump to a branch, tag, stash, worktree or open tab, or find commits.
- **Context menus.** A right click offers actions for the item under the pointer. The browser's menu remains only for text fields and selected text.
- **Closing a tab asks first.** The question names the tab. This also covers the middle click and Ctrl+W.
- **Mascot.** The raccoon switchman lives in the bottom left corner of the window, on a track under the sidebar. He swings a lantern during long reads and holds a red signal during problems. With no repository open he naps in the main view, and he travels between the two places in a puff of steam. It looks through a magnifier during a search, shrugs when nothing is found, perks an ear when something outside the app changes the repository, and tips its cap on a click. Calm mode keeps it still.
- **App icon.** The raccoon is the icon of the program, the window, the taskbar and the page, and stands beside the name in the top bar.
- **Notice of outside changes.** The status bar says when an agent, editor or terminal has changed the open repository, and what changed.

## Non-goals

- Mascot states for operations that do not exist yet: commit drafts (step 7), push and pull (step 8), merges and conflicts (step 10) and sending comments (step 12). Final art in Rive is out of scope too, and so are walking along the track and hopping between places. The icon of the macOS app bundle comes with the bundle (step 13).
- AI review and AI explanations, which the mascot research mentions and no roadmap step contains.
- Browsing unchanged files (step 5a), staging and commits (step 6), grouped worktree tabs (step 9), and menu actions that change a repository.
- A settings page and configurable shortcuts.
- Themes from the Visual Studio Marketplace, theme files chosen by the user, a theme editor, and fonts or icons from themes.

## Capabilities

### New Capabilities

- `mascot`: where the mascot appears, what each state means, and the rules that keep it from getting in the way.
- `command-panel`: finding and running actions, jumping to places and starting a commit search from one box.
- `context-menus`: the actions offered for the item under the pointer or the keyboard focus.

### Modified Capabilities

- `app-shell`: color themes for light and dark, the app icon, consistent controls across the reading views, and shortcuts that wait while a dialog, menu or the command panel is open.
- `repository-tabs`: closing a tab asks for confirmation.
- `code-diff-view`: highlighted code follows the chosen color theme.
- `commit-graph`: nodes of merges and stashes, and the content of the commit details.

## Impact

Mostly the Angular interface: the layout components, shared styles, and the store. Three new preferences, calm mode and the themes for light and dark, pass through Core and Server like the existing ones. `@angular/cdk`, already in use, supplies the menu behavior. The themes come with the installed highlighter (`@shikijs/themes`, about 1.5 MB in separate files that load only when used) and add to the size of the app. No new dependency, no new repository endpoint and no write to a repository.
