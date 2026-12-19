# Proposal

## Why

The reviews of steps 6 and 6a found two small defects that are older than those steps. In the command panel, a branch name typed before the repository's branches have loaded leaves the mark on the commit search entry, so Enter searches commits instead of jumping to the branch. In All files, a folder the user opened shows as open but empty after a switch to List or Tree and back, and the first click only closes it. The user made both of them step 6b of the [roadmap](../../../docs/roadmaps/v1.md) on 2026-12-19, after step 6a.

## What Changes

- Command panel: the first entry stays marked until the user moves the mark, so entries that arrive while the user types are ranked in and Enter takes the best match. A mark the user moved still stays on its entry when a repository refresh changes the list, as today.
- All files: when the user returns to All files, the folders the user had expanded are read again with the root and the changed folders, so every folder shown expanded shows its contents.
- A regression test for each defect, unit and browser.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `command-panel`: Finding an entry gains the rule for a mark the user has not moved, with scenarios for branches that arrive after typing and for a moved mark during a refresh.
- `changed-files`: All files gains the rule that every folder shown expanded shows its contents, with a scenario for returning from List or Tree.

## Non-goals

- Commit message drafts (step 7), branch and remote operations (step 8), worktrees (step 9), drag and drop (step 10) and the key map (step 10a).
- Other known limitations of All files (next and previous file skip unchanged files; Expand all opens only folders already read or with changes).
- Speeding up the browser suite, which is a separate investigation.

## Impact

- `ui/src/app/layout/command-panel/command-panel.ts` (the `marked` linked signal) and its unit tests.
- `ui/src/app/state/with-changes.ts` (`syncFolders`, `forgetFolders`) and `ui/src/app/state/app.store.ts` (the switch between modes), with their unit tests.
- `ui/e2e/overlays.spec.ts` (the wait added for this race in step 6 can go) and `ui/e2e/all-files.spec.ts`.
- No server change.
