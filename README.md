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

The folder and zip appear under `artifacts/`. The window needs the WebView2 runtime, which comes with Windows 11. Without `--data-dir`, preferences and logs go to `ZeusApps.Git` under your local application data.

## More

- [Development guide](docs/development.md): commands, conventions and tests
- [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmaps/v1.md)
