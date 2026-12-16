# Switchyard mascot: the raccoon switchman

Read this before working on UI states, empty states, dialogs, or any AI feature. It describes the app's mascot, where the mascot appears, and the rules that keep it from getting in the way.

Visual reference: [mascot-reference.html](mascot-reference.html) (open it in a browser). It has animated SVG + CSS sketches of the six AI-related states. The small reactions are in [mascot-reactions.html](mascot-reactions.html). Treat its geometry, colors and motion as the spec for now. The final art will be redrawn, probably in Rive.

## What is agreed for version 1

The user's research below was adopted on 2026-12-16. The [roadmap](roadmaps/v1.md) decides when each part is built, and these points take precedence over the text below:

| State | Arrives with |
|---|---|
| `idle`, `empty`, `fetch` (first used while a history is being read), `problem` (added: red signal and puzzled look, for a repository, git or connection that fails) | Step 5 |
| The reactions searching, nothing found, ear perk and cap tip, drawn by the user on 2026-12-16 | Step 5 |
| `think`, `commit` | Step 7 |
| `push`, `pull`, `forcePush` | Step 8 |
| `merge`, `conflict` | Step 10 |
| `send` | Step 12, if comments can go straight to an agent |
| `review`, `explain` | Not planned in version 1; see the roadmap's open questions |

- The small size shows only the head. Below about 48 pixels the whole figure is not recognizable, and the head is from about 26 pixels (tried on 2026-12-16 in both themes).
- At the small size the shrug needs a tilt of the head, because its arms are outside the crop, and the ear perk needs room above the ear. The magnifier may cross the face: it is the one exception to that rule.
- The small mascot sits in the status bar. The reference page says toolbar.
- The `commit` sketch contains the text `feat:`, which rule 7 forbids. Redraw it as lines in step 7.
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

`push`, `merge`, `conflict`, `forcePush` and `empty` exist only as rough drafts on the design canvas. Redraw them in the same detailed style as the reference file.

## Rules (these matter more than the art)

1. **Never block work.** Animations are purely presentational. Never `await` an animation before continuing an operation, and never delay a result to finish one.
2. **Scale delight to how often something happens.** Frequent actions (fetch, stage, select) get subtle motion or none. Rare or nerve-wracking ones (merge, push, force push, conflicts) get the bigger moments. Keep one-shots for frequent actions under ~400 ms.
3. **Errors are text first.** The mascot can sit beside an error but never replaces a clear message saying what failed and what to do next.
4. **AI honesty.** The mascot covers *waiting* and *done*, not *quality*. It doesn't celebrate AI output before the user accepts it. AI-written commit messages and review comments are always labelled as suggestions and stay editable.
5. **Reduced motion.** Respect `prefers-reduced-motion`, and also offer an in-app "Calm mode" setting. In both cases, show static poses only.
6. **One at a time.** At most one mascot is visible. If states overlap, priority is `conflict` > one-shots > AI loops > `push`/`pull` > `empty` > `idle`.
7. **No text inside the art.** Labels and messages are normal UI text, so they can be translated and read by screen readers. The art itself is `aria-hidden="true"`. Announce the state change in a polite live region instead (for example, "Reviewing changes…").

## Implementation guidance

- **Angular component:** `<sy-mascot [state]="state()" [size]="'sm' | 'md' | 'lg'">`. It renders the art for the current state. In v1 that's inline SVG + CSS keyframes, ported from `mascot-reference.html`. Later it's a Rive canvas driven by a state-machine input with the same state ids, so callers don't change when the art does.
- **`MascotService`:** a signal-based store that holds the current state. It exposes `play(oneShot)` for one-shots (which auto-return to the previous loop) and `enter(loop)` / `leave(loop)` for loops. It applies the priority rule above.
- **Wiring:** the .NET backend already reports operation progress to the UI. Map those events (operation started, completed, failed, plus AI request started, streaming, done) to mascot states in one place, the service. Don't scatter mascot calls across feature code.
- **Placement:**
  - `sm` in the status bar corner, for idle and the operation loops
  - `md` beside AI panels (review, explain, commit box)
  - `lg` in empty states and the force-push dialog
- **SVG specifics from the sketch:**
  - Animate with `transform-box: view-box` and explicit `transform-origin` values in viewBox units (shoulder pivots at `150,300` and `250,300`, tail at `282,382`).
  - Gradient ids must be unique for each SVG instance.
  - The viewBox is `-60 0 520 440`. The extra margin on each side is for props (chalkboard, diff stand, thought cloud), so they sit beside the character rather than over it.
  - Props must never cross the face, and an arm must never pass through an object it isn't holding. Check each pose at rest as well as mid-animation.
- **Performance:** only animate `transform` and `opacity`. When the window is hidden, pause the animations (with `animation-play-state` or by pausing Rive).

## Related UI feedback still open (from the first design review)

- The labels column truncates branch names to "f…". Show labels inline before the message, or let the column grow.
- The left sidebar shows "Nothing to show" while the repo has branches, tags and remotes. Populate it, or collapse it when it's empty. The `empty` mascot pose goes in truly empty states only.
- The details panel should be resizable or collapsible at narrow widths.
- The stash row looks like the WIP row. Give stashes their own icon.
- Show the short hash with a copy button and the full hash in a tooltip. Show author and committer once when they're the same. Use a hollow or smaller node for merge commits.
