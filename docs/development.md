# Development

How to set up, build and test Switchyard. For how it is put together, see [architecture.md](architecture.md); for the agent workflow, see [agent-workflow.md](agent-workflow.md).

## Setup

Needed: the .NET 10 SDK, 10.0.115 or a later 10.0.1xx patch (`global.json`), Node.js 24, git, and PowerShell 7 for the scripts. On Windows the app also needs the WebView2 runtime, which comes with Windows 11. Browser tests use the installed Microsoft Edge on Windows. On macOS run `npx playwright install webkit` in `ui/` once.

## Commands

Run from the repository root unless it says `ui/`.

| What | Command |
|---|---|
| Restore | `dotnet restore --locked-mode`, and `npm ci` in `ui/` (`ui/package.json` lists `@emnapi/core` and `@emnapi/runtime` only so that npm on Windows keeps them in the lock file; without them a Mac's `npm ci` fails with "Missing: @emnapi/... from lock file") |
| Build (also builds the interface) | `dotnet build -c Release --no-restore` |
| .NET tests | `dotnet test -c Release --no-build --no-restore` |
| Interface unit tests | `npm test` in `ui/` |
| Browser tests | `npm run test:e2e` in `ui/` (needs the build above; they start the real backend without a window) |
| Format | `./scripts/format.ps1`, and `./scripts/format.ps1 -Verify` to only check |
| Self-contained Windows build | `./scripts/build.ps1`: a folder and a zip under `artifacts/` |
| macOS app | `./scripts/build-macos-app.sh [--install]`: `Switchyard.app` under `artifacts/`, copied to `/Applications` with `--install` (a shell script, so no PowerShell is needed on the Mac) |
| Smoke test | `./scripts/smoke-test.ps1 -Executable <path to switchyard>`: opens the real window and returns 0 when the interface connects |
| Measure the graph | `./scripts/measure-graph.ps1 -Repository <disposable clone>`, and the interface probe `ui/e2e/measure-graph.spec.ts`, see [Measuring the graph](#measuring-the-graph) |
| Run for development | `dotnet run -c Release --project src/ZeusApps.Git.Desktop -- --data-dir <a disposable folder>` |

Always pass `--data-dir` with a disposable folder when you run the app by hand or in a test. Without it the app uses your real preferences. `--no-window` runs only the server, prints its connect address when standard output is redirected, and ends when standard input closes. The app is a GUI program on Windows: start it with `Start-Process -Wait -PassThru` to get its exit code.

`dotnet restore --locked-mode` together with `-r` fails (NU1004), which is why `build.ps1` restores first and then publishes with `--no-restore`.

## Measuring the graph

`scripts/measure-graph.ps1` measures the speed targets of the commit graph (see "Speed of the graph" in [architecture.md](architecture.md)). It needs the Release build (`dotnet build -c Release --no-restore`) and runs on Windows and macOS.

```
git clone https://github.com/git/git <a new folder in the system's temporary folder>
./scripts/measure-graph.ps1 -Repository <that folder> -Runs 5
```

The script **makes commits** in the repository (one empty commit per run), so give it a disposable clone, never one of your own repositories. It refuses a folder outside the system's temporary folder unless `-AllowOutsideTemp` is given. Delete the clone afterwards. Other parameters: `-Executable` (default: the Release build of `src/ZeusApps.Git.Desktop`), `-SearchTerms` (default `fix`, `rebase`), `-TimeoutSeconds` (default 120).

Each run starts the backend with `--no-window` and a new disposable data folder, opens the repository through the server API, and stops only the process it started. Git runs with an empty configuration. Nothing in your user profile or the default data folder is used. A run takes about 6 seconds on the git/git clone. At the end the script prints a table with the median, minimum and maximum of every measurement:

- the open request, the first page of the graph (which includes the full history read), a page from the snapshot, and the references request;
- the same `git log` and `git for-each-ref` on their own, as the floor for the numbers above;
- the time and the number of matches of a message search for each term;
- the time from an outside `git commit --allow-empty` to the change notice on the live connection, and to the refreshed first page (the clock starts when git is launched);
- the backend's memory (working set, and private bytes where the system offers them; where the system has no peak value, the largest value seen while polling), at the start, after the first read and at the end.

Times are in milliseconds and memory in megabytes. The interface is not involved, so this script does not measure rendering, scrolling or the interface's memory; the interface probe below does. The numbers are in architecture.md. No test has a time limit.

### The interface probe

`ui/e2e/measure-graph.spec.ts` measures the interface on the same kind of clone. It is a Playwright spec that is skipped in the normal suite and runs only when `SWITCHYARD_MEASURE_REPOSITORY` names the clone. It needs the Release build and Chromium (the installed Edge on Windows); on macOS it is skipped, because the heap is read through the DevTools protocol.

```
cd ui
$env:SWITCHYARD_MEASURE_REPOSITORY = "<the clone>"   # PowerShell. SWITCHYARD_MEASURE_RUNS sets the runs, 3 by default.
npx playwright test e2e/measure-graph.spec.ts
```

The probe makes one empty commit per run, so it refuses a folder outside the system's temporary folder (`SWITCHYARD_MEASURE_ALLOW_OUTSIDE_TEMP` overrides). Every run starts its own backend (`--no-window`, a disposable data folder) and a headless browser, and prints its numbers and, at the end, the median, minimum and maximum. It asserts nothing about time. It reports: first rows (from sending the open request to the first row that has a subject), the outside commit (from launching git to the new subject in the rows), the search (from the text entered to a result that is not "Searching"), the longest wait for filled rows and the number of empty rows after scrolling through the whole history in steps, and the JavaScript heap after reading every page and a garbage collection through the DevTools protocol. `SWITCHYARD_EXECUTABLE` selects another build, for example a copy of an older one to compare.

## Measuring changed files and diffs

`scripts/measure-diffs.ps1` generates a disposable repository and runs `ui/e2e/measure-diffs.spec.ts` against the Release build. It measures the first visible file entry for 5,000 added files and then 5,000 modified files, the first visible line and completed highlighting for a 10,000-line C# diff, scrolling a 100,000-line diff from top to bottom, and the response to a changed 6 MiB file. It does not assert a time budget; the numbers and the empty-row counts are printed for the architecture record.

On Windows, build and run:

```
dotnet build -c Release --no-restore
./scripts/measure-diffs.ps1 -Runs 3
```

The script creates all commits inside its own repository under the system temporary folder, uses an empty global Git configuration, gives the backend a disposable data directory, and removes the generated repository when it finishes. Playwright keeps its usual test results in `ui/test-results/measure-diffs`. The script does not clone or contact a remote. The `-Executable` parameter can select another Release build, for example a separate output directory when another test is using the default build. The Playwright probe uses a dedicated `SWITCHYARD_MEASURE_DIFFS_REPOSITORY` variable, so it cannot be activated by the graph probe's repository setting. The default is three runs; `-Runs` accepts 1 through 10.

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
- Sizes and control styles come from `ui/src/styles/_controls.scss` (size properties and button, switch group and heading mixins); do not set a new font size, height or corner radius in a component when one of them fits.
- Colors come from the tokens in `ui/src/styles/_tokens.scss`. Text must keep a contrast of 4.5:1 in Switchyard's two themes and in every color theme (unit tests check it). A text color that is drawn on a new kind of background goes into the table in `ui/src/app/core/themes/color-pairs.ts` first, and no text color has an opacity of its own. Keyboard focus must stay visible.
- Color themes come from the highlighter's package. The package supplies the list directly. The interface build also maps each theme to its startup page color. Choose a theme in the command panel (the palette button) to look at it; `ui/e2e/theme-screenshots.spec.ts` takes pictures of eight themes when `SWITCHYARD_SCREENSHOT_DIR` names a folder.
- Empty states say what is true. Do not add buttons for features that do not exist yet, and no placeholder data.

## Tests

- One test per behavior, at the lowest layer that shows it. Test git with real git in a temporary repository that sets its own identity and ignores global and system configuration.
- Store features have unit tests with fake services. Browser tests cover what a user sees; they may intercept requests for states that are hard to produce (git missing), but use the real backend where practical.
- No wall-clock budgets: inject a clock. Only the smoke test starts the real window.
- Never run tests against your own repositories, and never against the default data folder.
- A browser test that writes (stage, discard, commit) uses `Sandbox` from `ui/e2e/repository.ts` for its repositories, and `ui/e2e/app.ts` gives the backend its own git configuration (identity, `core.autocrlf=false`, no system file). Do not point either at a repository the test did not create. Picture specs (`*-screenshots.spec.ts`) write only when `SWITCHYARD_SCREENSHOT_DIR` names a folder.

The browser tests run on a quarter of the logical processors (`os.availableParallelism() / 4`, at least one worker; that is about half of the cores with hyper-threading, 6 workers on a 12-core, 24-thread machine, where 12 workers were slower and made timing-sensitive tests fail). Each worker has its own backend, data folder, fake AI clients and temporary repositories, so workers share nothing. Set `SWITCHYARD_E2E_WORKERS=1` to run one test at a time, for example to debug a failure: in PowerShell, `$env:SWITCHYARD_E2E_WORKERS = 1; npx playwright test file-icons`. The heavy tests (20,000-file lists, large Markdown diffs) are marked `test.slow()` or have their own timeout, because they take longer when workers share the processor.

Set `SWITCHYARD_E2E_CPU_THROTTLE` to a number above 1 to run the browser tests under load: it slows every Chromium page down by that factor (`Emulation.setCPUThrottlingRate`), so a test that only passes on a fast machine fails. A value of 6 is about the speed of the slower GitHub Windows runner. It is off by default and has no effect in WebKit. For example, in PowerShell: `$env:SWITCHYARD_E2E_CPU_THROTTLE = 6; npm run test:e2e`.

Set `SWITCHYARD_BROWSER=webkit` to run the browser tests in WebKit instead of Edge on any system (on macOS it is the default). On Windows that is WebKit for Windows, a check of the engine only and not of macOS; install it once with `npx playwright install webkit` in `ui/`. For example, in PowerShell: `$env:SWITCHYARD_BROWSER = "webkit"; npx playwright test file-icons`. `SWITCHYARD_BROWSER_CHANNEL` names another installed Chromium channel in place of `msedge`.

## Continuous integration

`.github/workflows/validate.yml` runs on every push to any branch, on Windows and macOS: locked restore, build, .NET and interface tests, browser tests and the smoke test. Only Windows checks the formatting. The first runs passed on both systems, and the macOS window check ran without being refused. Windows also runs `build.ps1` and smoke-tests the built folder. macOS also runs `scripts/macos-window-check.ps1` (window on the screen, and one key press that the page must report). Logs and Playwright output are uploaded when a job fails.
