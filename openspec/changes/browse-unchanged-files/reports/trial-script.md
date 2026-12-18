# Trial script: step 5a, unchanged files

This script is for the user's trial of step 5a on Windows. The build also carries the finished step 5 with the two changes you asked for in its trial. Tick each box that behaves as described. For anything else, write a short note under the item, or tell the PM in chat. Your feedback goes into the ledger.

Items marked **(choice N)** were decided by the PM in your place during the night. Say whether you keep each one.

## Before you start

- **Start the app** with `artifacts\trial-step5a\Start-Switchyard.cmd` in the main checkout. It uses its own preferences folder, `artifacts\trial-step5a\data`.
- **Your repositories are safe.** Step 5a only reads a repository, so you can open your own.
- **Make a sandbox** for the checks that change files:

  ```
  git clone D:\Code\ZeusApps.Git D:\Temp\sy-trial-5a
  ```

  Delete `D:\Temp\sy-trial-5a` when you are done.

## 1. Step 5's two changes

- [ ] **1.1** In dark mode, open the theme list and move into the light themes. Each previews in the window, in light colors. Press Enter on one: the app switches to light mode with that theme.
- [ ] **1.2** Do the same from light mode into a dark theme, and once with the mode switch on system.
- [ ] **1.3** Preview a theme of the other mode, then press Escape, click outside, or press Ctrl+P. Each time the theme and the mode from before come back.
- [ ] **1.4** While previewing, the mode switch and the Current mark in the list still show your saved choice until you press Enter **(the PM kept this; say if it confuses you)**.
- [ ] **1.5** Close a tab with Ctrl+W. The question shows the raccoon beside it, and only one raccoon is visible: the rail keeps only its lantern. Cancel: he goes back to the rail. Try it also in the smallest window.

## 2. The All files mode

- [ ] **2.1** Select a commit that changed a few files. Beside List and Tree there is a third mode button, All files. Choose it: the whole folder tree of that commit appears **(choice 1)**. Switch back: List and Tree still show changed files only.
- [ ] **2.2** Close and reopen the app with the launcher. All files is still the chosen mode **(choice 1)**.
- [ ] **2.3** Folders that contain a change start expanded; others are collapsed **(choice 2)**. Open a collapsed folder: it fills in without freezing the list.
- [ ] **2.4** Expand all opens the folders with changes and the ones you already opened, and does not read the whole repository **(choice 2)**. Say whether you expected it to open everything.
- [ ] **2.5** Unchanged files are dimmed and have no badge **(choice 7)**. Changed file names are a little bolder and darker in All files than in List and Tree **(choice 9)**. Both stay easy to read in light and dark themes.
- [ ] **2.6** Open the `node_modules` or `bin` folder of a repository that has one: it is not listed, because git ignores it. The `.git` folder is never listed.
- [ ] **2.7** Find a commit that deleted a file. In All files the file stays in its folder, marked as deleted.
- [ ] **2.8** Right-click in the file list: the menu has no mode switch, as before **(choice 10)**. All files is in the mode buttons and in the command panel (Ctrl+P, type "all files").

## 3. Which version you see

- [ ] **3.1** Select an old commit, from before a file was deleted from the working folder. All files lists that file, and opening it shows that commit's version **(choice 3)**.
- [ ] **3.2** Select a stash. All files shows the files the stash saved **(choice 3)**.
- [ ] **3.3** Compare two commits. The unchanged files are those of the second one **(choice 3)**.
- [ ] **3.4** In the sandbox, change one file and stage another. Select the uncommitted changes row and choose All files:
  - the staged group lists only the staged file **(choice 4)**;
  - the unstaged group lists the whole working folder, with the changed file marked and the rest dimmed **(choice 4)**;
  - the staged file also appears dimmed in the unstaged group, because the working folder holds the same content **(choice 8)**. Say whether that reads naturally.

## 4. Reading an unchanged file

- [ ] **4.1** Open an unchanged code file. It shows read-only in one column, with syntax colors, in both the unified and the side-by-side layout **(choice 5)**.
- [ ] **4.2** Open an unchanged Markdown file. It follows your Rendered or Source choice **(choice 5)**.
- [ ] **4.3** Open a changed file and use next and previous file. They skip unchanged files **(choice 6)**. Say whether you would rather step through every file.
- [ ] **4.4** Open a very large unchanged file. It asks before showing it, as a large diff does.
- [ ] **4.5** The raccoon and the theme work in the read-only view as in a diff.

## 5. Your overall impression

- [ ] **5.1** Is All files useful for reading a change in its context? A free note is welcome.
