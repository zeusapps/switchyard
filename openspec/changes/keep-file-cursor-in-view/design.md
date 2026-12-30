## Context

See `proposal.md` for the report. What the code does today:

- The file list is a virtual list with fixed rows (`ui/src/app/layout/file-list/file-list.ts`). Its library keeps the height of the list in memory. It measures that height at the start and when the window resizes, and at no other time.
- `reveal` asks the library for that height to decide whether the row of the cursor is in view. The page keys use the same height for the size of a page. The library uses it to choose which rows it draws.
- In the working tree the list shares the height of the details panel with the commit message box, and the list gives way first when the box grows (`.changes.with-box` in `details-panel.scss`). For a selected commit the list shares the height with the details of the commit, which expand and collapse. Neither change resizes the window.
- The list already watches its own size with a resize observer, but only to place the pinned group header.
- The graph met the same fault: `graph-view.ts` asks the library to measure again from its own resize observer.

The cause is read from the code. Nobody has made the fault happen in a running app yet.

## Goals / Non-Goals

**Goals:**

- Prove the cause with a test that fails on today's code, before the code changes.
- Make the list's height in memory true at every moment at which a key can use it.

**Non-Goals:**

- A change of the layout of the details panel.
- A change of the virtual list library, or a patch of it.
- A general fix for other lists. The command panel and the sidebar do not use this library's height.

## Decisions

### D1. The failing test comes first

The developer first writes the browser test of the spec's scenarios and runs it on the unchanged code. It must fail, and for the reason that this design names: the row of the cursor ends below the bottom edge of the list.

If the test passes on the unchanged code, the developer stops and reports to the PM. The cause is then another one, and this design does not hold.

Alternative: fix first and test after. Rejected, because the cause is not proven, and a test written after a fix cannot show that it would have caught the fault.

### D2. Measure again from the list's own resize observer

The resize observer that the list has asks the library to measure again, as the graph does. The observer is the one place that learns of every change of the list's size, whatever caused it: the commit message box, the details of a commit, a border that the user dragged, a collapsed panel that opens.

Alternative: measure before each key. Rejected: the library would still draw the wrong rows until the next key, which is the empty band of the second scenario.

Alternative: listen for the causes one by one. Rejected: each new cause would need its own line.

### D3. The cursor's row is kept in view, not fetched

After a new measure, the list brings the row of the cursor back into view when two things hold: the keyboard is on the list, and the row was in view under the height of before the change.

- When the keyboard is elsewhere, the list does not scroll: the user who types a commit message does not see the list move by itself.
- When the user scrolled away from the cursor, by the wheel or the scrollbar, the list stays where they left it. The first version of this decision asked only for the keyboard, and the list then jumped back to the cursor on any change of its size. The user chose the narrower rule on 2026-12-30, after the first review.
- The next key on the list brings the row into view in any case. This holds also for a key that cannot move the cursor further, at the first or the last row: it moves nothing and still shows the row.

### D4. One layer of tests

The behavior needs a real layout, so the test is a browser test in `ui/e2e`. The unit tests of the list run without a layout and cannot measure a height, so no unit test repeats it.

## Risks / Trade-offs

- [The test does not fail on today's code] → D1: stop and report. No fix without a proven cause.
- [A measure inside the resize observer makes the list draw again, and that changes its size again] → The size of the list comes from the panel around it, not from its rows, so a new draw does not change it. The graph has worked this way since step 2. The browser test would show a loop as a time-out.
- [The second scenario, the empty band, does not happen today] → The library draws some rows beyond the view, so a small growth shows no band. The test makes the list grow by more than that. If no band shows on today's code, the developer says so in the handoff; the scenario then still guards the fix.
