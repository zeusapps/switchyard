# Tasks

## 1. Shared look, graph and details panel

- [ ] 1.1 Add the size properties and control mixins of design decision 1 and use them in the tab bar, sidebar, graph header, details panel, file list, both diff views and the messages of the main view. Verify with screenshots before and after in both themes at normal and minimum size, the contrast test, and the full browser suite.
- [ ] 1.2 Draw merge commits with the smaller node and stashes with their icon. Browser test the merge and stash scenarios and the hover text, and check graphs with many lanes in both themes.
- [ ] 1.3 Add `coAuthorsOf` with unit tests for letter case, several people, repeats, a missing email, trailers in the middle of a message and no trailer.
- [ ] 1.4 Rebuild the details panel per design decision 2. Browser test every scenario of the changed requirement Selecting a commit, including the long message with an open file, and check stash, comparison and uncommitted changes in both themes.

## 2. Question, command panel and context menus

- [ ] 2.1 Add the overlay state and make the existing shortcuts respect it. Unit test that only one overlay is open, and browser test both scenarios of Shortcuts behind a dialog.
- [ ] 2.2 Ask before closing a tab on every route. Browser test the closing scenarios, with the mouse, middle click and Ctrl+W, Cancel and Escape with an open diff, another tab, and a tab that disappears.
- [ ] 2.3 Add the actions registry and the command panel with its button. Unit test matching, ranking and which actions can run. Browser test every scenario of the command panel, with 1,000 generated tags for the long list.
- [ ] 2.4 Add the context menus per design decision 5. Browser test every scenario, each kind of item with the mouse, the graph, sidebar and file list with the keyboard, and the refused clipboard.

## 3. Mascot

- [ ] 3.1 Add the calm mode preference through Core, Server and the store. Test the default, an old file, an invalid value and a restart with the existing preference tests.
- [ ] 3.2 Add the mascot component with the poses resting, napping, reading, searching and problem and the reactions shrug, ear perk and cap tip in three sizes. Verify each pose at rest and in motion with screenshots in both themes against the rules in `docs/mascot.md`: nothing except the magnifier crosses the face, no arm passes through an object, unique gradient IDs.
- [ ] 3.3 Derive the pose and its place from the store and put the mascot into the main view, details panel and status bar. Unit test the priority, the 400 ms delay and the single visible mascot. Browser test every scenario of the mascot capability, including the minimum window.
- [ ] 3.4 Add the reactions and the notice of outside changes. Unit test precedence, the pauses, one reaction for a burst and the wait for an inactive window. Browser test their scenarios with a disposable repository that the test changes with git.
- [ ] 3.5 Verify calm mode, reduced motion and the pause in the background with browser tests. Measure the processor time of the running app at rest with the mascot moving, still and absent, and the size of the startup bundle, and record them in the architecture notes.

## 4. Acceptance and closure

- [ ] 4.1 Run the release build, format verification, and the .NET, interface and browser suites on Windows. Run the new browser tests in WebKit for Windows and record what that build cannot run. Map every scenario to evidence.
- [ ] 4.2 Update `docs/architecture.md`: the overlay, the actions registry, menus, shared styles and the mascot. Verify it against the code.
- [ ] 4.3 Package the app and check it in the real Windows window with a disposable repository: Ctrl+P does not print, right click, Shift+F10, closing a tab, and the mascot's poses. Record the user's trial separately.
- [ ] 4.4 After the user's approval, merge into the local `main` without a push. Update step 5 in `docs/roadmaps/v1.md` with the result, the measurements, the open macOS check and the remaining limitations, and verify its links.
