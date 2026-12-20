# Switchyard

A small desktop git client for personal use: a commit graph, drag-and-drop merges, and review of code and rendered Markdown changes. It runs as a native window on Windows and macOS, with an Angular interface and a C# backend, and uses the git that is installed on the computer.

## Status

Steps 1 to 7 of the [version 1 roadmap](docs/roadmaps/v1.md) are done, with small steps between them: the window, the private local server and the git check; opening repositories in tabs with a commit graph and a sidebar of branches, remotes, worktrees, stashes and tags; reviewing code and rendered Markdown changes; look, themes and file icons; staging by file, hunk and line, committing and amending; and drafting commit messages with Claude Code or Codex. Windows is the daily platform. macOS was tried by hand on a real Mac (Apple silicon) with Claude Code on 2026-12-19, and its follow-up is step 7b; Codex has not been tried on a Mac. Merging, drag and drop, comments and packaging come later.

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

The folder and zip appear under `artifacts/`. `./scripts/package.ps1` makes the installable release for the version in `Directory.Build.props` (a clean working tree is required) under `artifacts/releases/`: a ZIP with the launcher, `versions/<version>/` and the licenses, its SHA-256 file and the release description. The window needs the WebView2 runtime, which comes with Windows 11. Without `--data-dir`, preferences and logs go to `ZeusApps.Git` under your local application data (`~/Library/Application Support/ZeusApps.Git` on macOS).

## macOS

The restore, build and run commands above work on macOS too, without PowerShell. `./scripts/build.ps1` is Windows-only and needs PowerShell 7; on macOS use `./scripts/build-macos-app.sh [--install]` below, a bash script that needs no PowerShell. If the SDK came from `dotnet-install.sh` (in `~/.dotnet`) or Node.js 24 from Homebrew's keg-only `node@24`, put them on `PATH` first:

```bash
export DOTNET_ROOT="$HOME/.dotnet" PATH="$HOME/.dotnet:/opt/homebrew/opt/node@24/bin:$PATH"
```

To get an app you can start from Launchpad, Spotlight or the Dock:

```bash
./scripts/build-macos-app.sh --install
```

It builds a self-contained `Switchyard.app` under `artifacts/` and, with `--install`, copies it to `/Applications` (quit Switchyard first; the script stops before building if it is running). Only Apple silicon is built until step 13. Without `--install` it only builds. Run it again after pulling changes: the app does not update itself. The bundle is ad-hoc signed for the Mac that built it and is not notarized; packaging for other Macs is step 13 of the roadmap.

## License

Switchyard is released under the [PolyForm Noncommercial License 1.0.0](LICENSE). Noncommercial use is free. For a commercial license, open an issue on [the GitHub repository](https://github.com/zeusapps/switchyard/issues). The license texts of everything the Windows release ships are in its `licenses` folder, which `./scripts/package.ps1` fills.

## More

- [Development guide](docs/development.md): commands, conventions and tests
- [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmaps/v1.md)
