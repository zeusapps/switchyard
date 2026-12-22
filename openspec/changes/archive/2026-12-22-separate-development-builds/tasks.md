# Tasks

## 1. Development builds beside the installed app

- [x] 1.1 Mark a release at build time and derive the kind of the running copy (design decisions 1 and 2). Verify with tests for the four cases: marked and installed, marked but not installed, installed but not marked, trial feed; and by publishing twice into one output folder with the property switched, checking the metadata and the program file's icon each time
- [x] 1.2 Give development builds their own default data folder on Windows and macOS. Verify with tests of the default path for each kind and system, and of a chosen folder taking its place
- [x] 1.3 Limit update checks and the Start menu shortcut by kind, and keep the start marker for every packaged version. Verify with tests that a development package starts no check and adds no shortcut without `--start-menu`, and that the existing trial-feed and launcher tests pass
- [x] 1.4 Draw the badged icons and use them in the window, the program files, the Dock and the Mac bundle script. Verify that the `.ico` holds the six sizes, and deliver a picture of all sizes on a light and a dark background
- [x] 1.5 Use the marked title in the window and the page, and show "development build" with a corrected hover text for every development build. Verify with a server test of `/api/info` and the browser spec `ui/e2e/release-status.spec.ts`
- [x] 1.6 Pass the mark from `package.ps1` and check the kind in `smoke-package.ps1` (design decision 5). Verify that the smoke test passes for an `-AllowDirty` package when a development build is expected, and fails for it when a release is expected
- [x] 1.7 Update `docs/installation.md` ("Your data"), `docs/development.md`, `docs/architecture.md` (the kinds, the data folder, the icon) and `docs/roadmaps/macos-checklist.md` (title, Dock and bundle icon, data folder). Verify that no document still says that a development build shares the installed app's folder
- [x] 1.8 Keep the window library from giving a development build a taskbar identity from its title and from writing to the Start menu (design decision 6). Verify in a real window that the taskbar button has the badge while a shortcut named "Switchyard (development build)" exists, and that the Start menu folder is unchanged by the start

## 2. Acceptance

- [x] 2.1 QA and code analysis of the finished change, with every scenario mapped to evidence. Include a manual trial in the real window on Windows: a development build and a package started as a release side by side, each with a disposable `--data-dir`, with both taskbar buttons compared. The default folders are checked by tests only, never by a start on the user's machine
- [x] 2.2 Prepare the trial package, the icon pictures and the trial script for the user. Verify that the script covers the scenarios and the choices made in the user's place
- [x] 2.3 Update the status of step 8e in `docs/roadmaps/v1.md` and add its completion note with the deferred findings
