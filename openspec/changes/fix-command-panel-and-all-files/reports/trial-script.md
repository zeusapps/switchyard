# Trial script: step 6b, two small fixes

Start the app with `artifacts\trial-step6b\Start-Switchyard.cmd` in the main checkout. It has its own preferences folder. You only look and type; no repository is changed.

- [ ] **1. Command panel.** Open a repository with several branches, press Ctrl+P at once, type part of a branch name before the list settles, and press Enter. The app jumps to that branch; it does not search commits. Then type again, move the mark with the arrow keys or the mouse, and check it stays on your choice.
- [ ] **2. All files.** Select a commit, choose All files, open a folder without changes, switch to List and back to All files. The folder is still open and shows its files, and one click closes it.

Known: in WebKit (the engine on a Mac) a single tiny mouse nudge marks an entry only on the second movement. Hovering on a real Mac goes to the friend's checklist.
