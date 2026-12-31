# Design

## Context

The key map is one table, `DEFAULT_KEYS`, over which `withUserKeys` lays the user's `keymap.json` (`ui/src/app/layout/overlays/keymap.ts`; `loadKeys` in `actions.ts`). The layout for the left hand is `trial-keymap.json` of the archived change `operate-by-keyboard`; a unit test already checks that it has no clash with the defaults. The setting `keyHints` exists, with the command `key-hints` and no visible control. `T`, `O` and `L` are entries of the places `fileList` and `diff`. The step through the changes (`step` in `diff-view.ts`) works in code and in rendered Markdown, and only the latter draws buttons.

## Goals / Non-Goals

**Goals:** one table for each layout, and one path by which every key and every hint comes from the layout in use.

**Non-Goals:** a second way to write layouts, a layout made by the user in the app, a new kind of key.

## Decisions

The user agreed to the points below in the talk of 2026-12-31, except where a line says that the PM chose.

1. **A layout is a set of entries over the defaults.** `keymap.ts` gets the entries of the left-hand layout, taken from `trial-keymap.json`, each with its default key beside it. The keys in use are the defaults, then the layout, then the key file. An entry of the key file replaces the keys of its command, whatever layout is chosen; when its key clashes with a key of another command, the existing rule leaves it out with a notice. The archived file stays as it is, and the unit test reads the new table instead of its own copy.
2. **The choice is a preference.** `keyLayout`, a short text like the IDs of the color themes: `default` or `left-hand`. The backend checks only the form, so a value of a newer build survives, and the interface shows the default layout for an ID that it does not know. A choice applies without a new read of the key file from the disk, unless that is simpler; either way a faulty key file keeps its notice.
3. **The choice in the command panel** is a page of the panel, as the color themes have one: "Default" and "Left hand (WASD)", the one in use marked. There is no preview while the mark moves. PM's choice.
4. **The shortcuts screen** gets the two controls above its filter. They run the same commands.
5. **Lighting up.** One signal of the held modifiers, kept by `Keys`, which already listens to the window. A hint compares it with the first stroke of its key. The whole hint lights up by color only, at once and without a delay. It applies to the hints of buttons, also in a dialog, and not to menus or lists of keys. PM's choice: Shift alone and AltGr light nothing, because both are held while typing.
6. **Dialogs.** Escape and Enter in a dialog are the dialog's own keys and not entries of the key map, so the hints there are drawn from the behavior: Escape on the button that cancels or closes, Enter on the focused button, or on the submit button while the focus is in a field from which Enter submits. The removal and cleanup windows refuse Enter on a button that loses work (`keepFromEnter`), so that button shows no Enter. One small helper for all dialogs; no dialog changes what Enter does. The room of the hint is kept in the button, so that nothing moves with the focus. A small button, such as a chip with a branch group, has no room for it and shows it over its corner; a button that refuses Enter keeps no room (added after group 2).
7. **`T`, `O`, `L` for the whole window.** The three commands move from the two reading places to `window`. A plain key of the window runs in every panel and never in a text field, by the rules that exist. They do not clash with the left-hand layout. A key file that gives one of these letters to another command of the whole window now clashes and gets the usual notice; the README says so. From outside the list the focus stays where it is. With the details panel collapsed the command opens it, or the switch would not be seen (PM's choice).
8. **The buttons of a code diff** stand in the row of the diff's options and look as in rendered Markdown, with the same words. The counter follows the change that the step starts from. Before the first step it says only how many changes there are. "Change" is what the key steps over. The buttons stay inside the file, as in rendered Markdown; the key goes on to the next file as before.

## Risks / Trade-offs

- [More in the row of the diff's options] -> the row wraps as today; a screenshot at a narrow width shows it.
- [A single letter for the whole window can be hit by accident] -> it only changes the view of the list, and the same key changes it back.
- [Held modifiers can stay lit when the key-up goes to another program] -> the highlight ends when the window loses the focus, and every key event sets the state anew.
- [The user has the left-hand layout as a key file now] -> it gives the same keys as the built-in layout. To switch by the command the user removes the file; the closing report says so.
