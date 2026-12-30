# Proposal

Roadmap step 10d, `edge-tab-registration-off`, in [the roadmap](../../../docs/roadmaps/v1.md).

## Why

On Windows the browser tests run in the installed Edge with no window. Edge registers each page that a test opens as a tab with the Windows shell, and the shell's process (Explorer) keeps 6 GDI objects and 3 USER objects for each page and does not release them when the page or the browser closes. A full run of the suite (842 tests, of which 715 run on Windows) costs more than 4,000 objects. After about two runs the desktop icons break and Explorer restarts: 32 such restarts in the 20 days before 2026-12-29. Measured on Windows on 2026-12-29 with an isolated reproduction that uses neither Switchyard nor git.

## What Changes

- The browser tests start headless Edge on Windows with Edge's tab registration switched off (the Edge feature `msWindowTabManagerPublic`), so that a test run leaves the shell's object counts where they were.
- The switch reaches Edge together with the features that the test runner switches off itself. Edge honors only the last `--disable-features` switch on its command line (measured), so a second switch would silently turn the runner's own list back on.
- Nothing changes for WebKit, for macOS, for another browser channel, or for a run with a visible browser.
- The reason is written next to the setting, and the development guide names it.
- After the fix is verified, a report of the problem for the makers of Edge and of Windows is prepared: the report text with the verified facts and versions, and a standalone reproduction that needs neither Switchyard nor this repository. Both stay outside the repository.

No product code changes, and the app behaves as before.

## Non-goals

- A fix of the leak itself: it is in Windows and Edge.
- Filing the report, and any publication of the reproduction: both stay with the user.
- A permanent automated guard that measures the shell's objects in each run. The change is verified once, by measurement.
- The steps after 10d in the roadmap (11 `resolve-conflicts`, 12 `comment-on-changes`, 13 `package-and-update`), and step 10c `zoom-images`, which another change delivers.
- Other programs on the computer that drive headless Edge.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-checks`: a new requirement that the browser tests do not make the Windows shell accumulate GUI objects.

## Impact

- `ui/playwright.config.ts`, and a small helper beside it if the design needs one.
- `ui/e2e/sticky-group-headers.spec.ts`: one line, so that the spec's own launch options keep the project's.
- `docs/development.md`: a short note under "Tests".
- No new dependency. Each test run may start the browser once more for a moment (see design.md).
