# Tasks

## 1. Icon set and rules

- [x] 1.1 Add `material-icon-theme` as an exact development dependency, copy its icons, `LICENSE` and a `NOTICE.txt` into `file-icons/` per decision 1, and add the rules script of decision 2 to the build and the development server. Verify that `npm run build` output contains 1,261 icons, `rules.json`, the license and the notice, and that the script fails on a language ID missing from the rules. Record the sizes of `rules.json`, the icons folder and the startup bundle before and after.
- [x] 1.2 Add the resolver of decision 3 and the rules service. Unit test every example of the "The icon for a name follows the icon set's rules" scenarios, compound extensions, case, folder open and closed forms, light overrides, an unknown type, a name with no extension, a dot file, and the empty result before the rules load.

## 2. Icons in the interface

- [x] 2.0 Apply the triage of milestone 1: the resolver takes the path and tries parent-folder rules (QA-001, ANALYSIS-001); the rules move into the `withFileIcons` store feature of decision 3 (ANALYSIS-002); the script checks of decision 2 and a unit test of the spec's examples against the built `rules.json` (ANALYSIS-004). Unit test each.
- [x] 2.1 Add the icon component of decision 4 and place it in the file list (List, Tree, All files, folder rows) and the diff header. Browser test the scenarios of "Icons beside file and folder names" with a disposable repository in both layouts, in light and dark mode and in one VS Code theme of each mode, including keyboard use, multiple selection, a context menu, the accessible name of a row and the row height.
- [x] 2.2 Follow the color mode per decision 5. Browser test the light variant scenario, including a preview of a theme of the other mode.
- [x] 2.3 Browser test the scenarios of "Icons load when needed": no request at startup, one request for the rules, at most one request for each icon while scrolling a 20,000-file folder of 30 types in All files, in Edge and in WebKit for Windows (ANALYSIS-003), and rules that fail to load.

## 3. Acceptance

- [x] 3.1 Run the release build, format verification, and the .NET, interface and browser suites on Windows, and the new browser tests in WebKit for Windows. Map every scenario to evidence. Take screenshots of List, Tree and All files and of the diff header, in light and dark mode.
- [x] 3.2 Update `docs/architecture.md` with the icon files, the rules script, the resolver order, the measured sizes and the known differences from VS Code (ANALYSIS-005), and verify that the Windows package contains the license and the notice. Verify the text against the code.
- [x] 3.3 After the user's approval, merge into the local `main` without a push. Update step 6a in `docs/roadmaps/v1.md` with the result and the remaining limitations, and verify its links.
