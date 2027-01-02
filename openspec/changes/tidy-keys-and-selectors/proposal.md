# Proposal

## Why

A review of the code on 2027-01-02 found four places where the interface breaks its own rules: texts that name a key by hand, key hints drawn by a copy of the shared hint, product code that finds its parts by test ids, and calls that guard against the partial store of a test. Each is small, and the next steps change the same files. Roadmap step 10l, [docs/roadmaps/v1.md](../../../docs/roadmaps/v1.md).

## What Changes

- A tooltip or a sentence that names a key takes its words from the key map's way of writing, as the keycaps do. Five texts change their source: the tooltips of the three buttons of the commit search, and "Press Tab to complete" in the prompt and in the window for a new worktree. One wording changes: the tooltip of "Close search" names "Esc", as its keycap does.
- Commit, Draft, Commands and Open repository show their key with the shared badge of buttons. Their look stays. The badge is hidden from screen readers, so "Open repository" in the empty main view gets the tooltip that the same button of the tab bar has.
- Product code finds its parts (the panels, the notices, the lists and the fields) by an attribute of its own. Test ids are for tests only. The check that runs before the unit tests fails when product code selects by a test id.
- The ten optional calls that exist only for tests go: nine on the store and one on the panels service. Each spec gives the members that the code under test reads.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `keyboard-operation`: a new requirement: a text that names a key uses the words of the keycaps. It covers the new tooltip of "Open repository".

## Non-goals

- The Enter button of dialogs, the one frame for dialogs and the one name field: step 10m. The two "Press Tab to complete" lines stay two until then.
- The split of the diff view's file: step 10n.
- New commands, keys for the actions that have none, and hints for the keys of the panels: step 10o.
- The reads of git's status: step 10p. The mascot's reactions: step 10q.
- Keycaps on the buttons of the commit search. Their keys stay in the tooltips.
- A shared fake store for the specs.

## Impact

- `ui/src/app/layout/`: the templates and the keyboard code of the graph, the overlays, the details panel, the tab bar, the main view, the diff view, the sidebar and the file lists; `ui/scripts/check-boundaries.mjs`; the unit specs; a browser spec only where it finds a hint by a test id; `docs/architecture.md`.
- No change of the backend. No key changes, and no key does something else.
