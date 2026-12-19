# Trial script: step 7, commit message drafts

Start the app with `artifacts\trial-step7\Start-Switchyard.cmd` in the main checkout. It has its own preferences folder. A draft sends the staged changes and the last 10 commit subjects of the repository to the chosen AI client, as if you had pasted them into it: use a repository you are happy to send. A draft never commits; you still press Commit.

- [ ] **1. A first draft.** Stage a change and press Draft. The raccoon thinks, Cancel replaces Draft, and you can keep using the app. The summary and description fill in and the raccoon holds out a ticket once.
- [ ] **2. Replace question.** Type something in the summary and press Draft. You are asked before your text is replaced; Cancel keeps it.
- [ ] **3. Cancel.** Start a draft and press Cancel. Nothing is filled in and no message appears.
- [ ] **4. The other client.** Open the dialog (the button beside Draft, or "Choose the AI client" in Ctrl+P), choose the other client, draft again.
- [ ] **5. Instructions.** In the dialog, write an instruction such as "Use the imperative mood, no emoji" and draft again.
- [ ] **6. Amend.** Tick Amend: Draft is available even with nothing staged and covers the last commit.
- [ ] **7. Keys.** In Ctrl+P, type "draft": Draft, Cancel, client and instructions entries are there.
- [ ] **8. Unavailable.** Unstage everything: Draft explains why it is off.

## Choices to review

1. Draft asks before replacing typed text.
2. With Amend ticked, the draft covers the last commit and the staged changes.
3. Instructions live in the app's settings, not in a file in the repository.
4. The client choice and instructions are a small dialog, not a settings page.
5. The raccoon holds out the drafted ticket once when a draft is ready.

Known: macOS not tried (client finding goes to the friend's checklist). Changes beyond about 100 kB in total, and lock, generated and minified files, are sent by name and line counts only.
