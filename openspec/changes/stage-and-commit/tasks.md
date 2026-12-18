# Tasks

## 1. Writing in Core and Server

- [x] 1.1 Add the write queue and the refresh after a write (decision 1), including that own writes are not announced as outside changes. Test with real git: three writes in a row keep their order, a watcher refresh during a write, and the notice flag.
- [x] 1.2 Add stage, unstage and discard for files (decisions 2 and 3) and their endpoints. Test with real git in temporary repositories: modified, added, deleted, renamed and untracked files, names with spaces and non-ASCII characters, a path like an option, a refused `..` path, a repository without commits, an untracked symbolic link that points outside the repository (only the link is removed), an ignored file that is refused, and git's message when `index.lock` exists.
- [x] 1.3 Add hunks and lines (decision 4). Test: one hunk of two, chosen lines of a replacement, unstage of one line, discard of two lines, the guard when the file changed, CRLF, no final newline, mixed endings, non-ASCII content, and a file that is new in the index, with only additions.
- [x] 1.4 Add commit and amend (decision 5). Test: commit, the message on standard input with quotes, a leading dash, paragraphs and non-ASCII text, a failing pre-commit hook, a missing author identity in an isolated configuration, amend with and without staged changes, the pushed check against a local bare remote, the refusals during a merge and before the first commit, and the prepared merge message.

## 2. Interface

- [x] 2.1 Add the file actions to the working tree entries, the context menu and the command panel, with the confirmation for discard (decision 6). Unit test the store's write methods and failure messages; browser test the scenarios of Staging files and Discarding changes with a disposable repository, by mouse and keyboard.
- [x] 2.2 Add hunk and line choice and actions to the source view in both layouts, and the reasons when they are unavailable. Browser test the scenarios of Staging hunks and lines.
- [x] 2.3 Add the commit box, commit and amend. Browser test the scenarios of the commit capability, including Ctrl+Enter and the pushed confirmation against a local bare remote.
- [x] 2.4 Browser test One write at a time: quick clicks, the index lock, the absent notice for own writes, and an outside change during a write.

## 3. Acceptance

- [x] 3.1 Run the release build, format verification, and the .NET, interface and browser suites on Windows, and the new browser tests in WebKit for Windows. Map every scenario to evidence. Take screenshots of the working tree view, line choice and the commit box in both themes.
- [x] 3.2 Update `docs/architecture.md` with the write queue, the endpoints, the patch guard and the safety rules. Verify it against the code.
- [ ] 3.3 After the user's approval, merge into the local `main` without a push. Update step 6 in `docs/roadmaps/v1.md` with the result and the remaining limitations, and verify its links.
- [x] 3.4 Fix what step 5's trial found in the diff view (TRIAL-004: scrollbar marks in every mode; TRIAL-005: the row of hidden lines and its buttons), per the code-diff-view delta. Unit and browser test its changed scenarios.
