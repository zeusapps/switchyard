# Design

## Context

`keyText` in `layout/overlays/keymap.ts` writes a key in words for a sentence or a tooltip, and the pipe `keyWords` gives it to a template. `app-key-hint` (`layout/keyboard/key-hint.ts`) is the badge of a button: it takes a command, reads its key, hides with the setting, and is hidden from screen readers. `Panels` (`layout/keyboard/panels.ts`) finds the panels and their entries in the document by selectors. Most unit specs give the code a plain object in place of the store.

What the review found, counted on the base commit:

- Five texts name a key by hand: three tooltips in `graph/graph-view.html`, one sentence each in `overlays/prompt.html` and `overlays/create-window.html`.
- Four hints are a copy of the badge: Draft and Commit in `details-panel/commit-box.html`, Commands in `tab-bar/tab-bar.html`, Open repository in `main-view/main-view.html`.
- Product code selects by a test id in five files: `keyboard/panels.ts` (about twenty ids), `keyboard/keys.ts`, `keyboard/navigation.ts`, `overlays/actions.ts` and `overlays/overlays.ts`.
- Ten optional calls exist only because a spec gives a partial object: nine on the store (`keyboard/dialog-keys.ts`, `keyboard/panels.ts`, `keyboard/side-panels.ts`, `overlays/actions.ts`) and one on the panels service (`panels.current` in `overlays/actions.ts`).

## Goals / Non-Goals

**Goals:** one way for each of the four things, and a check that keeps test ids out of product code.

**Non-Goals:** a new command or key; a change of what a key does; a shared fake store for the specs; a check for key words written by hand.

## Decisions

1. **Key words.** The five texts get their key words from `keyText`, through `keyWords` in a template. The key is given as the key map writes it: "Shift+Enter", "Enter", "Escape", "Tab". These keys stay the keys of their control and do not become commands: Enter in a search field cannot be moved to another key in a useful way, and new commands are step 10o. The only wording that changes is "Escape", which becomes "Esc" as on the keycaps.
2. **One badge.** The four buttons use `app-key-hint` with a command. Draft's command is the one whose key drafts now: "commit" while the box is empty and Draft can start, "draft" otherwise. Commit has no badge while its key drafts or a commit runs, as today. The test ids `draft-key` and `commit-key` stay, on the badge; a spec that reads the keycaps reads them inside the badge, as for the other buttons. The styles of the three views aim at the badge so that size, color and place stay.
3. **The key for a screen reader.** The badge is hidden from screen readers, and the copies were not. Draft and Commit keep `aria-keyshortcuts`, and Commands keeps its tooltip with the key. "Open repository" in the empty main view has neither, so it gets the tooltip of the same button of the tab bar. A second attribute for shortcuts there was the other choice: the tooltip is how the other buttons with a badge name their key, and it also helps with the pointer.
4. **Parts.** A part that product code finds carries `data-part` with its name: the commit box, the diff view, the graph, the lists and fields that a panel enters, and the note of the empty changes. The eight notices that stay until they are answered carry `data-part="notice"`, so that a new one needs no entry in a list. Where the selector of a component or a role already names the part, product code uses that: the active tab is `[role="tab"][aria-selected="true"]` in the tab bar. Test ids stay in the templates for the tests, and product code does not read them. Other choices: keeping the test ids and calling them part of the product, which lets a renamed test id break the keys without a failing check; and a directive that registers each part with the panels, which still needs a mark on the element for the search from the focused element upwards.
5. **The check.** `ui/scripts/check-boundaries.mjs` also fails when a source file of the app that is not a spec selects by a test id (`[data-testid`). A test id written as an attribute in a template is allowed. The rule covers every folder of the app, also `core` and `state`.
6. **The store in specs.** The ten optional calls go. A spec whose code reads one of these members gives it, with the value that the guard stood for: no overlay, the first key layout, nothing collapsed, no OpenSpec folder, no operation, and the key hints as the test needs. An optional call stays where the type says that the member can be missing, as for the optional parts of a list's controls.

## Risks / Trade-offs

- [A part loses its attribute in a template, and a panel key no longer finds it] -> the browser specs of the panel keys, the side panels and the tabs walk the real page; the unit spec of the panels uses the same attribute.
- [A badge of the commit box changes its look, because its styles aimed at the keycaps] -> pictures of the three views in light and dark, taken before the first edit and after the last, with the same spec.
- [The accessible name of Draft, Commit and Commands no longer ends with the key] -> decision 3: the key stays in `aria-keyshortcuts` or in the tooltip. This is how every other button with a badge behaves.
- [Many specs fail at once when the guards go] -> each failure names the missing member; the fix is one line in the store of that spec.
