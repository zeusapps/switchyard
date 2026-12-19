# Design

## Context

See [proposal.md](proposal.md) for the reason. File rows are drawn in `ui/src/app/layout/file-list/` (`file-list.html`, rows from `file-rows.ts`) inside a virtual list, so only the visible rows exist. The diff header is in `ui/src/app/layout/diff-view/diff-view.html`. The local server sets `img-src 'self' data:`, so images from the app's own origin are allowed. The Angular build copies static assets listed in `angular.json`, and `npm run build` already runs small Node scripts after `ng build`. The startup bundle has a budget of 1 MB (warning).

Material Icon Theme 5.41.0 on npm (MIT, no install scripts) contains 1,261 SVG icons (1.0 MB of content, 3.3 MB on disk) and `dist/material-icons.json` (455 kB). That file holds the rules: 2,158 file names, 1,393 extensions, 200 language IDs, 4,694 folder names with their open forms, and `light` overrides for about 260 entries. With its default settings, which the file reflects, the Angular pack is on: `component.ts` and `service.ts` have their own icons.

## Goals / Non-Goals

**Goals:**

- The whole set, so any stack gets its icons, with no measurable cost at startup and no visible layout shift.
- One pure function decides the icon for a name, so the rules are unit tested without a browser.

**Non-Goals:**

- Reproducing VS Code's language detection beyond extensions and names, or the icon set's settings (other packs, custom associations, folder color).

## Decisions

### 1. Pinned development dependency, copied at build time

`material-icon-theme` is added to `ui/package.json` as a development dependency with an exact version. The Angular build copies `node_modules/material-icon-theme/icons/*.svg` to `file-icons/` in the output, and copies the package's `LICENSE` to `file-icons/LICENSE` with a short `file-icons/NOTICE.txt` that names the set and its version. The icons are served by the local server like the other static files.

*Alternatives:* bundling the icons into JavaScript (all 3.3 MB would be parsed, or a split per icon, which multiplies chunks); a sprite sheet (one large download, which defeats loading per type); fetching from a CDN (network access, which the app never needs).

### 2. A compact rules file, made at build time

A Node script in `ui/scripts/` reads the package's `material-icons.json` and writes `file-icons/rules.json`. It keeps only icon names, not paths, with lower-case keys: file names, extensions, folder names and their open forms, and the `light` overrides. It also writes a table from extensions to the language IDs in the rules, for the extensions that only the language rules reach. That table is taken from the extensions that VS Code's built-in languages declare (MIT); the script fails if the table names a language ID that the rules do not have. The script runs in `npm run build`; the browser tests use the built output, so tests and the package use the same file. The script fails when a section it expects is missing from the package's rules, and when a rule names an icon that has no SVG file, so a package update cannot quietly lose icons. Its size is measured and recorded.

*Alternative:* resolving in the browser from the full 455 kB file (larger, with paths that the app does not need), or on the server (a request per name).

### 3. The resolver and where the rules live

A pure function `iconFor(path, kind, mode, rules)` lower-cases the path. For a file it tries, in order: the parent folder with the file name (`.devcontainer/devcontainer.json`), then the exact file name; each extension from the longest compound one (`a.b.c.ts` tries `b.c.ts`, `c.ts`, `ts`); the language table for the last extension; and otherwise `file`. For a folder it tries the parent folder with the folder name (`.github/workflows`), then the folder name, in the open or closed form, otherwise `folder` or `folder-open`. In light mode the light rules are tried first at each step, as VS Code applies them.

The rules are state that many components need, so they live in a store feature of their own, `withFileIcons`, per the shared state rules. It loads `rules.json` once through a service that only fetches, on first use, and keeps the rules or a failure that lasts for the session. The store exposes a computed function that applies the current color mode, including a preview of the other mode. The file list and the diff header compute the icon name only for the rows they draw, never in the row model for all files, and pass it to the icon element as an input. Until the rules load the name is empty.

*Alternative:* a stateful service injected by each row (Analysis 1, ANALYSIS-002), which would be the only component to read core state directly.

### 4. Drawing

A small presentational component, with the icon name as its only input, draws `<img src="file-icons/<name>.svg" alt="" aria-hidden="true" width="16" height="16" draggable="false">` inside a fixed 16 px box, or the empty box while there is no icon or an image fails. The browser fetches an icon when its first row is drawn and keeps it in its memory cache, so each icon loads once while the app runs; the test counts the requests in Edge and in WebKit for Windows. The server sends `no-store` on every response; if an engine fetches an icon again, the server sends a long cache lifetime for `file-icons/` only, which is safe because the files change only with the app version. The file list places it between the status badge (and its gap) and the name; folder rows place it before the folder name. The diff header places it before the path. Unchanged rows dim the icon with the row's opacity.

*Alternative:* inline SVG (each row would carry the SVG markup, and icons with gradients reuse `id`s, which would collide in one page).

### 5. Color mode

The store's icon function reads the current color mode from the theme state, including a preview of a theme of the other mode from step 5, so the icons follow the preview as the rest of the window does.

## Risks / Trade-offs

- [The package folder grows by about 3.5 MB] → Measured and recorded in `docs/architecture.md`. The user accepted the whole set for stack independence.
- [A rule change in a later version of the set changes icons] → The version is pinned, and an update is a deliberate change with the unit tests of decision 3 as a guard.
- [Brand logos among the icons] → They ship under the set's MIT license, as in VS Code. The app makes no other use of them.
- [Many distinct types in one large folder cause many small requests] → Only drawn rows request icons, and each icon once. The 20,000-file browser test checks scrolling and counts requests.
- [The language table can drift from VS Code] → It only fills gaps after names and extensions; a missing entry falls back to the generic icon.
- [Rare differences from VS Code, which detects some languages by file name patterns (`Jenkinsfile.prod`, 19 cases) and breaks one light-mode tie differently (`*.pdm.toml`)] → Recorded as a known limitation.

## Migration Plan

None. The change only adds static files and a decorative element. Rollback is removing the component and the dependency.
