# Development

How to set up, build and test Switchyard. For how it is put together, see [architecture.md](architecture.md); for the agent workflow, see [agent-workflow.md](agent-workflow.md).

## Setup

Needed: the .NET SDK named in `global.json` (exact version), Node.js 24, git, and PowerShell 7 for the scripts. On Windows the app also needs the WebView2 runtime, which comes with Windows 11. Browser tests use the installed Microsoft Edge on Windows. On macOS run `npx playwright install webkit` in `ui/` once.

## Commands

Run from the repository root unless it says `ui/`.

| What | Command |
|---|---|
| Restore | `dotnet restore --locked-mode`, and `npm ci` in `ui/` |
| Build (also builds the interface) | `dotnet build -c Release --no-restore` |
| .NET tests | `dotnet test -c Release --no-build --no-restore` |
| Interface unit tests | `npm test` in `ui/` |
| Browser tests | `npm run test:e2e` in `ui/` (needs the build above; they start the real backend without a window) |
| Format | `./scripts/format.ps1`, and `./scripts/format.ps1 -Verify` to only check |
| Self-contained Windows build | `./scripts/build.ps1`: a folder and a zip under `artifacts/` |
| Smoke test | `./scripts/smoke-test.ps1 -Executable <path to switchyard>`: opens the real window and returns 0 when the interface connects |
| Run for development | `dotnet run -c Release --project src/ZeusApps.Git.Desktop -- --data-dir <a disposable folder>` |

Always pass `--data-dir` with a disposable folder when you run the app by hand or in a test. Without it the app uses your real preferences. `--no-window` runs only the server, prints its connect address when standard output is redirected, and ends when standard input closes. In Debug builds only, `--trial-host-features` replaces the page with a panel for trying the folder dialog and file drops by hand (TrialHostFeatures.cs, temporary). The app is a GUI program on Windows: start it with `Start-Process -Wait -PassThru` to get its exit code.

`dotnet restore --locked-mode` together with `-r` fails (NU1004), which is why `build.ps1` restores first and then publishes with `--no-restore`.

## Versions

`Version` in `Directory.Build.props` is the version number. The app and the build folder add the commit, and "modified" when the working tree is not clean. This works in any `dotnet build`, and falls back to the plain number outside a git checkout.

## Code conventions

- Style comes from `.editorconfig` (LF line endings, warnings as errors). Run the formatter before you hand over.
- Projects keep to the dependencies in [architecture.md](architecture.md). Platform-specific code stays in the window host and small adapters.
- Git is run through the process runner with an argument list, never a shell string.

### Interface

- Angular standalone components with signals and SCSS. No component library and no web fonts. Icons are inline SVG, only where they help.
- Every component has its own folder with `.ts`, `.html` and `.scss` files, and its unit spec next to it when it has logic of its own.
- Container components inject `AppStore` and call its methods. Presentational components (`shared/`, and parts of `layout/`) use only `input()` and `output()`. The root component only arranges areas.
- State that one component needs alone (an open menu, a drag in progress) stays in that component.
- Shared state is NgRx SignalStore: one `with-*` feature per concern in `state/`, composed in `AppStore`. State is protected; derived values are `computed`. HTTP and the live connection live in `core/` services that features call, never in components.
- A failing part shows its own state and does not block the others.
- Colors come from the tokens in `ui/src/styles/_tokens.scss`. Text must keep a contrast of 4.5:1 in both themes (a unit test checks it). Keyboard focus must stay visible.
- Empty states say what is true. Do not add buttons for features that do not exist yet, and no placeholder data.

## Tests

- One test per behavior, at the lowest layer that shows it. Test git with real git in a temporary repository that sets its own identity and ignores global and system configuration.
- Store features have unit tests with fake services. Browser tests cover what a user sees; they may intercept requests for states that are hard to produce (git missing), but use the real backend where practical.
- No wall-clock budgets: inject a clock. Only the smoke test starts the real window.
- Never run tests against your own repositories, and never against the default data folder.

## Continuous integration

`.github/workflows/validate.yml` runs on every push to any branch, on Windows and macOS: locked restore, build, .NET and interface tests, browser tests and the smoke test. Only Windows checks the formatting. No run has happened yet. Windows also runs `build.ps1` and smoke-tests the built folder. macOS also runs `scripts/macos-window-check.ps1` (window on the screen, and one key press that the page must report). Logs and Playwright output are uploaded when a job fails.
