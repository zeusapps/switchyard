# Probes in a disposable copy

The copy had no `.git`. The probe specs are not part of the repository. Windows.

## `iconsLoaded` (file-icons.spec.ts)

The list was read when `iconsLoaded` returned and again 1.5 s later, in the big-folder test. Edge at normal speed and at slowdown 6 gave the same result.

| Step | When `iconsLoaded` returned |
| --- | --- |
| List, Tree | the rows of the new mode (no change later) |
| All files, in the mode loop | only 2 images, the note "Reading the folder"; 38 images and the file rows later |
| final read | the rows of the new place (no change later) |

## Stale diff test (markdown-diff-view.spec.ts)

`AbortController.prototype.abort` was replaced by an empty function, to act as a product that does not give the old request up. The test with the new wait and the test with the old 1.1 s pause both passed. In both, the view of `middle.ts` showed "Preparing Markdown preview" and not its lines. So neither version catches this fault.

## Sidebar state (BUILD-002)

In Edge and in WebKit for Windows: a click that collapses a section was saved and kept after a reload, with 0 and with 3000 folders already stored. A `keepalive` PUT with a 70 kB body was refused with `TypeError` in both engines.
