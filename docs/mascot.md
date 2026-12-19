# Switchyard mascot: the raccoon switchman

Read this before working on UI states, empty states, dialogs, or any AI feature. It describes the app's mascot, where the mascot appears, and the rules that keep it from getting in the way.

Visual references (open them in a browser; they are for display, so their animations never end):

- [mascot-reference.html](mascot-reference.html): the AI-related states.
- [mascot-reactions.html](mascot-reactions.html): the small reactions.
- [mascot-git-poses.html](mascot-git-poses.html): idle, push, merge, conflict, force push and the nap, in the detailed style.
- [mascot-travel.html](mascot-travel.html): appearing, disappearing and travelling in steam, and the hop.
- [sidebar-walk.html](sidebar-walk.html): the sidebar as his home.

Treat their geometry, colors and motion as the spec for now. The final art may be redrawn, probably in Rive. Their copies in this folder have no links to web fonts.

## What is agreed for version 1

The user's research was adopted on 2026-12-16 and revised with the new pages on 2026-12-17. The [roadmap](roadmaps/v1.md) decides when each part is built, and these points take precedence over the text below:

| State | Arrives with |
|---|---|
| `idle` (shown as resting), `empty` (napping, with the cap over the eyes), `fetch` (first used while a history is being read), `problem` (the red signal and the worried look of the conflict sketch, without its question mark and head scratching; for a repository, git or connection that fails) | Step 5 |
| The reactions searching, nothing found (shrug), ear perk and cap tip | Step 5 |
| `think` (the lantern held up, a thought cloud with three pulsing dots; shown during a commit message draft, wherever he is) and the one-shot reaction `ticket` (holds a text-free ticket out for 1.8 s when a draft fills the commit box; not in calm mode or with reduced motion, and not after a cancel or a failure) | Step 7 |
| `push`, `pull`, `forcePush` | Step 8 |
| `merge`, `conflict` | Step 10 |
| `send` | Step 12, if comments can go straight to an agent |
| `review`, `explain` | Not planned in version 1; see the roadmap's open questions |

- **One size of the whole figure.** There is no cropped head and no small variant. At home the figure is a fixed box of 124 by 105 pixels at any sidebar width, and in the main view it is larger (216 pixels wide).
- **Home is the bottom left corner of the window**, in a strip of 130 pixels at the bottom of the sidebar, below the list and outside it, with the rail track along its bottom edge and the raccoon at its left end. A wider sidebar gives a longer track and never a bigger raccoon. The strip is left out below 180 pixels of sidebar width or when the sidebar is too low for the filter, a few rows and the strip. The list of branches scrolls above the strip, and the strip never covers an entry.
- **The place depends on whether a repository is open, and on an open question.** Home whenever one is open, also during a problem. The empty main view, above the message and the button to open a repository, when none is open. The open question (every confirmation dialog: discarding, amending a pushed commit, closing a tab) is a third place: he rests beside its text, the home shows only the lantern, and he travels there and back in steam. The raccoon in a question is drawn without the lantern, which stays on the home rail, so exactly one lantern is on screen. The status bar and the details panel have no mascot. Messages and buttons of problem and loading views stay in the main view, with no mascot beside them, and say in text what the pose shows.
- **Travel is the steam puff only**: puff-out at the source (0.55 s), puff-in at the target (0.7 s). While he is away, the track shows only his lantern. The leaving part is skipped when the place has disappeared, which is what happens when a repository opens while he is in the empty main view. A new target during a move cancels the move and arrives at the newest place. There is no steam at the first display, in calm mode, with reduced motion, or while the window is inactive. The interface never waits for a move. The hop is not used.
- **No walking and no patrols**: he stands still at the left end of the track, and the choice of hiding the strip for a long list is not made, because the list scrolls above it.
- **Rest is made of finite gestures**: a blink, the tail, an ear, a breath or a swing of the lantern, started by a timer with still pauses between them; the nap breathes and lets its z drift the same way. No endless animation at rest. Reading and searching may move until the work ends. Everything stops while the window is hidden or inactive, in calm mode and with reduced motion.
- **Pivots are written in drawing coordinates.** With `transform-box: view-box` the browser measures from the origin of the coordinates of the drawing, not from the corner of the `viewBox`, so a pivot such as the shoulder at `250,300` needs no offset.
- Each drawing has unique gradient ids. In the travel page the fur turned black during the puff; the likely cause is gradients defined in a hidden copy of the drawing and used from another, so a drawing is never defined in a hidden element.
- The `commit` sketch (not drawn) contains the text `feat:`, which rule 7 forbids. Step 7 drew the ticket of the draft reaction as lines only, and the `commit` pose itself is not used: a draft shows `think`, then the ticket.
- The raccoon is also the app's icon (the program file, the window and taskbar, the page, and the top bar), using the simplified drawing up to 32 pixels. The icon is not a mascot and does not count under "one at a time".
- The feedback list at the end is from an early review. The sidebar, the labels column and the resizable details panel were already in place. Step 5 takes the rest.

### More reactions: ideas

Suggested by the PM on 2026-12-16 at the user's request. The first three suggestions were agreed and moved to step 5. None of these is agreed yet. Each would be built with the step that brings its trigger.

| Reaction | Trigger | Step |
|---|---|---|
| Stamps a ticket | A commit was made in the app | 6 |
| Holds the drafted ticket out for reading, without celebrating | A commit message draft is ready | 7 |
| Stops the train at a red signal | The remote rejected a push | 8 |
| Puts a crate on a shelf, or takes it down | Stash and pop | 8 |
| Lays a new piece of track | A worktree was created | 9 |
| Follows the dragged branch with its eyes, hand on the lever | A branch is being dragged | 10 |
| Turns the signal from red to green | The last conflict is resolved | 10 and 11 |
| Waves in an arriving train | An update is ready | 13 |

Two uses to avoid: reacting to every selection or staged file, because they happen too often, and a cheerful pose near a discard, a reset or another loss of work.

## Concept

Switchyard is themed around a railway switchyard: branches are tracks, merges are switches, and pushes are trains leaving. The mascot is a **raccoon yard worker** with:

- a blue conductor cap with a gold badge showing a branch/switch symbol
- an orange hi-vis vest with yellow reflective stripes and a chest pocket holding a pen
- a classic raccoon mask, a striped tail, whiskers and light eyebrows
- props: a lantern, a green flag, a switch lever, a red signal, a magnifier, a ticket/notepad, a chalkboard, and a mail wagon

Palette. These colors match the commit graph lanes, so the mascot looks native to the UI:

| Role | Color |
|---|---|
| Fur (gradient) | `#bcc4d0` → `#8f98a8` |
| Dark fur / limbs | `#6f7889` |
| Mask | `#262b35` |
| Muzzle | `#eef1f5` |
| Cap | `#2f6fd0` (dark `#1f4f9e`) |
| Vest | `#ef7d3c` |
| Stripes / lantern light | `#f5d76e` |
| Badge | `#f2a541` |
| Graph lane blue / orange | `#4a9eed` / `#ef7d3c` |
| Success / error | `#3fb27f` / `#e5484d` |

## States

There's one character with one state machine. States are either **loops**, which last as long as an operation runs, or **one-shots**, which play once and then return to idle.

| State id | Trigger | Type | What it does |
|---|---|---|---|
| `idle` | default | loop | Breathes, blinks every ~4 s, an ear twitches occasionally, the tail sways, the lantern flickers. |
| `think` | any AI request in flight not covered below | loop | Lantern held up, looks up, three thought dots pulse. Always shown next to a Cancel button. |
| `review` | AI code review running | loop | Magnifier sweeps down a diff card. A comment bubble pops once per review comment, timed to the comment appearing in the diff. |
| `commit` | generating a commit message | loop | Scribbles on a ticket stamped `feat:` while lines draw in. Ends when the message is put into the commit box. |
| `explain` | "Explain commit" answer streaming | loop | Taps a chalkboard with a branch graph on it, mouth moving. Stops talking when the stream ends. |
| `send` | review comments successfully sent back to the AI agent | one-shot, ~1.5 s | Envelopes on a mail wagon leave the frame while the raccoon waves a green flag. |
| `push` | push in progress | loop, ~1.2 s cycle | Waves a green flag. |
| `pull` / `fetch` | fetch/pull | subtle | Lantern swing only. Fetch is frequent, so keep it quiet. |
| `merge` | merge completed | one-shot, ~0.8 s | Pulls a switch lever, synced with the two graph lanes joining. |
| `conflict` | merge/rebase conflict | holds until resolved | Red signal, puzzled head scratch. The conflict list stays the main content. |
| `forcePush` | force-push confirm dialog | static pose | Covers its eyes. Dialog only. |
| `empty` | empty states (no repo, empty sidebar, nothing to show) | slow loop | Naps with its cap tilted, "z"s drifting up. |

`push`, `merge`, `conflict`, `forcePush` and `empty` are drawn in the detailed style in `docs/mascot-git-poses.html`.
- **Merge:** a ground throw-lever to his left. The lever (pivot at the ground) and his arm (pivot at the shoulder) rotate in opposite directions at a fixed ratio, so his paw stays on the handle.
- **Empty:** the cap is tipped over his eyes and the lantern sits dimmed on the ground.

## Getting around: appear, disappear, travel

The reference is `docs/mascot-travel.html`. Open it, press "Open force-push dialog", and switch between the two travel styles.

**Disappear ("puff out"), 0.55 s:**
- A crouch (squash), then a jump (stretch).
- He shrinks into a steam puff that billows and fades.
- The puff starts ~0.2 s in, as he jumps.

**Appear ("puff in"), 0.7 s:**
- A puff billows in front of the spot.
- He grows out of it, lands with a squash, overshoots slightly into a stretch, then settles.

**Travel between two places:**
- **Steam puff:** puff-out at the source, then puff-in at the target, about 1.25 s in total. Works for any distance and any layout. Use this by default.
- **Hop (not used in version 1):** for short trips between neighbouring areas (for example the sidebar and a dialog next to it).
  - He follows an arc along a CSS `offset-path`, with a crouch before take-off and a squash on landing. About 0.9 s.
  - He uses the arms-up jump pose while in the air.
  - The flying copy lives in one top-level overlay layer (`position: fixed`). Build the path from the measured rectangles of the source and target anchors at the moment of the jump.

**Rules:**
- **One raccoon.** While he travels, neither spot shows him. When he's away from the sidebar, the track shows only his lantern.
- **Never wait for him.** The dialog opens immediately and he arrives in it a moment later. Nothing in the UI waits for the animation.
- **Skip the exit if the source is gone.** Closing the dialog removes his spot at once, so he only puffs in at home. There's no exit over empty space.
- **Interrupting:** if a new move starts mid-transition, cancel the running animations and puff in at the newest target.
- **Reduced motion / Calm mode:** no puff and no hop. He's simply shown at the new spot.

**State machine:** `idle → leaving → arriving → idle` for the puff. It lives in the store feature `withMascot`, with the shown place beside the wanted place.

## Small reactions

These are brief reactions that play over the current state, then return to it. The reference for the first four is `docs/mascot-reactions.html`.
- **Cap tip:** uses a bent two-segment arm, so the arm never crosses the face.
- **Ear perk:** only the right ear moves.

**Now:**

| Reaction | Trigger | Notes |
|---|---|---|
| Magnifier + shrug | search running / search finished with no results | Reuse the review magnifier, kept subtle because search is frequent. Shrug only after typing pauses (debounce ~600 ms), never on each keystroke. |
| Ear perk | repo changed outside Switchyard (agent, terminal, editor) | One perk per burst of changes, after ~2 s of quiet. Ignore changes Switchyard made itself. **The mascot is never the only signal**: it can be hidden, off-screen or in Calm mode. Always pair it with a real indicator, such as a "Changed outside Switchyard" badge or toast with a file count. |
| Cap tip | click on the mascot | Makes the mascot a `<button>` with an accessible name. Cooldown ~2 s so it can't be spammed. |

**Later:**
- **Stamp a ticket on commit.** Keep it under ~400 ms, since commits are frequent.
- **Stop the train when a push is rejected.** Show it beside a plain error and a "Pull first" action.
- **Follow a dragged branch with its eyes.** A nice touch, but low priority.
- **Turn the signal green when the last conflict is resolved.** This closes the `conflict` pose.

**Destructive actions:** discard, hard reset, branch delete, stash drop, force push. The mascot stays neutral: no celebration, no joke, no reaction after the action. The force-push pose is a warning shown *before* the action, in the confirm dialog, and nothing plays afterwards.

## Rules (these matter more than the art)

1. **Never block work.** Animations are purely presentational. Never `await` an animation before continuing an operation, and never delay a result to finish one.
2. **Scale delight to how often something happens.** Frequent actions (fetch, stage, select) get subtle motion or none. Rare or nerve-wracking ones (merge, push, force push, conflicts) get the bigger moments. Keep one-shots for frequent actions under ~400 ms.
3. **Errors are text first.** The mascot can sit beside an error but never replaces a clear message saying what failed and what to do next.
4. **AI honesty.** The mascot covers *waiting* and *done*, not *quality*. It doesn't celebrate AI output before the user accepts it. AI-written commit messages and review comments are always labelled as suggestions and stay editable.
5. **Reduced motion.** Respect `prefers-reduced-motion`, and also offer an in-app "Calm mode" setting. In both cases, show static poses only.
6. **One at a time.** At most one mascot is visible. If states overlap, priority is `conflict` > one-shots > AI loops > `push`/`pull` > `empty` > `idle`.
7. **No text inside the art.** Labels and messages are normal UI text, so they can be translated and read by screen readers. The art itself is `aria-hidden="true"`. Announce the state change in a polite live region instead (for example, "Reviewing changes…").

## Implementation guidance

- **Angular components:** `layout/mascot` (`<sy-mascot place="home">`, `"main"` or `"question"`) asks the store where he is and shows the figure, his steam, or at home only the lantern. `shared/mascot` (`MascotArt`) knows only the pose and whether it may move. In v1 that's inline SVG + CSS keyframes, ported from `mascot-reference.html`. Later it's a Rive canvas driven by a state-machine input with the same state ids, so callers don't change when the art does.
- **`MascotService`:** a signal-based store that holds the current state. It exposes `play(oneShot)` for one-shots (which auto-return to the previous loop) and `enter(loop)` / `leave(loop)` for loops. It applies the priority rule above.
- **Wiring:** the .NET backend already reports operation progress to the UI. Map those events (operation started, completed, failed, plus AI request started, streaming, done) to mascot states in one place, the service. Don't scatter mascot calls across feature code.
- **Placement: the sidebar is home.** The reference is `docs/sidebar-walk.html`. Open it to drag the width and switch states.
  - **The strip:** a fixed ~130 px strip at the bottom of the left sidebar, with a rail track along its bottom edge. The character has a fixed size (about 124 x 105 px box) at any sidebar width. A wider sidebar only means a longer walk, never a bigger raccoon. The props already fit inside that box, so there are no wider "prop" variants.
  - **States that play in the sidebar, in place:**
    - `idle`, `think`
    - `push`, `pull`/`fetch`, `merge`, `conflict` (the conflict list and explanation still belong in the main panel)
    - `review`, `commit`, `explain`, `send`

    The real output (review comments, commit message, explanation) stays in the main panels.
  - **States that leave the sidebar:**
    - `forcePush`: large, inside the confirm dialog
    - `empty`: napping above the message in the empty main view (no repo open)

    While he's away, the track shows only his lantern. There is never more than one raccoon on screen.
  - **Walking (not used in version 1):** the sketch walks in from the left, idles in the middle and patrols now and then. Version 1 keeps him standing at the left end.
  - **Resizable sidebar:**
    - The sidebar is a size container. Below 180 px of width, or when it is too low for the filter, a few rows and the strip, the strip is left out. When the sidebar is collapsed, show no mascot.
    - The strip never overlaps the list; the list scrolls above it.
  - **Reduced motion / Calm mode:** every pose without motion and without steam.
- **SVG specifics from the sketch:**
  - Animate with `transform-box: view-box` and explicit `transform-origin` values in drawing coordinates (shoulder pivots at `150,300` and `250,300`, tail at `282,382`, right ear at `272,152`). Do not add the corner of the `viewBox` to them: Edge and WebKit both measure from the origin of the coordinates.
  - Gradient ids must be unique for each SVG instance.
  - The viewBox is `-60 0 520 440`. The extra margin on each side is for props (chalkboard, diff stand, thought cloud), so they sit beside the character rather than over it.
  - Props must never cross the face, and an arm must never pass through an object it isn't holding. Check each pose at rest as well as mid-animation.
- **Performance:** only animate `transform` and `opacity`. Endless animations keep the browser drawing frames all day, so a resting or napping mascot uses finite gestures started by a timer. When the window is hidden or inactive, stop the timer and pause the rest (with `animation-play-state` or by pausing Rive). The app's global reduced-motion rule sets durations of 0.01 ms, which would make an endless animation flicker, so the mascot has its own rule that turns animation off.

## Related UI feedback still open (from the first design review)

- The labels column truncates branch names to "f…". Show labels inline before the message, or let the column grow.
- The left sidebar shows "Nothing to show" while the repo has branches, tags and remotes. Populate it, or collapse it when it's empty. The `empty` mascot pose goes in truly empty states only.
- The details panel should be resizable or collapsible at narrow widths.
- The stash row looks like the WIP row. Give stashes their own icon.
- Show the short hash with a copy button and the full hash in a tooltip. Show author and committer once when they're the same. Use a hollow or smaller node for merge commits.
