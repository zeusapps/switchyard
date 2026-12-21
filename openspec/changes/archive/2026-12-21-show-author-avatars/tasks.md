# Tasks

## 1. Records (PM)

- [x] 1.1 Add step 8g to `docs/roadmaps/v1.md` with the user's decisions of 2026-12-21: pictures from Gravatar and GitHub, cached; only services that turn an email into a picture without sign-in; 20 px nodes; built-in pictures for Claude and Codex; this step goes next. Mark the 2026-12-09 open question as decided. Verified by reading the roadmap row and the open-questions table.

## 2. Sources, cache and endpoints (developer)

- [x] 2.1 The source rules in `ZeusApps.Git.Core/Avatars/` (design decision 2): the email's normal form, the known-agent table, the GitHub noreply form with an id, and the Gravatar address with the SHA256 hash. For Codex, find the identity that Codex writes in its co-author trailer, from Codex's current documentation or from a commit that Codex makes in a disposable repository, and write the source in the handoff. If no identity is confirmed, leave Codex out of the table and say so. Verified by Core unit tests for each rule, including ` Ann@Example.COM `, the noreply form with and without an id, and an email without `@`.
- [x] 2.2 The `AuthorPictures` preference (on by default, read as on from an older `preferences.json`) and `DataFolder.AvatarsFolder`. Verified by the preferences tests: default, round trip, and an old file without the key.
- [x] 2.3 The cache and the fetcher (design decisions 3 and 4): files under the key, 7 days for a picture, 1 day for "no picture", stale answers served while one background fetch runs, failures not stored and not asked again for 10 minutes, at most 4 requests at once, one shared request per email, no cookies, the user agent, an 8-second timeout, and `TimeProvider` for time. Verified by server tests with a fake handler and a fake time provider, one test per behavior: hit, 404, failure, expiry of each kind, the background fetch, a damaged `.json`, one request for many asks, and no `Cookie` or `Authorization` header.
- [x] 2.4 The endpoints `GET /api/avatars/lookup` and `GET /api/avatars/<key>` (design decision 1) behind the session cookie, with `Cache-Control: private, max-age=3600` on the picture. While the preference is off, lookup answers `none` and the fake handler sees no request. Verified by server tests for picture, agent, none, an unknown key (404), pictures off, and a missing session cookie.
- [x] 2.5 `docs/architecture.md`: a section "Author pictures (step 8g)" with the sources, the cache, the endpoints, what leaves the app, and the known limitations (a new Gravatar appears within a day; the older noreply form goes to Gravatar). Verified by the PM reading it against the design.

## 3. Interface (developer)

- [x] 3.1 The store feature `with-author-pictures` (design decision 5) and the command "Show author initials instead of pictures" / "Show author pictures" in `overlays/actions.ts`, saved in preferences. Verified by unit tests: one lookup per email, the states, turning off empties the map and sends nothing, and the command's title in both states.
- [x] 3.2 The graph node (design decision 6): `NODE_RADIUS` 10, the picture clipped to the circle with a 2 px ring in the lane's color, initials when there is no picture or pictures are off, and merge and stash nodes unchanged. Rows ask only for their own author. Verified by unit tests of the node and of the geometry, and by the existing graph specs updated for the new radius.
- [x] 3.3 The details panel (design decision 7): a 20 px picture before the author's name in the compact summary and the expanded details, and a 16 px picture in each co-author badge, with initials in the same circle when there is no picture. Verified by unit tests of the panel and the badges.
- [x] 3.4 The built-in pictures (design decision 8): Claude's `claude.svg` from Material Icon Theme, and the Codex picture from Bootstrap Icons' `openai` icon, on a neutral round background, with the Bootstrap Icons license added to `third-party-licenses`. If task 2.1 confirmed no Codex identity, ship only Claude's. Verified by a unit test of the agent pictures and by the license file being listed in the release's notices.
- [x] 3.5 Browser tests against the real backend, with `page.route` answering `/api/avatars/**` (design decision 9): a node with a picture and a node with initials; the compact summary and the expanded details with the author's picture and a Claude co-author badge; a co-author without a picture; the command turns pictures off at once and the choice survives a reload. Run the specs of the graph and the details panel in Edge and in WebKit for Windows. Light and dark screenshots of the graph and the details panel with pictures. Verified by the named specs passing and the screenshots in the change's `screenshots/`.

## 4. Acceptance

- [x] 4.1 Release build with 0 warnings, the format check, the .NET and interface unit suites, and the affected browser specs (developer). The full browser suite once, in QA. A manual trial in the real window with a disposable `--data-dir`, on a repository the check created, and with network on, which shows a real Gravatar or GitHub picture and works offline after a restart. Map every scenario to evidence.
- [x] 4.2 Update step 8g's status in `docs/roadmaps/v1.md` with the date and "macOS check open", and add the Mac items to `docs/roadmaps/macos-checklist.md`. Verified by reading both files.

## Workflow follow-up

- Gate B: a trial package and a short trial script for the user.
- Push, CI (`Validate`), merge into `main`, then archive the change.
