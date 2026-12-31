# Tasks

## 1. The release without the macOS job

- [x] 1.1 Give the macOS job of `.github/workflows/validate.yml` a condition that skips it for a version tag (D1), with a comment that says why. Verify against GitHub's documentation that a skipped job does not fail a called workflow and that the context names the tag there, and name the pages in the handoff. Verify that the file still parses as YAML.
- [x] 1.2 Update `docs/releases.md`: the step of the checklist that waits for Validate, and the sentence on what a release waits for. Update `README.md` only where a sentence becomes untrue. Verify by a search that no document still says that a release waits for macOS.
- [x] 1.3 Give the `publish` job of `.github/workflows/release.yml` a condition that lets it start when the called Validate succeeded with its macOS job skipped, and that keeps it from starting when Validate failed or the run was cancelled (D1), with a comment that says why. Change nothing else of the job. Verify that the file still parses as YAML, and by the text of the condition that only a success of the call lets the job start.
- [x] 1.4 In the part "Continuous integration" of `docs/development.md`, say that the call from `release.yml` for a version tag runs the Windows job only. Verify by the text that no sentence of the part says or implies that a tag also runs the macOS job.

## 2. Records

- [x] 2.1 Update the status of step 10g in `docs/roadmaps/v1.md`, with its completion note; verify that the row links the change.
