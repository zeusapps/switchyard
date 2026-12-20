# Trial script: working-tree follow-ups

This script is for your trial of the follow-ups from your step 8 trial, on Windows. Tick each box that behaves as described. For anything else, write a short note under the item or tell the PM in chat. Your feedback goes into the ledger before the merge.

Items marked **(choice N)** were decided by the PM or the developer in your place. Say whether you keep each one.

## Before you start

- **Start the app** from the main checkout with its own preferences folder:

  ```
  artifacts\switchyard-0.1.0-85672a5-win-x64\switchyard.exe --data-dir artifacts\trial-followups
  ```
- **Use a sandbox, not your real repositories.** Discard all deletes new files. In PowerShell:

  ```
  git init D:\Temp\syf-me
  cd D:\Temp\syf-me
  Set-Content notes.txt "first line"
  Set-Content readme.txt "about the sandbox"
  git add .; git commit -m "Start"
  ```

  Open `D:\Temp\syf-me` in the app. Delete the folder when you are done.
- **A real draft sends the sandbox's changes** to the AI client's provider, as commit message drafts already do. Only the trial files above are in it.

## 1. Discard all

Make changes first, in PowerShell in `D:\Temp\syf-me`:

```
Add-Content notes.txt "second line"
Add-Content readme.txt "more about it"
git add readme.txt
Add-Content readme.txt "and a last line, not staged"
New-Item -ItemType Directory new | Out-Null; Set-Content new\fresh.txt "a new file"
```

- [ ] **1.1** The Unstaged group's header has a Discard all button next to Stage all. When you scroll a long list, the pinned header has it too.
- [ ] **1.2** Click Discard all. A question asks first and lists the files, with the new files that will be deleted first **(choice 1)**. Press Escape: nothing changes.
- [ ] **1.3** Click Discard all again and confirm. `notes.txt` is back to one line, `new\fresh.txt` is gone, and `readme.txt` keeps its staged line ("more about it") in the Staged group; only its unstaged last line is gone.
- [ ] **1.4** Open the command panel (Ctrl+P) while there are unstaged changes: "Discard all" is offered and asks the same question.

## 2. A stash message drafted by AI

Make changes again: `Add-Content notes.txt "a change to stash"` and `Set-Content todo.txt "a new file to stash"`.

- [ ] **2.1** Open Stash with a message (the arrow next to Stash, or "Stash changes with a message" in the command panel). The dialog has a Draft button.
- [ ] **2.2** Click Draft. The button turns into "Cancel draft" **(choice 2)**, a line says which client is drafting, and the raccoon walks into the dialog and thinks.
- [ ] **2.3** After a few seconds the message box holds one short line that describes both the change to `notes.txt` and the new `todo.txt`. You can edit it, then Stash. The stash appears in the sidebar with that message.
- [ ] **2.4** Pop the stash, open the dialog again, type something in the message box, then click Draft: it asks before replacing what you typed.
- [ ] **2.5** Click Draft and then Cancel draft: the draft stops and the message box is left as it was. Closing the dialog during a draft also stops it.
- [ ] **2.6** Switch the client in the commit box's draft settings (the small gear next to Draft) from Claude Code to Codex, or the other way round, and draft a stash message again. It works the same way.
- [ ] **2.7** Your repository is not changed by a draft: before you stash, the changed files are the same as before you clicked Draft.

## 3. One draft at a time in a tab

- [ ] **3.1** Stage a file, write nothing in the commit box and click its Draft. While it runs, open Stash with a message: Draft is greyed out with "A commit message draft is running in this tab." The raccoon does not come into the dialog.
- [ ] **3.2** The other way round: start a stash draft, then look at the commit box behind the dialog. Its Draft is greyed out with "A stash message draft is running in this tab." **(choice 3)**: this reason is shown even when another reason, such as nothing staged, would also apply.
- [ ] **3.3** When the first draft ends, the other Draft is available again without reopening anything.

## 4. The commit box in a narrow panel

- [ ] **4.1** Drag the details panel's edge to make it as narrow as it goes. Draft, Commit, Cancel, Amend and the settings button all stay inside the commit box; nothing is cut off. The key hints (such as Ctrl+Enter) hide when the box is narrow.
- [ ] **4.2** The same in the dark theme, and with a long commit message typed in.

## Choices made in your place

1. Discard all's list shows new files first, so the files that will be deleted are always visible.
2. The running draft's button reads "Cancel draft", because the dialog has its own Cancel.
3. While one draft runs, the other Draft names it as the reason, even when another reason would also apply.
4. A stash draft gives the AI at most the first 1,000 new files; with more, the draft says it saw only part of the changes.
5. The time limit for a draft covers reading the changes as well as the client. In a rare case where both are slow, a draft can take up to twice the limit before it stops.

## Not verified

- macOS. The items for a real Mac are in `docs/roadmaps/macos-checklist.md` under "Working tree follow-ups".
