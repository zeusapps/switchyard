# Switchyard

A small desktop git client for personal use: a commit graph, drag-and-drop merges, and review of code and rendered Markdown changes. It runs as a native window on Windows and macOS, with an Angular interface and a C# backend, and uses the git that is installed on the computer.

## Status

Step 1 of the [version 1 roadmap](docs/roadmaps/v1.md): the window, the private local server, an empty layout (tabs, sidebar, main view, details panel), light, dark and system themes, remembered sizes and the git check. It cannot open a repository yet. Windows is the daily platform; macOS is built and tested in CI, where the first runs passed, and has not been tried by hand on a real Mac.

## Build and run

Needs the .NET SDK from `global.json`, Node.js 24 and PowerShell 7.

```powershell
dotnet restore --locked-mode
dotnet build -c Release --no-restore
dotnet run -c Release --no-build --project src/ZeusApps.Git.Desktop -- --data-dir <a folder for the app's data>
```

To make a folder you can copy to another Windows machine (no .NET or Node.js needed there):

```powershell
./scripts/build.ps1
```

The folder and zip appear under `artifacts/`. The window needs the WebView2 runtime, which comes with Windows 11. Without `--data-dir`, preferences and logs go to `ZeusApps.Git` under your local application data (`~/Library/Application Support/ZeusApps.Git` on macOS).

## macOS

The restore, build and run commands above work on macOS too, without PowerShell. `./scripts/build.ps1` is Windows-only and needs PowerShell 7; on macOS use `./scripts/build-macos-app.sh [--install]` below, a bash script that needs no PowerShell. If the SDK came from `dotnet-install.sh` (in `~/.dotnet`) or Node.js 24 from Homebrew's keg-only `node@24`, put them on `PATH` first:

```bash
export DOTNET_ROOT="$HOME/.dotnet" PATH="$HOME/.dotnet:/opt/homebrew/opt/node@24/bin:$PATH"
```

To get an app you can start from Launchpad, Spotlight or the Dock:

```bash
./scripts/build-macos-app.sh --install
```

It builds a self-contained `Switchyard.app` under `artifacts/` and, with `--install`, copies it to `/Applications` (quit Switchyard first). Without `--install` it only builds. Run it again after pulling changes: the app does not update itself. The bundle is ad-hoc signed for the Mac that built it and is not notarized; packaging for other Macs is step 13 of the roadmap.

Known issue: `ui/package-lock.json` is made on Windows and lacks some macOS packages, so the first build can fail in `npm ci` with "Missing: @emnapi/... from lock file". Run `npm install` in `ui/` once, then `git checkout ui/package-lock.json`, and build again.

## More

- [Development guide](docs/development.md): commands, conventions and tests
- [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmaps/v1.md)
