# Design

## Context

See the [proposal](proposal.md) for the reasons. What the code looks like today:

- Themes are custom properties in `ui/src/styles/_tokens.scss`, but there are no shared sizes. The highlighter worker loads GitHub Light and GitHub Dark and has the diff backgrounds of both built-in themes written into it. A code color with too little contrast is replaced by the plain text color. The layout styles use seven text sizes between 10 and 18 pixels and six corner radii, and each component styles its own buttons.
- Three components listen for keys on the document: the tab bar in the capture phase, and the graph and diff views. None of them knows about a dialog, because there is none.
- The commit summary carries the whole message, so co-authors can be read from it in the interface.
- `@angular/cdk` 21.2.14 is installed and used for scrolling and drag and drop.
- The mascot's states, rules and sketches are in [docs/mascot.md](../../../docs/mascot.md) and [docs/mascot-reference.html](../../../docs/mascot-reference.html). The user supplied a new version on 2026-12-17, with pages for the git poses and for travelling.

## Goals / Non-Goals

**Goals:** one place for control styles, for the open overlay, for the list of actions and for the mascot's pose, so later steps add an action or a pose in one line.

**Non-Goals:** a component library, a plugin system for commands, importing themes, and unused mascot art for later steps.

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

An action has an ID, a title, a group, an optional shortcut text and a function that calls the store. The registry lists only the actions that can run at the moment, and the command panel shows that list. Context menus take their entries from the same place where the action is the same. Existing buttons keep calling the store; rewriting them gains nothing.

First actions: open a repository, close the tab, next and previous tab, the three modes, calm mode, choose a color theme for light or for dark, list or tree, unified or side by side, ignore whitespace, rendered or source, find commits, copy the hash of the selected commit, end or swap the comparison, and show the uncommitted changes.

Places come from data already in the store: tabs and the active repository's references. Filter with a plain loop over words, rank by start of name, start of word, then elsewhere, and draw at most 50 entries with a count of the rest. Fuzzy matching is left out until plain matching proves too strict.

Ctrl+P is free in the app and easy to reach. It has to suppress the print command of the webview. Finding commits reuses the search of the graph: close the open diff, open the search and set its text. The panel does not show commits itself, because a search answers with row numbers and their text would need more requests.

### 5. Context menus

One directive on the app's root handles `contextmenu`. It looks for the nearest element marked as an item, asks its component for the entries, and opens one menu through `CdkContextMenuTrigger` and `CdkMenu`, which bring arrow keys, focus and screen reader roles. Anywhere else it only prevents the default menu. It lets the browser's menu through in editable elements and when the click is inside selected text, because pasting through the browser needs no clipboard permission.

Lists keep the focus on their container, so a menu from the keyboard arrives at the container. The component then answers for its active row and gives that row's place.

Entries are plain data. Later steps add theirs (staging in step 6, branches in step 8, worktrees in step 9, merges in step 10).

### 6. Mascot

**Pose from state.** A `withMascot` feature derives the pose with `computed` from what the store already knows. There are no calls from feature code, so a pose cannot get stuck. The research proposes `enter` and `leave` calls; a derived value gives the same priority rule with less to get wrong. Reactions need an event: one method starts a reaction, a timer ends it, and a new one does not queue behind it. Priority now: problem, reaction, empty (napping), reading, searching, resting. Napping needs no open repository and the next two need one, so their order is never visible. The 400 ms delay, the 600 ms pause in typing and the two seconds between cap tips use timers that a test can control. The search already waits 250 ms before it asks the backend, so its own debounce does not change.

**Places.** Revised on 2026-12-17 from the user's new design. Two places: home and the main view. Home is a strip of about 130 pixels at the bottom of the sidebar, outside the scrolling list, with the track along its bottom edge and the mascot at its left end. The main view has him only while no repository is open, because he would otherwise travel with every change to a broken tab. The place therefore depends only on whether a repository is open, and the pose on everything else. The strip is left out below 180 pixels of width, or when the sidebar is too low for the filter, a few rows and the strip; at the smallest window he still fits. The details panel and the status bar have no mascot, and the status bar goes back to 24 pixels.

One component, `layout/mascot`, gets its place as an input and decides from the store whether it shows the mascot, the lantern or nothing. `MascotArt` stays in `shared` and knows only the pose and its state of motion.

**Moving.** A small state machine in the mascot feature: idle, leaving (0.55 s), arriving (0.7 s), with the place that is shown. The wanted place is derived; the shown place follows it. A new target during a move cancels the timers and arrives at the newest place. The leaving phase is skipped when the old place no longer exists, so opening a repository shows only the arrival. Closing the last one shows both. There is no steam at the first display, in calm mode, with reduced motion, or while the window is inactive. A reaction that starts during a move is dropped; its text still shows. In the user's travel page the fur turns black during the puff. The likely cause is gradients that are defined in a hidden copy of the drawing, so do not port that structure.

**Outside changes.** The store already receives a notice with the changed parts for each burst, because the backend collects events for 300 ms to 2 s. In this step the app writes nothing to a repository, so every such notice comes from outside. Step 6 must tell the app's own writes apart. The first read of a tab and a reconnect are not changes. Keep one pending notice while the window is inactive and start its 10 seconds on return.

**Art.** Port the idle sketch, the four reactions, the nap and the steam from the user's new pages as one Angular component with the shared body and a pose for arms, eyes and props. The problem pose takes the red signal and the worried brows of the new conflict sketch, without the question mark and the head scratching, which belong to a conflict. Reading is the idle pose with the swinging lantern. Angular templates give each drawing its own gradient IDs. Write every pivot in the coordinates of the drawing, as the pages do: with `transform-box: view-box` the corner of the `viewBox` is not added. There is one size of the whole figure at home and a larger one in the main view. The cropped head is gone. The sketches loop for display; reactions play once, in at most 1.5 seconds.

**Motion.** Only `transform` and `opacity`. An endless animation costs processor time even while nothing changes, and the drawing at rest is visible all day. So a timer starts finite gestures while the mascot rests or naps: at rest a blink every other gesture, about every ten seconds, and between blinks an ear, the tail or a swing of the lantern; in the nap a breath and the drifting z; still pauses of 4.5 and 6.5 seconds between gestures. Reading and searching may move until the work ends. Pause everything while the window is hidden or inactive. For calm mode and reduced motion use `animation: none`. The app's global rule sets a duration of 0.01 ms, which would make an endless animation flicker, so the mascot needs its own rule.

**Reference files.** The user's pages replace the two in `docs/`, and the pages for git poses, travelling and the sidebar are added, without the links to web fonts. `docs/mascot.md` takes over the new text but keeps its section "What is agreed for version 1", corrected for the new home, the steam and the parts left out: walking, hopping and the choice of hiding the strip for a long list.

**Questions.** Added after the user's trial on 2026-12-18: a third place, the open question. While the overlay shows a question, the wanted place is the question, so the existing state machine moves the mascot there and back in steam, and the one-mascot rule holds without new code paths. The question's layout has a slot for him beside the text. The app's minimum window of 800 by 500 always leaves room for it, so there is no rule for a narrower dialog; a page zoom of about 160 % at the minimum size may crowd the text, which is accepted (ANALYSIS-156). The command panel and menus are not questions and have no mascot.

**Later.** `MascotArt` knows the figure, and `layout/mascot` draws the lantern left on the track and the steam, so a Rive version replaces those three. Steps 8 and 10 add places, such as the force-push dialog, and the git poses. It would need WebAssembly, which the content security policy blocks; that is a decision for after version 1.

### 7. Calm mode preference

A boolean `calmMode`, false when absent, along the existing path through Preferences, the preferences endpoint, ApiClient and `withPreferences`.

### 8. Color themes

**Source.** Use the themes in `@shikijs/themes`, which the app already ships two of. The package `shiki`, which the app already depends on, exports a list with each theme's ID, name, kind (light or dark) and lazy import, so the list can open without loading a theme, and each theme is its own file. The Marketplace is excluded by its terms, see the roadmap. Reading a theme file from disk is left out until someone needs it.

**Mapping.** A pure function turns a theme into the app's existing color properties. The components do not change, because they use only those properties. For each property it has an ordered list of VS Code keys, for example `sideBar.background` for the sidebar and `focusBorder` then `button.background` for the accent, and a rule to derive the color when none is defined. Some rules:

- Blend colors with transparency onto the background they are drawn on, because the contrast check needs solid colors.
- Mix missing diff backgrounds from the theme's green and red and its editor background. Keep the marks of changed words stronger than the line.
- Correct text colors last, against every background that the property is used on, by changing lightness in small steps. One table lists each text property with those backgrounds, including diff lines, hovered and selected rows and warnings. The correction and the test both read it. Text has no opacity of its own, because that would undo the correction; the line numbers of the diff have one today. Today's rule of falling back to plain text would remove the comment color from 44 of the 65 themes.
- Keep the lane colors of the graph and correct them the same way to at least 3:1 against the graph background. Deriving distinct lanes from a theme is unreliable. They are constants in code today, which a style element cannot change, so they become eight properties. The backend assigns eight; the other two constants are never used. The initials in a node are dark or light, whichever has more contrast on its lane.
- Rename `--scrim` to what it is, a shadow, with a dark value in both modes. It is white in the light theme today, where the shadow cannot be seen. Phase 3 adds its own property for the cover behind a dialog if it needs one.

**Applying.** The two chosen themes become the light and the dark block of one style element, with the same selectors as today. Following the system then still needs no code. The initializer that waits for the preferences also waits for the theme of the current mode, and falls back to Switchyard if it cannot be loaded, so a theme can never keep the app from starting.

**First paint.** The user asked on 2026-12-16 to include the empty background before the interface appears. The build obtains each theme's page color from the same mapping. For a signed-in window the server supplies the initial background in the document, following the saved mode and the system setting. Public files disclose no saved preferences. The regular theme takes over when it is ready, including the fallback if a theme cannot load.

**Code.** A highlight request names the light and dark theme. The window sends a theme file to the worker once, in its own message before the first request that names it, so each theme file is in the app only once. The worker returns the theme's own token colors. The diff view corrects each part for the one background it stands on: its line or its mark. Correcting one color for all five backgrounds at once made the code of many themes nearly one color. A theme change highlights the open file again and swaps the colors in place, so the rows and the scroll position stay. Switchyard keeps the GitHub themes and their present corrections.

**Choosing.** The list is a second page of the command panel, so it has its filter and keys. Previewing sets the style element without saving. It colors the window at once and the code after the marked entry has been still for 150 ms. Both lists preview (the user's trial, 2026-12-18): marking a theme of the other kind shows it in the window as if its mode were in use. Choosing it sets the mode to light or dark, also when the mode was system, and saves both. Escape restores the theme and the mode. There are two preferences, `lightTheme` and `darkTheme`, beside the existing `theme`, which stays the mode. The backend checks only the form of an ID (lowercase letters, digits and hyphens, at most 64), because the interface owns the list.

Alternative: one theme for both modes. It would give up following the system.

### 9. App icon

The user chose the raccoon. Use the supplied files as they are: the `.ico` for the program file and the window, the small SVG for the page and the top bar. The window host sets the window icon, because the icon of the program file does not reach the title bar on its own. The track icon is not added. The `.icns` file waits for the app bundle in step 13.

## Risks / Trade-offs

- 65 themes cannot all be looked at by hand. → A test runs the mapping for every theme and checks contrast, that added and removed differ, and that every property has a color. People look at screenshots of eight chosen for their differences: Dark+, Light+, One Dark Pro, Dracula, Nord, Solarized Light, Catppuccin Latte and GitHub Dark High Contrast.
- A corrected theme does not match VS Code exactly. → Accepted: readable diffs come first, and only colors that fail the check are changed.
- The mascot's fixed colors may sit badly on some themes. → Check him in the corner on the same eight themes, and give him a thin outline if he disappears.

- Style changes touch every view and can break layouts that earlier steps tuned. → Do the shared styles first, take the same screenshots before and after in both themes and at the minimum size, and run the whole browser suite.
- A question for every closed tab may become tiresome. The user asked for it. → Enter confirms, and the trial asks about it.
- An idle animation could use the processor all day. → Finite gestures with pauses, and a measurement of resting and napping, with and without the mascot.
- The strip takes about 130 pixels from the list of branches. The user wants him there. → The list scrolls above it, and the trial asks about it.
- Hiding the browser menu also hides its developer entries. → They stay reachable in the development run through a browser.
- GitHub builds are off, so nothing is checked on macOS. `<dialog>`, the menu and SVG transforms are the likely differences. → Run the browser tests for them in WebKit for Windows, and record macOS as open.

## Migration Plan

No data changes. `theme` keeps its meaning, and missing values mean Switchyard and no calm mode. An older build keeps the unknown values.
