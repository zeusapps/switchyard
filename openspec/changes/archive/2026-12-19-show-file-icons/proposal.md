# Proposal

## Why

A list of source files is easier to scan when each file type has its own icon, as in VS Code. The user asked for this in the step 5a trial on 2026-12-18. On the same day they decided that the app bundles the whole icon set, so that it is agnostic to the stack: a Java or Python project gets its icons as well as .NET and Angular. This change is step 6a of the [version 1 roadmap](../../../docs/roadmaps/v1.md). The user asked for it to be built overnight on 2026-12-18, with the PM approving the plan.

## What Changes

- **File icons.** Every file row in the file list (List, Tree and All files) shows an icon for its file type between the status badge and the name. The icons come from Material Icon Theme (MIT), the whole set, with its rules for file names and extensions.
- **Folder icons.** Folder rows in Tree and All files show Material's folder icons, closed or open as the folder is, with the special icons for folders such as `src`, `test` or `docs`.
- **The diff header** shows the icon of the open file before its path.
- **Light and dark.** In light mode the icons that have a light variant use it.
- **Loaded when needed.** The rules load when the first icon is needed, and each icon loads only when a file of that type is on screen. Startup is not slower, and the app folder grows by the size of the set.
- The license text of the icon set ships with the app.

## Non-goals

- Other icon sets (Seti, VS Code's default), a choice between sets, or a setting to turn icons off.
- The user's own file associations, and file type detection by content.
- Icons in the commit graph, the sidebar, the command panel or the tab titles.
- Product icons (the app's own buttons) and the mascot.
- Later steps: writing (step 7 onwards) is unaffected.

## Capabilities

### New Capabilities

- `file-icons`: which icon a file or folder shows, where icons appear, light variants, and how they load.

### Modified Capabilities

None. The file list and the diff header keep their requirements; the icon is added beside them.

## Impact

- Interface: a new development dependency `material-icon-theme`, pinned to an exact version. A build step copies its icons, a compact form of its rules and its license into the interface output. A small resolver and an icon element are used by the file list and the diff header.
- Server: none, beyond serving the new static files like the other assets.
- The packaged app grows by about 3.3 MB of icons on disk and a compact rules file. The startup bundle stays the same.
- No access to a repository, no network access and no new runtime dependency.
