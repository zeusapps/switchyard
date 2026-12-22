# Proposal

Roadmap step 8c, `readme-screenshots`, in [docs/roadmaps/v1.md](../../../docs/roadmaps/v1.md).

## Why

The repository is public, and the README shows no picture of the app. A visitor cannot see what Switchyard looks like before building it. The user asked for pictures of the main views on 2026-12-21, right after the first release, and approved building them overnight on 2026-12-21.

## What Changes

- A capture spec that builds a demo repository with a script, opens it in the app, and saves pictures of the main views in light and dark. It writes nothing unless a folder is named, as the existing review-picture specs do.
- A script that builds the app and runs the capture into the README's picture folder, so that the pictures can be taken again after a change of the look.
- Pictures in `docs/images/readme/`: the graph with the details panel, a code diff, a rendered Markdown diff, and staging with the commit box, each in light and dark.
- A README section that shows each picture in the reader's color scheme. The README's description is reviewed and updated where needed, and its out-of-date Status section is brought up to the current steps.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The app's behavior does not change. This change adds documentation and a capture script only, so it sets `skip_specs: true`.

## Impact

- `ui/e2e/readme-screenshots.spec.ts` (new), its helpers in `ui/e2e/repository.ts` if the demo repository needs more content.
- `scripts/readme-screenshots.ps1` (new), `docs/images/readme/` (new), `README.md`, `docs/development.md`.

## Non-goals

- Pictures taken on a Mac, and the macOS window frame: step 13 and milestone C.
- An animated picture or video of the mascot or of drag and drop.
- The macOS browser tests (step 8b), separate development builds (step 8e), and reliable browser tests (step 8d).
