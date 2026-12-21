# Proposal

## Why

The graph and the details panel show people only as initials, so the user can't tell authors apart at a glance the way they could in GitKraken. On 2026-12-09 the user postponed avatars, because a picture needs a request to an outside service. On 2026-12-21 they decided to add them, as GitKraken does, but only from services that turn an email into a picture without signing in. Pictures are cached. This is step 8g of the [roadmap](../../../docs/roadmaps/v1.md).

## What Changes

- **Pictures in graph nodes.** A commit node shows the author's picture, clipped to a circle 20 px across, with a ring in the lane's color. Today the node is 18 px. When there is no picture the node shows the initials, as today. Merge and stash nodes don't change.
- **Pictures in the details panel.** A small picture appears before the author's name in the compact summary and in the expanded details, and before the name in each co-author badge.
- **Where pictures come from.** Only sources that need no sign-in:
  - a GitHub noreply email (`<id>+<name>@users.noreply.github.com`) gives the GitHub picture from the account id in the email, and no email is sent;
  - any other email is looked up on Gravatar by the SHA256 hash of the email;
  - nothing else is asked. GitHub searches by email, Google and Microsoft are skipped, because none of them gives a picture for an email without sign-in.
- **Built-in pictures for agents.** Claude and Codex as authors or co-authors get a built-in picture, with no request.
- **A cache.** The local server fetches each picture once, stores it in the data folder and serves it to the interface. It also remembers "no picture" answers. Pictures still show when offline, and the page's security policy doesn't change.
- **A preference.** Pictures are on by default. A command in the command panel switches between pictures and initials. While pictures are off, no request leaves the app.

## Capabilities

### New Capabilities

- `author-pictures`: where a person's picture comes from (built-in agents, GitHub noreply, Gravatar), the cache and how long its answers last, what is sent to outside services, and the preference that turns pictures off.

### Modified Capabilities

- `commit-graph`: two added requirements: a commit node is 20 px and shows the author's picture in place of the initials; the details panel shows pictures of the author and each co-author. The existing "Commit graph" and "Selecting a commit" requirements keep their wording, where initials are now the fallback.

## Non-goals

- Signing in to GitHub, Google, Microsoft or any other service, and lookups that need it, such as GitHub searches by email or pictures of private-repository authors through the GitHub API.
- Libravatar and other avatar services.
- Pictures in other places: the sidebar, the stash rows, the tab bar, the commit form.
- A setting for which services to ask. The preference only turns pictures on or off.
- The next steps of the roadmap: the macOS browser tests (8b), the README pictures (8c), separate development builds (8e) and reliable browser tests (8d).

## Impact

- Core: a new `Avatars/` area for the source rules (the email's normal form, the GitHub noreply form, the Gravatar address, the known agents) and the cache in the data folder; `Preferences.cs` (`AuthorPictures`, on by default); `DataFolder.cs` (the cache folder).
- Server: the author email in the graph rows (`RowDto`), an endpoint that answers a picture or "none" for an email, the outside requests through one `HttpClient` with a handler that tests replace, and the options that carry it, like `UpdateOptions`.
- Interface: the graph node (`graph-row.html`, `graph-geometry.ts`: radius 10), the details panel (`details-panel.html`, co-author badges), a store feature that asks once per email and remembers the answer, the command in `overlays/actions.ts`, and the built-in agent pictures as assets.
- Third-party notices for the agent pictures, if they come from an icon set with a license.
- Docs: `docs/architecture.md` (a new section on author pictures), and the user guide or README if it lists preferences.
- Outside requests: `gravatar.com` and `avatars.githubusercontent.com`, only for authors of the commits shown, and only while pictures are on.
