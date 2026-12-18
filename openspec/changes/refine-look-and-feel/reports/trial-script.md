# Trial script: step 5, look and feel

This script is for the user's trial of step 5 on Windows. Tick each box that behaves as described. For anything else, write a short note under the item, or tell the PM in chat. Your feedback goes into the ledger. A fix waits until you have finished the trial, unless something blocks you.

## Before you start

- **Start the app** with `artifacts\trial-step5\Start-Switchyard.cmd` in the main checkout. It runs the step 5 build with its own preferences folder, `artifacts\trial-step5\data`, so your usual preferences are not touched. Always start it this way, because the restart checks need the same folder.
- **Your repositories are safe.** Step 5 never writes to a repository, so you can open your own.
- **Make a sandbox.** Some checks change files or remove a folder. Do those in a local clone, which takes a few seconds and does not contact any server:

  ```
  git clone D:\Code\ZeusApps.Git D:\Temp\sy-trial
  ```

  Delete `D:\Temp\sy-trial` when you are done.

## 1. First look

- [ ] **1.1** The app opens with no repository. The raccoon naps in the middle, above the message and the Open button. In the bottom left corner, only its lantern stands on the rail.
- [ ] **1.2** Open `D:\Temp\sy-trial`.
  - The graph appears at once.
  - The raccoon leaves the middle in a puff of steam and arrives in steam on the rail in the bottom left corner.
  - At no moment are two raccoons visible.
- [ ] **1.3** The raccoon icon is beside the name Switchyard in the top bar, in the window's title bar, on the taskbar and in Alt+Tab.
- [ ] **1.4** Look at the graph:
  - Branches run side by side.
  - Merge nodes are smaller.
  - Labels are styled differently for local branches, remote branches and tags, and the checked-out branch is marked.
  - A row with a long message shows the start of the body in a dimmer style after the subject.
- [ ] **1.5** Click a commit. The details panel shows a short summary with the details collapsed. Expand the details: the whole message is reachable, and the window itself does not scroll.
- [ ] **1.6** Find a commit with `Co-Authored-By` lines, which the commits made by Claude have. Each co-author has one badge, and hovering it shows their email.
- [ ] **1.7** Your overall impression of the look: spacing, controls and the details panel. A free note is welcome.

## 2. Color themes

- [ ] **2.1** Use the mode switch in the top bar for system, light and dark. In system mode, the app follows Windows when you switch Windows between light and dark, without a restart.
- [ ] **2.2** Click the palette button beside the mode switch. The theme in use is marked and in view.
- [ ] **2.3** Move through the list with the arrow keys. Each theme previews over the whole window, including an open diff, and your place in the diff does not move. Press Escape: the earlier theme comes back.
- [ ] **2.4** Choose One Dark Pro for dark, and one theme for light. Restart with the launcher. The window shows the chosen theme from the first moment, with no flash of other colors.
- [ ] **2.5** In light mode, choose a theme for dark. The window stays light. Switch to dark: the chosen dark theme appears.
- [ ] **2.6** Open a diff with comments in two or three themes. Comments are readable and still look different from ordinary code. Added and removed lines are easy to tell apart.

## 3. Command panel

- [ ] **3.1** Click the graph, then press **Ctrl+P**. The panel opens with the cursor in it, and nothing prints. Press Escape: the graph has the focus again, with the same selection and scroll position.
- [ ] **3.2** Type part of a branch name and press Enter. The panel closes and that branch's commit is selected and in view.
- [ ] **3.3** Type `dark` and press Enter on the dark mode entry. The app switches to dark.
- [ ] **3.4** Press the up and down arrows. The marked entry moves and stays in view, and the cursor stays in the text box.
- [ ] **3.5** Type something that matches nothing. The panel still offers to find commits with that text. Choose it: the graph shows the search with its first match selected.
- [ ] **3.6** Open a file's diff, press Ctrl+P, then Escape once. Only the panel closes; the diff stays open.
- [ ] **3.7** Close all tabs and press Ctrl+P. It offers opening a repository, changing the mode and choosing a theme.

## 4. Context menus

- [ ] **4.1** Select one commit, then right-click another and choose Copy hash. Paste it somewhere: it is the hash of the right-clicked commit, and the first commit is still selected.
- [ ] **4.2** Right-click a commit and choose to compare it with the selected one. The comparison starts, as with Ctrl+click. On the selected commit itself, the compare action is disabled.
- [ ] **4.3** Right-click a branch, a tag and a stash in the sidebar. Each offers Show in graph, Copy name and Compare. To make a stash in the sandbox, edit any file there and run `git -C D:\Temp\sy-trial stash`.
- [ ] **4.4** Right-click a file in a file list, a repository tab and the raccoon. The file offers Open changes, Copy path and Copy name. The tab offers Close and Copy path. The raccoon offers Calm mode.
- [ ] **4.5** Click a file in a file list so that it has the keyboard focus. Press **Shift+F10**, or the menu key if your keyboard has one. The menu opens next to the file. Choose with the arrows and press Enter: the action runs, and the file list has the focus again.
- [ ] **4.6** Right-click an empty area: no menu appears. Right-click in the search box: the usual menu with Paste appears. Select text in a diff and right-click it: the usual menu with Copy appears.
- [ ] **4.7** Missing worktree:
  1. Run `git -C D:\Temp\sy-trial worktree add D:\Temp\sy-trial-wt`.
  2. Wait for the worktree to appear in the sidebar.
  3. Delete the folder `D:\Temp\sy-trial-wt` in Explorer.
  4. Right-click the worktree in the sidebar.

  The menu offers Copy path and does not offer Open.

## 5. Tabs

- [ ] **5.1** Open two or three repositories. Ctrl+Tab and Ctrl+Shift+Tab move between them, and the sidebar, graph and details follow.
- [ ] **5.2** Close a tab in each way: its close button, a **middle click**, its menu, the command panel and **Ctrl+W**. Each way asks first, and the question names the tab.
- [ ] **5.3** In the question, press Escape or choose Cancel. The tab stays, and the selection, the open file, the scroll position and the focus are as before.
- [ ] **5.4** While the question is open:
  - Ctrl+W, Ctrl+Tab and Ctrl+F do nothing behind it.
  - **Tab and Shift+Tab** move only between the question's buttons.
- [ ] **5.5** Close a tab that is not active. The question names that tab, and the active tab stays.
- [ ] **5.6** Drag a tab to another place, and use Ctrl+Shift+Page Up and Page Down. Restart: the order is kept.
- [ ] **5.7** Open `D:\Code\ZeusApps.Git` and `D:\Temp\sy-trial`. Then open the worktree `D:\Code\ZeusApps.Git.5a` and any other folder with the same name as an open one. Tabs with the same folder name show their parent folder.

## 6. The raccoon

- [ ] **6.1** At rest in the corner, it blinks now and then and moves in short gestures with still pauses. Its feet touch the rail.
- [ ] **6.2** Make the sidebar wider and narrower. The raccoon keeps its size and its corner, and the rail follows the width.
- [ ] **6.3** In a repository with many branches and tags, scroll the sidebar to the end. The last entry is fully visible above the raccoon's strip.
- [ ] **6.4** Click the raccoon three times quickly. It tips its cap once. The selection, the search and the focus are as before.
- [ ] **6.5** Search for text no commit contains (Ctrl+F) and stop typing. After a moment it shrugs once, and the search says nothing was found. While you keep typing, it does not shrug.
- [ ] **6.6** Outside changes, with the sandbox open and active:
  1. In a terminal, edit five files in `D:\Temp\sy-trial`, then go back to the app.
     - The status bar says the repository was changed outside Switchyard and that five files have uncommitted changes.
     - The raccoon's ear perks up once.
     - The notice goes away after 10 seconds.
  2. Commit them in the terminal, then go back.
     - The notice says the history changed.
     - It does not mention zero files.
- [ ] **6.7** Switch to another program for a while. The raccoon is still while the app is in the background and moves again when you return.
- [ ] **6.8** Rename `D:\Temp\sy-trial` while its tab is open. The raccoon holds a red signal in the corner, and the main view shows the message and its button. Rename the folder back afterwards.
- [ ] **6.9** Close the last tab. The raccoon leaves the corner in steam and naps in the middle, with the lantern left on the rail.
- [ ] **6.10** Turn on Calm mode from the raccoon's menu or the command panel. Poses change without motion, and moves have no steam. Restart: Calm mode is still on.
- [ ] **6.11** Is the raccoon ever in the way, does it cover text, or does it feel too busy? A free note is welcome.

## 7. Window

- [ ] **7.1** Make the window as small as it goes. Every control stays reachable, and no text covers other text.
- [ ] **7.2** Resize the sidebar and details panel, move and resize the window, then restart. Everything is as you left it.

## After the trial

Tell the PM which items failed or felt wrong, in any form. When you are happy, say so. Step 5 is then merged into your local `main`, without a push, and step 5a's trial comes next.
