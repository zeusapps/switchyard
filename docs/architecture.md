# Architecture

Switchyard is a desktop window around an Angular interface that talks to a C# backend on the same machine. The shared decisions are in the [version 1 roadmap](roadmaps/v1.md); how to build and test is in [development.md](development.md).

```
window (WebView2 on Windows, WKWebView on macOS)
  Angular interface
      |  HTTP and SignalR on 127.0.0.1, secret per launch
      v
  local server (ASP.NET Core)  ->  Core: git runner, git search, preferences
```

## Projects

| Project | Holds | May depend on |
|---|---|---|
| `src/ZeusApps.Git.Core` | process runner, git search and version check, preferences, app name and version | nothing but .NET |
| `src/ZeusApps.Git.Server` | local server, access rules, live hub, the embedded interface | Core, ASP.NET Core |
| `src/ZeusApps.Git.Desktop` | the `switchyard` executable: startup, shutdown, window host | Server, the window library |
| `ui/` | Angular interface and its browser tests (`ui/e2e`) | |
| `tests/` | xUnit tests | |

All projects target `net10.0`, so that Windows-only calls cannot slip in. Only Desktop references the window library, behind `IWindowHost`. The window host is replaceable: it opens a window, shows native dialogs and loads an address, and holds no product logic. The library is Photino, pinned to an exact version (`Photino.NET` 4.0.16). The trial below was made with InfiniFrame, which Photino replaces because InfiniFrame never starts the macOS event loop. The library's own log is switched off, because it prints the connect address, and its defaults for certificate errors and browser permissions are switched off too.

The display name, Switchyard, is defined once in `AppInfo` and sent to the interface. The executable is `switchyard`; namespaces and the data folder stay `ZeusApps.Git`.

## Connecting the window

1. The server listens on `127.0.0.1` with a free port.
2. The host opens `/connect?token=...`. The token works once and expires after 60 seconds.
3. The server answers with an HTTP-only, `SameSite=Strict` cookie whose name contains a random ID of the run (cookies are shared between ports of one address), and redirects to `/`.

Every endpoint needs that cookie unless it is marked `PublicEndpoint`. Only the connect exchange and the embedded interface files are marked public; a request that matches no endpoint needs the cookie too. The server also checks `Host`, `Origin` and fetch metadata, and sets a content security policy that allows only the app itself. Secrets live in memory and never in logs or process arguments. The live connection accepts only WebSockets without negotiation.

## Data

Preferences are one JSON file in the data folder (`ZeusApps.Git` under local application data, or `--data-dir`), with the logs and the webview's files. The interface saves them through the server, because the port, and so the browser's own storage, changes at every start. Unknown fields written by a newer build are kept. Known limitation: on macOS the webview keeps its own data (cookies, cache, local storage) in the user's Library folder, not in the data folder, so deleting the data folder does not clear it.

## Interface

```
ui/src/app/
  app/          arranges the areas
  core/         ApiClient (HTTP) and LiveConnection (SignalR): the only code that talks to the backend
  state/        AppStore, made of with-app-info, with-git-status, with-preferences and with-connection
  layout/       tab-bar, workspace (sidebar, main-view, details-panel), git-missing, status-bar
  shared/       resize-handle and theme-picker: inputs and outputs only
```

- Container components inject `AppStore`; presentational components use only `input()` and `output()`. The rules are decision 12 of the roadmap.
- The store's state is protected and derived values are `computed`. Each feature is independent: a failing git check shows its own state and does not stop the live connection, which also tells the backend that the interface is ready.
- Preferences load before the first paint (an app initializer waits for them). A change applies at once and is saved after 300 ms without further changes, so a drag makes one request. A failed save shows "Settings not saved" in the status bar and keeps the running value; it is saved again with the next change or when the connection returns.
- Themes are CSS custom properties in `ui/src/styles/_tokens.scss`, adapted from WorkLog. "System" sets no attribute, so the style sheet follows the operating system by itself; light and dark set `data-theme` on the document. `color-scheme` makes native controls and scrollbars match. A unit test keeps text at a contrast of 4.5:1 or more.
- The layout copes with a window smaller than the 800 by 500 that the host asks for: limits shrink in proportion, and the main view keeps room.
- The live connection retries with growing delays (0.5 s doubling up to 15 s) and never gives up. When it returns, the store reads the app info and git status again.

## Rules for later steps

- Reads are requests. They stop when the request stops.
- Writes and network commands are started by a request that returns at once. They belong to the repository's queue, keyed by git's common folder so that all worktrees share it, and report progress and results over the live connection. Cancelling a write is an explicit action.

## Versions and builds

The assembly version is `Version` from `Directory.Build.props` plus the commit, for example `0.1.0 (58dc2e5)`, or `0.1.0 (58dc2e5, modified)` when the working tree has uncommitted changes or untracked files that are not ignored (`Directory.Build.targets`). Without git or outside a checkout it is the plain version. `scripts/build.ps1` produces the self-contained `win-x64` folder and zip.

## Testing the window

`--no-window` runs only the server and prints the connect address, for Playwright. `--smoke-test` opens the real window, waits until the interface reports ready over the live connection, closes it and exits with 0, or 1 after 30 seconds. CI runs it on Windows and macOS, and the first runs passed on both. It shows that the window opens and connects, not how it looks. On macOS, CI also runs `scripts/macos-window-check.ps1`: it asks System Events for the window's position, sends one key press, and checks that the interface reported input (the line "The interface received input" in the app's log). If the hosted machine refuses System Events access, the script says why in a CI warning and the input check stays open until the trial on a real Mac. In the first run it was not refused: the script found the window on the main screen and the interface received the key press. Playwright uses the installed Edge on Windows and WebKit on macOS. The app has run on macOS in CI but has not been tried by hand on a real Mac; that trial is at milestone C.

## Window host trial

Tried on Windows 11 with InfiniFrame 0.62.1 on .NET 10 (before Photino replaced it; the checks that depend on the library, such as the folder dialog, still have to be repeated with Photino), in a real window that was started by a throwaway program outside the repository. The program served a test page from its own local address and used the app's own window host class (then `InfiniFrameWindowHost`, now `PhotinoWindowHost`) to show it. The page and the program are not part of the product. Display scaling was 150 percent.

| Checked | Result |
|---|---|
| Folder dialog | The app's `PickFolderAsync` opened the system folder dialog (window class `#32770`, with the title that was passed). Closing the dialog from outside, as a cancel does, made the call return null. Choosing a folder was **not** tried, because it needs a person. |
| HTML drag and drop inside the page (`draggable`, `dragstart`, `dragenter`, `dragover`, `drop`, `dragend`) | Worked in the real window: the drop received the dragged data and the source received `dragend`. The input was sent through the browser's debugging port, so it was real browser drag handling in the real window, but not the operating system's drag loop. |
| HTML drag and drop with the real mouse | **Not done.** The test would have moved the user's mouse, and another program's window covered the test window, so the check that the pointer is over the test window stopped it before any input was sent. |
| Dragging a file from Explorer onto the window | **Not tried**; it needs a person. |
| Temporary files path | `SetTemporaryFilesPath` moves the WebView2 user data: after a run, the `EBWebView` folder was inside the data folder under `webview`, and no new folder appeared in the library's default location under the system temporary folder. |
| Window size and position | The library works in physical pixels and per-monitor scaling. A window saved at one display scale is restored at the same logical size on a screen with another scale. |

### Hand trial with Photino on Windows

The user tried the app's window host with Photino on Windows, in a Debug build, with a temporary trial panel (since removed). macOS was not tried; that waits for milestone C.

- **Folder dialog:** it opened, the chosen folder's path came back, and Cancel returned no path.
- **HTML drag and drop from Explorer:** the drop zone highlighted while hovering and the page did not navigate away. A file, a folder and mixed items were each listed with their name, kind and size, and the `dataTransfer` type was `Files`.
- **No real path is exposed to the page:** `fullPath` was `/<name>`, `file.path` was not exposed, `webkitRelativePath` was empty, and `chrome.webview.getFileSystemPath` was not available.

Consequence: dropping a folder from Explorer cannot open it as a repository through the webview. The folder dialog is how repositories get opened. Dragging inside the app (for example branches, roadmap step 9) is unaffected. Catching a drop in the window host is an open question for roadmap step 2.

### Things that are easy to get wrong

- **The WebView2 runtime must be checked before the window library is called.** When it finds no runtime, the library downloads a setup program into the current folder and runs it, waiting without limit. The app asks the loader for the runtime first (`WebViewRuntime`) and stops with a message that says where to get the runtime. Tests and trials never reach the library's installer path.
- **Photino creates the native window only when `WaitForClose` starts.** The screens can be asked, and the saved position applied, only in the window-created handler; before that the library throws "The Photino window hasn't been initialized yet". The window's minimum size is in physical pixels on Windows, so the host asks for 800 by 500 logical units times the display scale.
- **The main thread must be an STA thread.** In a trial without `[STAThread]` the window opened but never loaded its page.
- **A GUI program is not waited for by a shell.** On Windows `switchyard` has no console: start it with `Start-Process -Wait -PassThru` to get its exit code. With `--no-window`, the connect address is printed only when standard output is redirected.
