# Tasks

## 1. Shared look, graph and details panel

- [x] 1.1 Add the size properties and control mixins of design decision 1 and use them in the tab bar, sidebar, graph header, details panel, file list, both diff views and the messages of the main view. Verify with screenshots before and after in both themes at normal and minimum size, the contrast test, and the full browser suite.
- [x] 1.2 Draw merge commits with the smaller node and stashes with their icon. Browser test the merge and stash scenarios and the hover text, and check graphs with many lanes in both themes.
- [x] 1.3 Add `coAuthorsOf` with unit tests for letter case, several people, repeats, a missing email, trailers in the middle of a message and no trailer.
- [x] 1.4 Rebuild the details panel per design decision 2. Browser test every scenario of the changed requirement Selecting a commit, including the long message with an open file, and check stash, comparison and uncommitted changes in both themes.

## 2. Color themes

- [x] 2.1 Add the `lightTheme` and `darkTheme` preferences through Core, Server and the store. Test the defaults, an old file, an invalid ID, an unknown ID that is kept, and a restart with the existing preference tests.
- [x] 2.2 Use the theme list of the `shiki` package and write the mapping of design decision 8 with its contrast correction, the table of color pairs, the lane properties and the shadow (ANALYSIS-003, 004, 011). Unit test blending, derived colors, hue and lightness, and run the checks for contrast, added against removed, and complete properties over all themes of the installed package.
- [x] 2.3 Apply the chosen themes to the window before the first paint, including the empty background before the interface loads, in all three modes. Browser test the scenarios Choose for the other mode, Restart, Unknown theme and Following the system, and a theme file that fails to load.
- [x] 2.4 Highlight code with the chosen themes and recolor an open diff in place. Extend the highlighting tests with Faint comments and a theme change during highlighting, and check that Switchyard's code colors have not changed.
- [x] 2.5 Inspect the eight themes named in the design, with the graph, details, both diff views and rendered Markdown, in screenshots.

## 3. Question, command panel and context menus

- [x] 3.1 Add the overlay state and make the existing shortcuts respect it. Unit test that only one overlay is open, and browser test both scenarios of Shortcuts behind a dialog.
- [x] 3.2 Ask before closing a tab on every route. Browser test the closing scenarios, with the mouse, middle click and Ctrl+W, Cancel and Escape with an open diff, another tab, and a tab that disappears.
- [x] 3.3 Add the actions registry and the command panel with its button. Unit test matching, ranking and which actions can run. Browser test every scenario of the command panel, with 1,000 generated tags for the long list.
- [x] 3.4 Add the theme lists to the command panel and the button beside the mode switch. Browser test both scenarios of Choosing a color theme, and the list for the mode that is not in use. Also browser test that a theme change recolors an open diff and keeps its rows, folds and scroll position (from 2.4, because only this list can change the theme of a running window).
- [x] 3.5 Add the context menus per design decision 5. Browser test every scenario, each kind of item with the mouse, the graph, sidebar and file list with the keyboard, and the refused clipboard.

## 4. Mascot

- [x] 4.1 Add the calm mode preference through Core, Server and the store. Test the default, an old file, an invalid value and a restart with the existing preference tests.
- [x] 4.2 Bring the user's new pages into `docs/` per design decision 6 and redraw the mascot component from them: resting, napping, reading, searching and problem, the reactions shrug, ear perk and cap tip, the steam and the lantern left behind. Verify each pose at rest and in motion with screenshots in both Switchyard themes at both sizes, and the mascot at home on the eight themes of task 2.5, against the rules in `docs/mascot.md` and the user's pages: nothing except the magnifier crosses the face, no arm passes through an object, unique gradient IDs.
- [x] 4.3 Give the mascot its home under the sidebar list and its place in the empty main view, and remove it from the status bar and the details panel. Unit test the priority and the 400 ms delay. Browser test the scenarios of Mascot states, Mascot home, One mascot at a time and Mascot never in the way, including the minimum window and a long list of branches.
- [x] 4.4 Add the reactions and the notice of outside changes. Unit test precedence, the pauses, one reaction for a burst, one shrug for each search, notices that arrive one after another and the wait for an inactive window. Browser test their scenarios with a disposable repository that the test changes with git.
- [x] 4.5 Add the moves in steam. Unit test the order, a new target during a move and the skipped leaving, and browser test the scenarios of Moving in steam.
- [x] 4.6 Use short gestures at rest, and verify calm mode, reduced motion and the pause in the background with browser tests. Measure the processor time of the running app while the mascot rests at home and while it naps, each moving, still and absent, and the size of the startup bundle, and record them in the architecture notes.
- [x] 4.7 Use the raccoon icon for the program file, the window, the page and the top bar. Browser test the top bar and the page icon, and check the icon resource of the built program file.

## 5. Acceptance and closure

- [x] 5.1 Run the release build, format verification, and the .NET, interface and browser suites on Windows. Run the new browser tests in WebKit for Windows and record what that build cannot run. Map every scenario to evidence.
- [x] 5.2 Update `docs/architecture.md`: the color themes, the overlay, the actions registry, menus, shared styles, the mascot and the icon. Record the added size of the packaged app. Verify it against the code.
- [ ] 5.3 Package the app and check it in the real Windows window with a disposable repository: Ctrl+P does not print, a chosen theme after a restart, right click, Shift+F10, closing a tab, the mascot's poses and moves, and the icon in the title bar, the taskbar and Explorer. Record the user's trial separately.
- [ ] 5.4 After the user's approval, merge into the local `main` without a push. Update step 5 in `docs/roadmaps/v1.md` with the result, the measurements, the open macOS check and the remaining limitations, and verify its links.
- [ ] 5.5 Fix what the user's trial finds (TRIAL-002: previewing and choosing a theme of the other mode; TRIAL-003: the mascot in questions). Unit and browser test the changed scenarios of Choosing a color theme and the scenarios of Mascot in questions.
