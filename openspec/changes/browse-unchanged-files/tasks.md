# Tasks

## 1. Reading files of a version

- [ ] 1.1 Add the mapping of decision 1 and the folder listing of decision 2 in Core and its endpoint. Test with real git in temporary repositories: a commit, an old commit after a later deletion, a merge commit, a stash with untracked files, a comparison, the index, the working folder with untracked and ignored files, a symbolic link, a submodule entry, names with spaces and non-ASCII characters, a folder named like an option, a refused folder with `..`, and git's message for a missing commit.
- [ ] 1.2 Add the content reader of decision 3 and its endpoint. Test a text file of each version, Markdown, a binary file, an image, an empty file, line endings, a file over the size limit with and without force, a symbolic link that points outside the repository and is not followed, a working folder path that git does not list, and a path that resolves outside the repository.
- [ ] 1.3 Accept `all` for the file list preference. Test the default, the old values and a restart with the existing preference tests.

## 2. All files in the interface

- [ ] 2.1 Extend `listRows` and the changes store per decision 4. Unit test the merge of changes and entries, deleted and renamed files, the initial expansion, Expand all, folders being read and failed, the unstaged group without changes, and a target change during a read.
- [ ] 2.2 Add All files to the mode switch, the command panel and the context menu of the file list where the other modes are. Browser test the scenarios of All files with a disposable repository, including keyboard use, a folder with 20,000 files and a failed folder.
- [ ] 2.3 Add the unchanged view per decision 5. Browser test the scenarios of Reading an unchanged file in both themes and both layouts, including Markdown, an image, a symbolic link, the size limit, next and previous, and refresh per decision 6.

## 3. Acceptance

- [ ] 3.1 Run the release build, format verification, and the .NET, interface and browser suites on Windows, and the new browser tests in WebKit for Windows. Map every scenario to evidence. Take screenshots of All files and of an unchanged file in both themes.
- [ ] 3.2 Update `docs/architecture.md` with the two endpoints, the version mapping and the safety rules for reading the working folder. Verify it against the code.
- [ ] 3.3 After the user's approval, merge into the local `main` without a push. Update step 5a in `docs/roadmaps/v1.md` with the result and the remaining limitations, and verify its links.
