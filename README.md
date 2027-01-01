# Switchyard

A small desktop git client for personal use. It shows a commit graph with author pictures and a sidebar of branches, remotes, worktrees, stashes and tags; reviews code and rendered Markdown changes; ignores untracked files, stages by file, hunk and line and commits, with messages that Claude Code or Codex can draft from the staged diff; fetches, pulls and pushes; and manages branches, tags and stashes, with merges and rebases by drag and drop. It has light and dark looks and VS Code color themes. It runs as a native window on Windows and macOS, with an Angular interface and a C# backend, and uses the git that is installed on the computer.

## Pictures

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme/graph-dark.png">
  <img alt="The commit graph with branches, tags and a merge, and the details of a commit with a Claude co-author" src="docs/images/readme/graph-light.png">
</picture>

The graph, with the sidebar and the details of a commit.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme/diff-code-dark.png">
  <img alt="A side-by-side diff of a TypeScript file with syntax highlighting" src="docs/images/readme/diff-code-light.png">
</picture>

A side-by-side code diff.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme/diff-markdown-dark.png">
  <img alt="A rendered Markdown diff with added, changed and removed passages marked" src="docs/images/readme/diff-markdown-light.png">
</picture>

A rendered Markdown diff, with added, changed and removed passages marked.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme/staging-dark.png">
  <img alt="The working tree with a file staged in part and a drafted commit message" src="docs/images/readme/staging-light.png">
</picture>

Staging and committing, with a drafted message.

The pictures come from Windows, on a made-up demo repository. `./scripts/readme-screenshots.ps1` takes them again.

## Status

Version 0.1 is released for Windows: an installable ZIP on [the releases page](https://github.com/zeusapps/switchyard/releases) that updates itself from inside the app ([installation](docs/installation.md)). Of the [version 1 roadmap](docs/roadmaps/v1.md), steps 1 to 8 are done (the window, graph and sidebar; reviewing code and Markdown changes; look, themes and file icons; staging and committing; drafted commit messages; fetch, pull, push, branches, tags and stashes), and so are 8a (the first release), 8a1, 8b (the macOS browser tests), 8c (these pictures), 8d (reliable browser tests), 8e (separate development builds), 8f, 8g (author pictures), 8h (updating any branch without a checkout), 8i (renaming tabs), 9 (worktree tabs in groups), 9a and 9c (removing and creating worktrees), 9b (a badge for agent sessions in worktrees), 9d (one history in memory for the tabs of a repository), 9e (protected linked folders), 9f (faster tests), 10 (merging, rebasing and drag and drop), 10a (keyboard operation), 10b (collapsing the side panels), 10c (zoom in pictures), 10d, 10e (the file list keeps its cursor in view), 10f (the OpenSpec view) and 10g (releases that do not wait for macOS). Still planned: the other worktrees in a tab's graph (9g), conflict resolution (11), comments on changes (12) and a macOS app for other Macs (13).

Windows is the daily platform. macOS was tried by hand on a real Mac (Apple silicon) with Claude Code on 2026-12-19, and several Mac checks are still open. The macOS build and the browser tests, in WebKit, run on GitHub's hosted Mac for every push to a branch. Codex has not been tried on a Mac.

## Keyboard

The app can be used by keys alone. `Ctrl` below is `Cmd` on a Mac. These are the default keys, and they are a first draft.

There are two key layouts. To switch, run "Choose the key layout" from the command panel (`Ctrl+P`), or choose one on the shortcuts screen (`F1`). "Default" is the table below. "Left hand (WASD)" adds these keys and keeps the default ones: `W` and `S` for the previous and the next change, `Q` and `E` for the previous and the next file, `Shift+W` and `Shift+S` to scroll, `A`, `D` and `C` for the main view, the changed files and the commit message, and `G` without `Ctrl` for the Git series.

| What | Key |
| --- | --- |
| Go to the uncommitted changes | `Ctrl` with the key left of `1` (on a Mac `Cmd+0`) |
| Move in the changed files, which shows each file at once | `Up`, `Down` |
| Go into the file's changes, and go back | `Right` or `Enter`, `Left` or `Esc` |
| Next and previous change, also across files | `Ctrl+Down`, `Ctrl+Up` |
| Next and previous file | `Alt+Down`, `Alt+Up` |
| Whole file or only the changes; side by side or one column | `F`; `V` |
| The file list as a tree or a flat list; OpenSpec; All files (from anywhere but a text field) | `T`; `O`; `L` |
| In a picture's preview: zoom in, zoom out, fit, fit to the width, actual size | `=` or `+`, `-`, `0`, `2`, `1` |
| Move inside a zoomed picture | the arrow keys |
| Scroll the changes down and up, from the file list too | `Ctrl+Shift+Down`, `Ctrl+Shift+Up` |
| Stage or unstage the file, also from inside its changes | `Space` |
| Stage or unstage one change or the chosen lines, inside the changes | `Shift+Space` |
| Discard, after a question | `Delete` (on a Mac `Backspace`) |
| Go to the commit message, and commit from there | `Ctrl+Enter` |
| Fetch, pull, push, new branch, stash, unstash | `Ctrl+G`, then `F`, `D`, `P`, `B`, `H`, `U` |
| Sidebar, main view, changed files, commit message | `Alt+1` to `Alt+4` (on a Mac `Cmd+1` to `Cmd+4`) |
| Collapse or open the sidebar, the details panel, both | `Ctrl+B`, `Ctrl+Alt+B`, `Ctrl+Shift+B` (on a Mac with `Cmd`) |
| Next and previous panel | `F6`, `Shift+F6` |
| Next and previous tab (repository or worktree) | `Ctrl+Tab`, `Ctrl+Shift+Tab` |
| The command panel | `Ctrl+P` |
| All shortcuts, with a filter | `F1` or `Ctrl+/` |

Buttons and menu entries show their keys, and the buttons whose key starts with `Ctrl` or `Alt` light up while you hold it. The buttons of dialogs show `Esc` and `Enter` where these keys press them. To change a key, run "Open key file" from the command panel, edit `keymap.json`, and run "Reload key map"; no new build is needed. The file applies over the chosen layout. If it gives `T`, `O` or `L` to another command of the whole window, the app shows a notice and leaves that entry out. The details are in ["The keyboard" of the architecture notes](docs/architecture.md).

## OpenSpec

In a checkout that has an OpenSpec folder, the file list has a fourth view, OpenSpec, between Tree and All files. It shows the folder as it is on the disk now, also where git ignores it or where it is a link. The change of the current worktree stands first and open, marked "current", with its task progress; then come the other changes, the specs and the archive. The change of a worktree is found by name: the name of the worktree's folder, else the branch, else a ticket such as `DEP-123` that one change shares with the folder's name or the branch. A file opens read only, a Markdown file rendered, and the next and previous file go through the files of its folder. The list follows the disk, so a task that an agent checks shows without a reload. The view stages and discards nothing; staging stays in List and Tree.

The folder is `openspec` at the top of the checkout. Where it has another place, run "Set the OpenSpec folder" from the command panel and give a path from the top of the checkout. It holds for every worktree of the repository and cannot leave the checkout.

## SSH keys

Fetch, pull and push have no terminal to ask in. A remote that uses SSH works when the key has no passphrase or is already loaded in the ssh agent (`ssh-add`); a key with a passphrase that is not in the agent makes the operation fail. Only on macOS, when the app was started from a Terminal, ssh may instead ask and wait for the passphrase in that terminal until you press Cancel; on Windows the app has no console, so git fails with ssh's message. HTTPS remotes sign in through git's credential helper.

## Build and run

Needs the .NET 10 SDK, 10.0.115 or a later 10.0.1xx patch, Node.js 24 and PowerShell 7.

```powershell
dotnet restore --locked-mode
dotnet build -c Release --no-restore
dotnet run -c Release --no-build --project src/ZeusApps.Git.Desktop -- --data-dir <a folder for the app's data>
```

To make a folder you can copy to another Windows machine (no .NET or Node.js needed there):

```powershell
./scripts/build.ps1
```

The folder and zip appear under `artifacts/`. `./scripts/package.ps1` makes the installable release for the version in `Directory.Build.props` (a clean working tree is required) under `artifacts/releases/`: a ZIP with the launcher, `versions/<version>/` and the licenses, its SHA-256 file and the release description. The window needs the WebView2 runtime, which comes with Windows 11. Without `--data-dir`, a release (a package made by `package.ps1` without `-AllowDirty` or a trial feed, running from its installation) keeps preferences and logs in `ZeusApps.Git` under your local application data. Every other copy, such as `dotnet run` or the `build.ps1` folder, is a development build and uses `ZeusApps.Git.Development` there (`~/Library/Application Support/ZeusApps.Git.Development` on macOS).

## macOS

The restore, build and run commands above work on macOS too, without PowerShell. `./scripts/build.ps1` is Windows-only and needs PowerShell 7; on macOS use `./scripts/build-macos-app.sh [--install]` below, a bash script that needs no PowerShell. If the SDK came from `dotnet-install.sh` (in `~/.dotnet`) or Node.js 24 from Homebrew's keg-only `node@24`, put them on `PATH` first:

```bash
export DOTNET_ROOT="$HOME/.dotnet" PATH="$HOME/.dotnet:/opt/homebrew/opt/node@24/bin:$PATH"
```

To get an app you can start from Launchpad, Spotlight or the Dock:

```bash
./scripts/build-macos-app.sh --install
```

It builds a self-contained `Switchyard.app` under `artifacts/` and, with `--install`, copies it to `/Applications` (quit Switchyard first; the script stops before building if it is running). Only Apple silicon is built until step 13. Without `--install` it only builds. Run it again after pulling changes: the Mac app does not update itself. The bundle is ad-hoc signed for the Mac that built it and is not notarized; packaging for other Macs is step 13 of the roadmap.

## License

Switchyard is released under the [PolyForm Noncommercial License 1.0.0](LICENSE). Noncommercial use is free. For a commercial license, open an issue on [the GitHub repository](https://github.com/zeusapps/switchyard/issues). The license texts of everything the Windows release ships are in its `licenses` folder, which `./scripts/package.ps1` fills.

## More

- [Development guide](docs/development.md): commands, conventions and tests
- [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmaps/v1.md)
