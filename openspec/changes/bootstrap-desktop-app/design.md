# Design

## Context

See proposal.md for motivation and the [roadmap](../../../docs/roadmaps/v1.md) for the shared decisions on the host, server, git and platforms.

The window host was tried on Windows 11 on 2026-12-08 with a throwaway program: InfiniFrame 0.62.1 on .NET 10, showing a page from a local server.

| Checked | Result |
|---|---|
| Page load, strict HTTP-only cookie, WebSocket | Worked, 1.1-1.5 s from creating the window to the page's reply |
| System dark theme visible to the page | Worked |
| Closing the window from code | Worked, process ended normally |
| Self-contained `win-x64` folder | Worked, 110 MB |
| `osx-arm64` publish from Windows | Built, native library included; **not run** |
| Folder dialog, real drag and drop | **Not tried** |

The README on the project's main branch no longer matches the 0.62.1 API, so upgrades will need code changes.

## Goals / Non-Goals

**Goals:**
- One path through every layer (window, interface, server, git process) that later steps extend.
- Evidence that the window works on macOS without owning a Mac.

**Non-Goals:**
- A general plugin or command framework. Store features for repository data come with step 2.
- Protection from programs already running as the same user with access to the app's memory or files.

## Decisions

### 1. Three projects

```
src/ZeusApps.Git.Core      git process runner, executable search, preferences; no ASP.NET or window
src/ZeusApps.Git.Server    local server, access rules, live hub, embedded interface
src/ZeusApps.Git.Desktop   executable: window host, startup and shutdown
ui/                        Angular project
tests/                     xUnit tests; Playwright tests live in ui/e2e
```

All projects target `net10.0`, not `net10.0-windows`, so that Windows-only calls cannot slip in unnoticed. Only `Desktop` references Photino, behind one small interface: run until closed, pick a folder, read and restore window placement.

*Alternative:* a single project, as in WorkLog. Rejected because the compiler would not then keep the window library out of the rest.

### 2. Photino, pinned to an exact version

*(Replaces InfiniFrame, the first choice; decided on 2026-12-08 during the change.)* InfiniFrame 0.62.1 passed the Windows trial above, but it is not usable on macOS:

- A user reported that on Apple Silicon its window never appears ([issue 437](https://github.com/InfiniLore/InfiniFrame/issues/437)), and no fixed version is released.
- Its source explains why: it never starts the macOS application event loop, which also delivers mouse and keyboard input. Page loading does not need that loop, so a smoke test could pass with an unusable window.

Photino 4.0.16 starts the event loop. The same trial on Windows 11 passed: page, cookie, WebSocket, dark theme, window position, webview data folder and closing, with 0.7 s from creating the window to the page's reply. It has not been run on macOS by us.

The price is a library with no release since January 2025. The interface in decision 1 limits another switch to one project, and InfiniFrame can be reconsidered when a version fixes macOS. Like InfiniFrame, Photino downloads and runs the WebView2 installer when it finds no runtime, so the app's own check stays.

Messages go over HTTP and SignalR, not the library's bridge. They work in any host and in a plain browser during tests.

*Alternatives:* starting the macOS event loop ourselves around InfiniFrame would mean maintaining native macOS code without a Mac. WebView2 in WPF has no macOS version. Electron and Tauri would add a second backend runtime or language next to C#.

### 3. Connecting the window

1. The server starts on `127.0.0.1`, port 0.
2. The host opens `/connect?token=<single-use token>`, valid for 60 seconds.
3. The server exchanges it for an HTTP-only, `SameSite=Strict` session cookie and redirects to `/`.

Cookies are shared between ports of one address, so the cookie name includes a random ID for the run. Secrets are 32 random bytes, kept in memory and compared in constant time. Host, origin and fetch-metadata checks and the content security policy follow WorkLog's `DashboardHost`. Unlike WorkLog, nothing survives a restart, because the app always opens its own window.

*Alternative:* a custom URL scheme instead of a port. Rejected because Photino has an open issue about `fetch` with custom schemes, it would tie the interface to the host, and SignalR needs a server anyway.

### 4. Finding and running git

The search order is `PATH`, then standard locations: `Program Files\Git` and the per-user install on Windows; Homebrew folders and the Xcode tools on macOS. The fixed locations matter because macOS apps started from Finder do not get the terminal's `PATH`, and a running Windows app does not see a changed one. `/usr/bin/git` on macOS can be a stub that opens an installer, so it is used only when `xcode-select -p` succeeds.

The process runner takes an argument list, a working folder, a cancellation token and optional input. It reads output and errors concurrently as bytes, ends the whole process tree on cancellation, and disables terminal prompts. Step 1 only runs `git --version` through it.

### 5. Preferences

One JSON file in the data folder, written to a temporary file and then moved into place. The default folder is `ZeusApps.Git` under the user's local application data; `--data-dir` changes it. On Windows, webview files also go there, so that a test run cannot touch the user's profile. On macOS, Photino offers no setting for WebKit's data store, so webview data stays under the user's Library folder; this is a known limitation. The interface saves preferences through the server, not in browser storage, because the port, and so the browser's storage area, changes at each start.

### 6. Testing the window without a Mac

Two startup options serve tests:

- `--no-window` runs only the server and prints the connect address, for Playwright. This is the only case in which a token is printed, and it is single-use.
- `--smoke-test` opens the real window, waits until the interface reports over the live connection that it is ready, closes the window, and returns 0, or 1 after a timeout.

CI runs the smoke test on Windows and macOS. This shows that the window's page loads and connects. On macOS, CI also checks that the window is on screen and tries to send it one key press or click that the page must report. If the hosted machine does not allow that, real input on macOS stays unverified until the milestone C trial. It does not cover appearance, drag and drop or dialogs; those stay open until the trial at milestone C. Playwright runs Chromium on Windows and WebKit on macOS. WebKit is close to the macOS webview but not identical.

### 7. Interface

Angular 21, standalone components, signals and SCSS, as in WorkLog. Component and state rules are shared decision 12 of the roadmap. For this step:

```
ui/src/app/
  app                      arranges the areas, nothing else
  core/                    API client, live connection
  state/                   AppStore and its features: app info, git status, preferences, connection
  layout/                  tab bar, sidebar, main view, details panel, status bar
  shared/                  reusable presentational parts: resize handle, theme picker
```

The store is one root `signalStore` composed of `with<Name>` features, so steps 2-11 add features without reshaping it. NgRx's action and reducer store (`@ngrx/store`) was considered; SignalStore needs less code for the same separation and matches WorkLog.

Theme colors are CSS custom properties, adapted from WorkLog's tokens so that the apps look related. The production build is embedded in the server assembly, as WorkLog does. The display name, Switchyard, is defined once in C# and sent to the interface. The executable is `switchyard`; namespaces and the data folder stay `ZeusApps.Git`.

### 8. Line endings and scripts

`.gitattributes` normalizes text to LF, and `.editorconfig` uses LF, unlike Bell Tower's CRLF, because macOS builds the same files. Scripts are PowerShell 7, which runs on both systems and is already used in the other repositories.

### 9. Agent workflow

The roles, templates and delegation workflow are copied from Bell Tower and adapted: commands, layout, safety rules and parity scope change, and Bell Tower's tray, hook and session rules are removed. This comes first, so that the rest of the change is delivered through it.

A PM role is added *(requested by the user on 2026-12-08)*. The main session takes it, because it is the one that talks to the user and launches specialists; a PM subagent could only pass messages along. In Claude Code the role is an output style, which is part of the system prompt and leaves the specialists alone. A skill would apply only when invoked, and the `agent` setting would replace Claude Code's whole system prompt. Codex gets the role through `AGENTS.md`. Review depth follows WorkLog's newer tiers, so that a small fix does not need two full reviews.

## Risks / Trade-offs

- [Photino may be abandoned] → Exact version, one project that uses it, InfiniFrame as a later candidate.
- [Photino downloads and runs the WebView2 installer from the current folder when it finds no runtime] → The app checks for the runtime first, and reports it as missing without calling the library.
- [The macOS window fails in ways CI cannot show] → Smoke test now, WebKit tests from the start, and a planned round of fixes after the milestone C trial.
- [CI machines may not allow a window] → If the smoke test cannot run on the hosted macOS machine, record the exact reason and ask the user whether to accept the gap or try the friend's Mac earlier.
- [110 MB build] → Acceptable for personal use; step 12 can look at trimming.
- [A work machine may block unsigned programs] → Not checked in this change. The roadmap asks for a try at milestone A, when the app is useful there.
