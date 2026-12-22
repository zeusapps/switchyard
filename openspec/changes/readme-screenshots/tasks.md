# Tasks

## 1. Capture and pictures

- [x] 1.1 Write `ui/e2e/readme-screenshots.spec.ts`: it skips unless `SWITCHYARD_SCREENSHOT_DIR` is set, builds the demo repository of design decision 5 in a `Sandbox`, and saves the four views of decision 2 in light and dark at the size of decision 4, named `<view>-<scheme>.png`. Verify: a run with the variable writes exactly 8 files; a run without it skips and writes nothing.
- [x] 1.2 Write `scripts/readme-screenshots.ps1`, which builds the app (Release) and runs that spec into `docs/images/readme/`. Document it in `docs/development.md`. Verify: one run from a clean build writes the 8 pictures, and the PM looks at each.
- [x] 1.3 Check that no outside request is made during the capture, and that no picture shows a path, name or address of the user. Verify: the capture's network log, or the app's log, lists no outside host; the PM reads each picture for paths and names.

## 2. README

- [x] 2.1 Add a section near the top of `README.md` that shows each view with `<picture>` in the reader's color scheme, with one line under each. Review the opening description against what the app does now and update it where needed; rewrite the Status section to the current state of the roadmap; correct any other fact in the README that is no longer true. Verify: the README renders on GitHub's Markdown preview rules, read by the PM; every link and image path exists.
- [x] 2.2 Update the step's status in `docs/roadmaps/v1.md`. Verify: step 8c shows its status with the date.
