# Proposal (recorded afterwards)

Recorded by the PM on 2026-12-19. This change was not planned through OpenSpec: it arrived as pull request #1 from the macOS tester, with only a QA report and a findings ledger in `openspec/changes/2026-12-19-run-on-macos/`. The user merged it as is on 2026-12-19, and the PM moved the folder here so that it no longer shows as an open change. The reports are kept unchanged. The open items and the corrections are step 7b, [`follow-up-macos-trial`](../2026-12-20-follow-up-macos-trial/proposal.md).

## What it changed

- On macOS a second start of the app crashed the running app, because the window handle was read on a system that has none. The handover now reads it only on Windows.
- The Dock shows the raccoon icon on macOS.
- `scripts/build-macos-app.sh [--install]` builds a self-contained, ad-hoc signed `Switchyard.app` and can copy it to `/Applications`.
- README and `docs/development.md` describe running on macOS. `CLAUDE.local.md` is ignored.
- The first trial on a real Mac is recorded in the [macOS checklist](../../../../docs/roadmaps/macos-checklist.md).

## What it did not do

No proposal, design, specs or tasks; no code analysis; no check on Windows. The QA recheck of its own QA-006 did not run, and the README's Status paragraph that QA-006 names was not changed.
