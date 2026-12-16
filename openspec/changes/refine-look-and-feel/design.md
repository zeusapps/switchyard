# Design

## Context

See the [proposal](proposal.md) for the reasons. What the code looks like today:

- Themes are custom properties in `ui/src/styles/_tokens.scss`, but there are no shared sizes. The layout styles use seven text sizes between 10 and 18 pixels and six corner radii, and each component styles its own buttons.
- Three components listen for keys on the document: the tab bar in the capture phase, and the graph and diff views. None of them knows about a dialog, because there is none.
- The commit summary carries the whole message, so co-authors can be read from it in the interface.
- `@angular/cdk` 21.2.14 is installed and used for scrolling and drag and drop.
- The mascot's states, rules and sketches are in [docs/mascot.md](../../../docs/mascot.md) and [docs/mascot-reference.html](../../../docs/mascot-reference.html).

## Goals / Non-Goals

**Goals:** one place for control styles, for the open overlay, for the list of actions and for the mascot's pose, so later steps add an action or a pose in one line.

**Non-Goals:** a component library, a plugin system for commands, new colors for the themes, and unused mascot art for later steps.

## Decisions

### 1. Shared control styles, not a library

Add a small set of size properties beside the color tokens: text sizes (11, 12, 13 and 18 pixels), control height (24), corner radius (4 and 6) and spacing steps (4, 8, 12, 16). Add style mixins for the few kinds of control in use: plain button, quiet button, icon button, switch group and section heading. The components keep their own templates and include the mixins. Document content, such as rendered Markdown and code, keeps its own sizes.

Alternative: Angular Material. It brings its own look and a larger bundle for five kinds of control.

### 2. Details panel

Order: subject; people line (author, date, co-author badges); short hash and copy button; the control for more details; files. Expanded details have the labeled parts Message, People and Parents. People are compared by name and email. Keep the half of the panel that the files have now, and the collapsed start.

`coAuthorsOf(message)` is a pure function. It takes every line that starts with `Co-Authored-By:` in any letter case, not only those in the last paragraph, because squash merges put trailers in the middle. It removes repeats by email, or by name when there is no email. Names are shown with text bindings.

### 3. One overlay at a time

A `withOverlay` store feature holds what is open: nothing, the question about a tab, the command panel or a menu. The three key listeners return early while something is open. This is shared state under decision 12 of the roadmap, because four areas depend on it.

The question and the command panel use the native `<dialog>` element with `showModal()`, which keeps the focus inside and handles Escape. Handle its `cancel` event and stop Escape from reaching the document, so a diff underneath stays open. WebKit and Edge both support it.

The question asks "Close `name`?" and says that the repository itself is not changed. The focus starts on the closing button, because nothing is lost and Enter then finishes the job. Tab bar, Ctrl+W, middle click, menu and command panel all call one store method that opens the question. The button on a page for a missing or failed repository closes directly.

### 4. Actions in one registry

An action has an ID, a title, a group, an optional shortcut text, a check whether it can run, and a function that calls the store. The command panel lists the actions that can run. Context menus take their entries from the same place where the action is the same. Existing buttons keep calling the store; rewriting them gains nothing.

First actions: open a repository, close the tab, next and previous tab, the three themes, calm mode, list or tree, unified or side by side, ignore whitespace, rendered or source, find commits, copy the hash of the selected commit, end or swap the comparison, and show the uncommitted changes.

Places come from data already in the store: tabs and the active repository's references. Filter with a plain loop over words, rank by start of name, start of word, then elsewhere, and draw at most 50 entries with a count of the rest. Fuzzy matching is left out until plain matching proves too strict.

Ctrl+P is free in the app and easy to reach. It has to suppress the print command of the webview. Finding commits reuses the search of the graph: close the open diff, open the search and set its text. The panel does not show commits itself, because a search answers with row numbers and their text would need more requests.

### 5. Context menus

One directive on the app's root handles `contextmenu`. It looks for the nearest element marked as an item, asks its component for the entries, and opens one menu through `CdkContextMenuTrigger` and `CdkMenu`, which bring arrow keys, focus and screen reader roles. Anywhere else it only prevents the default menu. It lets the browser's menu through in editable elements and when the click is inside selected text, because pasting through the browser needs no clipboard permission.

Lists keep the focus on their container, so a menu from the keyboard arrives at the container. The component then answers for its active row and gives that row's place.

Entries are plain data. Later steps add theirs (staging in step 6, branches in step 8, worktrees in step 9, merges in step 10).

### 6. Mascot

**Pose from state.** A `withMascot` feature derives the pose with `computed` from what the store already knows. There are no calls from feature code, so a pose cannot get stuck. The research proposes `enter` and `leave` calls; a derived value gives the same priority rule with less to get wrong. Reactions need an event: one method starts a reaction, a timer ends it, and a new one does not queue behind it. Priority now: problem, reaction, reading, searching, empty, resting. The 400 ms delay, the 600 ms pause in typing and the two seconds between cap tips use timers that a test can control. The search already waits 250 ms before it asks the backend, so its own debounce does not change.

**Places.** Each place asks the feature whether the mascot is its own. Large in the main view (no repository, long read, problem), medium in the details panel (nothing selected), small in the status bar. The status bar keeps the small one's room when it is elsewhere.

**Outside changes.** The store already receives a notice with the changed parts for each burst, because the backend collects events for 300 ms to 2 s. In this step the app writes nothing to a repository, so every such notice comes from outside. Step 6 must tell the app's own writes apart. The first read of a tab and a reconnect are not changes. Keep one pending notice while the window is inactive and start its 10 seconds on return.

**Art.** Port the idle sketch and the four reactions from the reference pages as one Angular component with the shared body and a pose for arms, eyes and props, and draw the nap and the red signal in the same style. Angular templates give each drawing its own gradient IDs. The small size is the same drawing cropped to the head (`78 78 244 190` of the reference coordinates), 26 pixels high in a status bar that grows from 24 to 30. At that size a whole figure is a smudge; this was tried in both themes. The head shows resting, reading (moving eyes), problem (raised brows), searching (magnifier), shrug (tilted head, since the arms are outside the crop), ear perk (the crop needs room above the ear) and cap tip. The sketches loop for display; reactions play once, in at most 1.5 seconds. The crop leaves out the tail, whose tip otherwise shows as a dark speck at the edge.

**Motion.** Only `transform` and `opacity`. The small head moves in short gestures with pauses, a blink about every four seconds and a rare ear twitch, not continuously, because an animated drawing is repainted for every frame. Pause everything while the window is hidden or inactive. For calm mode and reduced motion use `animation: none`. The app's global rule sets a duration of 0.01 ms, which would make an endless animation flicker, so the mascot needs its own rule.

**Later.** Callers know only pose and size, so Rive can replace the drawing. It would need WebAssembly, which the content security policy blocks; that is a decision for after version 1.

### 7. Calm mode preference

A boolean `calmMode`, false when absent, along the existing path through Preferences, the preferences endpoint, ApiClient and `withPreferences`.

## Risks / Trade-offs

- Style changes touch every view and can break layouts that earlier steps tuned. → Do the shared styles first, take the same screenshots before and after in both themes and at the minimum size, and run the whole browser suite.
- A question for every closed tab may become tiresome. The user asked for it. → Enter confirms, and the trial asks about it.
- An idle animation could use the processor all day. → Pauses, and a measurement with and without the mascot; without a visible gain from continuous motion the head stays mostly still.
- Hiding the browser menu also hides its developer entries. → They stay reachable in the development run through a browser.
- GitHub builds are off, so nothing is checked on macOS. `<dialog>`, the menu and SVG transforms are the likely differences. → Run the browser tests for them in WebKit for Windows, and record macOS as open.

## Migration Plan

No data changes. An older build keeps the unknown `calmMode` value.
