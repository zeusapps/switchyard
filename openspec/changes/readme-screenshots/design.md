# Design

## Context

The browser tests already take review pictures against the real backend with no window (`look-screenshots.spec.ts` and others): they skip unless `SWITCHYARD_SCREENSHOT_DIR` names a folder, and `ui/e2e/repository.ts` has `createDemoRepository` and `Sandbox` to build throwaway repositories with fictional authors. The profile forbids pictures of the user's screen or repositories.

## Goals / Non-Goals

**Goals:** pictures that show the app as a visitor would use it, taken again by one command, from a repository that the script builds.

**Non-Goals:** the native window frame; pictures from a Mac.

## Decisions

The user is asleep while this is built. Each decision below is a choice made in the user's place. The user said there is nothing to judge at gate B and that the pictures can be changed later if they do not like them (2026-12-21).

1. **The interface without the window frame.** The pictures come from the browser-test harness, the same interface the window shows, without the title bar. Alternative: the real window. It would need a screen capture of a desktop, which the profile's safety rules and the night's unattended run make risky.
2. **Four views, light and dark (8 pictures):**
   - the graph with branches and tags and the details panel of a commit with a co-author;
   - a side-by-side code diff with syntax highlighting;
   - a rendered Markdown diff with added, changed and removed passages;
   - the working tree with a partly staged file and the commit box holding a message.
3. **The reader's color scheme.** The README uses `<picture>` with a `prefers-color-scheme: dark` source, which GitHub supports, so each view shows once, in the reader's scheme.
4. **Size.** Viewport 1280 × 800 at device scale 2, so that the pictures stay sharp on high-density screens. If the 8 files together exceed 4 MB, scale 1 is used instead, and the design records it.
5. **Demo content.** A small fictional web project ("demo-app") with the fictional authors of `repository.ts` (`example.test` addresses), branches, tags, a merge, and a co-author line for Claude (`noreply@anthropic.com`), which shows the built-in mark. No request leaves the machine: author pictures other than the built-in marks show initials, because the capture runs without network lookups.
6. **The default themes,** not the VS Code themes, and the raccoon at rest in his corner.
7. **README text.** The user asked on 2026-12-21 to review the README's description and update it where needed. The opening description is checked against what the app does now. The Status section, which still says steps 1 to 7, is rewritten to the current state (step 8g and the releases). The rest of the README keeps its content, but a fact that is no longer true is corrected.

## Risks / Trade-offs

- [Pictures go stale when the look changes] → The script takes them again; `docs/development.md` says when to run it.
- [The repository grows by a few MB of PNG files] → The 4 MB budget, and new pictures only when the look changes.
- [Fonts on the capture machine] → Windows fonts; the README says the pictures are from Windows.
