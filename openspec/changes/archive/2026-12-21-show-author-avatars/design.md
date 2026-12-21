# Design

## Context

See proposal.md for the motivation and specs/ for the behavior.

- A commit node is an SVG circle with radius `NODE_RADIUS = 9` (`ui/src/app/layout/graph/graph-geometry.ts`). It is filled with the lane's color, with the initials drawn as text on top (`graph-row.html`). The row height is 26 px.
- The details panel shows the author in three places (compact summary, "Author", "Author and committer") and co-authors as badges (`details-panel.html`, `co-authors.ts`).
- The page's policy allows images only from the app itself (`img-src 'self' data:`, `LocalServer.cs`).
- The only outside requests so far are the update check (`Server/Updates/`). It uses one `HttpClient`, built from a handler in `UpdateOptions` that tests replace with `FakeFeed`.
- Preferences are one JSON file in the data folder (`Preferences.cs`, `PreferencesStore.cs`). The update check's on and off is a command in `overlays/actions.ts`, and this change follows that pattern.

## Goals / Non-Goals

**Goals:**

- One place, the server, decides what leaves the app, so the page's policy stays as it is and the privacy rules can be tested in .NET.
- Pictures cost nothing for long histories: work grows with the number of different people the user sees, not with the number of commits.

**Non-Goals:**

- Resizing or re-encoding pictures in the app. Each picture is stored as the service sent it, at one size.
- Removing the cache from the disk when pictures are turned off.

## Decisions

### 1. The server fetches and caches; the interface asks the server

There are two endpoints, both behind the session cookie like every endpoint:

- `GET /api/avatars/lookup?email=<email>` answers JSON: `{ "kind": "picture", "key": "<key>" }`, `{ "kind": "agent", "agent": "claude" | "codex" }` or `{ "kind": "none" }`. It waits for the cache or the outside request, up to its timeout. While pictures are off it answers `none` and asks nothing.
- `GET /api/avatars/<key>` answers the cached picture's bytes with their content type, or 404. The URL holds the key, not the email.

The interface never asks an outside address.

*Alternative:* load `gravatar.com` straight in the page. That needs a wider `img-src`, leaks the page's requests to the services, and leaves no cache when offline. Rejected.

### 2. Source rules in Core, free of HTTP

`ZeusApps.Git.Core/Avatars/` holds pure functions with unit tests:

- The normal form of an email is the email trimmed and lowercased.
- A known agent comes from a small table of exact identities: Claude is `noreply@anthropic.com`. Codex is `noreply@openai.com`: the trailer `Co-authored-by: Codex <noreply@openai.com>` that Codex's own instructions require (openai/codex, `codex-rs/ext/git-attribution/src/world_state.rs`). A name alone never matches.
- The GitHub noreply form is `<digits>+<login>@users.noreply.github.com`, which gives `https://avatars.githubusercontent.com/u/<digits>?s=60&v=4`. The older form without digits (`<login>@users.noreply.github.com`) has no id, so it goes to Gravatar.
- The Gravatar address is `https://gravatar.com/avatar/<sha256 hex of the normal form>?s=60&d=404`. A 404 means "no picture".

Each picture is fetched at 60 px, three times the 20 px it is shown at, so it stays sharp on high-density screens. Agents' built-in pictures are SVG files in the interface's assets. The lookup names the agent, and the interface shows its asset. The table of identities lives only in Core.

*Alternative for agents:* the server serves the SVG. Then the interface can't place it on a background for the theme, so this is rejected.

### 3. The cache in the data folder

The cache is `avatars/` in the data folder (`DataFolder.AvatarsFolder(dataFolder)`, a method like `PreferencesFile`). A picture is `<key>.img` with `<key>.json` beside it, holding the content type, when it was fetched, and whether there is a picture. The key is the SHA256 hex of the email's normal form, so no email appears in a file name.

- A picture is good for 7 days and a "no picture" answer for 1 day. After that, the old answer is still served, and one fetch runs in the background (stale while revalidating).
- A failed request (no network, a timeout of 8 seconds, any status other than 200 or 404) stores nothing. That email isn't asked again for 10 minutes, kept in memory only.
- A missing or damaged `.json` counts as no answer. The files are written to a temporary name first and then renamed, so two copies of the app never read half a file.
- A picture is stored only when its type is `image/*` and it is at most 1 MB; anything else is not stored. Redirects are followed at most 3 times.
- Log lines name only the first 12 characters of the key and the exception's type.
- Time comes from `TimeProvider`, so the tests need no clock.

### 4. Requests that leave the app

One `HttpClient` for pictures is built from the handler of `AvatarOptions` (a property of `LocalServerOptions`, like `UpdateOptions`), with no cookie container and no default credentials. The user agent is `Switchyard/<version>`. At most 4 requests run at once, and the requests for one email share one task. The interface asks only for the authors of the rows in the virtual scroller's rendered range and for the selected commit's people. That covers the spec's limit on what leaves the app.

### 5. The interface remembers each answer once per session

A store feature, `with-author-pictures`, maps the normal form of an email to `unknown | loading | picture | none | agent:<name>`. A row or a panel that shows a person calls `want(email)`. The first call for an email sends the lookup; later calls read the map. For a picture, the store keeps the URL `/api/avatars/<key>`, and the browser's cache keeps the bytes, because the server sets `Cache-Control: private, max-age=3600` on it. So a row that scrolls back into view sends nothing.

The lookup answers `none` both for "no picture" and for a failed request. The store keeps a `none` answer for 10 minutes; after that, it asks again the next time that person is shown. `picture` and `agent` answers last for the session. Lookups are local and answered from the server's cache, so a repeated lookup sends nothing outside. The store's clock is injectable, so the test needs no wall time.

A graph row needs its author's email to ask. The server's graph row (`RowDto`) carries `AuthorEmail` from Core's `GraphRow`, with an empty string for stash rows. The interface keeps it the way it keeps the shared author name, so a long history holds no extra copy for each row. Fetching the details of each row was rejected, because it makes one request per row.

Turning pictures off sets the preference `authorPictures: false`, empties the map, and makes every place show initials. Turning them on again starts asking afresh.

### 6. The node: a 20 px circle with a ring

`NODE_RADIUS` becomes 10 and `MERGE_NODE_RADIUS` stays 5. With a picture, the node is an SVG `<image>` clipped to the circle, with a 2 px ring in the lane's color on top, so the lane stays readable. Without a picture, the node is today's filled circle with initials. The initials' font size stays as it is. The row height of 26 px stays, so the graph's line geometry doesn't change.

*Alternative:* 24 px with taller rows. Rejected, because it changes the density of the whole graph. The user chose 20 px.

### 7. Details panel

The author gets a 20 px round picture before the name in the compact summary and the expanded details. The committer, when different, gets none. A co-author badge gets a 16 px picture before the name, after the "Co-author" label. Without a picture, the same circle shows the initials, in the color that the node of that person would have outside a lane: the neutral surface color.

### 8. Built-in agent pictures

- Claude: `claude.svg` from Material Icon Theme, which the app already ships with its license.
- Codex: the `openai` icon from Bootstrap Icons (MIT). Its license text goes into `third-party-licenses` with the release's other notices.

Both are copied as single SVG files into the interface's assets, not as package dependencies. The pictures sit on a neutral round background that works in light and dark.

### 9. Tests

- .NET: the source rules as unit tests; the cache and the endpoint with a fake handler and a fake `TimeProvider` (hit, 404, failure not stored, expiry, the background fetch, pictures off sends nothing, one request per email, no cookie header). One test per behavior, as the profile asks.
- Interface unit tests: the store's states, the node with and without a picture, and the co-author badge.
- Browser tests: `page.route` answers `/api/avatars/**` with a fixture picture for one email and `none` for the rest, against the real backend. This covers the node, the details panel, the command and the preference after a reload. The server's own outside requests are not reached from the browser tests.
- Screenshots of the changed graph and details panel in light and dark, as the profile asks.

## Risks / Trade-offs

- [Gravatar learns the email hashes of the authors whose commits the user views, also in work repositories] → Pictures can be turned off with one command, and the user chose on by default. The repository's name and the commits are never sent.
- [A hash of an email can be reversed for common addresses] → Accepted. It is how Gravatar works, and the user chose Gravatar.
- [A person who adds a Gravatar later appears only after a day] → Known limitation, a one-line note in `docs/architecture.md`.
- [A 20 px face is small] → The user chose 20 px; the 60 px source keeps it sharp. Hovering shows the name as today.
- [Changing `NODE_RADIUS` moves the lines into the node by one pixel] → The geometry tests and the graph's browser specs cover the node's edge, and the developer updates them.
- [Codex writes no trailer, or a varied one] → Without a confirmed identity, Codex gets no built-in picture. The developer reports this instead of guessing, and the PM brings it to the user.

## Migration Plan

`authorPictures` is a new preference with a default, so an older `preferences.json` reads as on. The cache folder is created when the first picture arrives. Rolling back to an older build ignores the preference and the folder.
