# Design

## Context

See proposal.md for the problem. Facts measured on Windows on 2026-12-29, with Edge 159 and the installed Playwright 1.64.1:

- Each page opened in headless Edge under Playwright makes the shell create one hidden tab proxy window, and its process gains 6 GDI and 3 USER objects. In one recording, 26 proxies matched a growth of exactly 156 GDI objects.
- With `--disable-features=msWindowTabManagerPublic` as the last such switch, no proxy appears and the counts stay flat.
- Edge honors only the last `--disable-features` switch. With the tab switch first and another `--disable-features` after it, or between two others, every page leaked again.
- Playwright builds its own `--disable-features=<list>` and puts the arguments of `launchOptions.args` after it. So adding the switch through `args` alone drops Playwright's whole list.
- `ui/playwright.config.ts` picks the browser: WebKit on macOS or by `SWITCHYARD_BROWSER=webkit`, otherwise the channel `SWITCHYARD_BROWSER_CHANNEL`, `msedge` by default, always headless.

The user's limits: only headless Edge on Windows; keep Playwright's list; do not write Playwright's list into the repository; no `ignoreDefaultArgs: true`; the smallest change that does it; the reason in a comment.

## Goals / Non-Goals

**Goals:**

- One `--disable-features` switch reaches Edge: Playwright's own names plus `msWindowTabManagerPublic`.
- The names of Playwright's list are read from the installed Playwright at run time, so an update of Playwright needs no edit here.

**Non-Goals:**

- A general way to pass browser features to the tests.
- A guard that measures the shell in every run.

## Decisions

### D1. Where the condition lives

The setting applies when all of these hold: the system is Windows, the browser is not WebKit, the channel is an Edge channel (`msedge` and its `msedge-*` variants), and the run is headless. It is decided in `ui/playwright.config.ts`, where the browser is chosen, so that every spec gets it, also one that does not use the shared fixtures. One exception was found in the build: a spec that sets `launchOptions` itself replaces the project's value. The one spec that does so, `sticky-group-headers.spec.ts`, now keeps the project's options and appends its own, and the development guide gives this rule for a later spec.

### D2. How Playwright's list is kept: read it from a short first start

Recommended way:

1. A global setup step, which runs only under the condition of D1, starts the browser once with the project's channel and no workaround, asks the browser for its command line, takes the value of its `--disable-features` switch, closes the browser, and puts that value in an environment variable. It opens no page, so it registers no tab.
2. The configuration, when the workers load it, reads the variable and sets two launch options: `ignoreDefaultArgs` with exactly that one default switch, and `args` with one `--disable-features` that holds the same names plus `msWindowTabManagerPublic`.
3. When the variable is missing under the condition of D1, the configuration fails with a clear message. It does not fall back to a run that leaks or to a run without Playwright's list.

The developer confirms each step against Playwright's current documentation before writing it: that global setup runs before the workers load the configuration and that they inherit its environment, how to read the browser's command line, and that `ignoreDefaultArgs` with a list removes only the named arguments. If one of these does not hold, the developer stops and reports to the PM with the evidence; the alternatives below are the next candidates.

Alternatives considered:

- **Only `args`.** Smallest, but it drops Playwright's list (measured). Rejected.
- **Write Playwright's list into the configuration.** Works today and breaks silently at the next Playwright update. The user ruled it out.
- **`ignoreDefaultArgs: true`.** Drops every default argument. The user ruled it out.
- **Import the list from Playwright's internal files.** Not a public interface, and the files are bundled; it can break at any update.
- **Replace the `browser` fixture.** It can do the same merge at launch, but specs that do not use the shared fixtures would miss it, and it is more code than D2.
- **A wrapper program as the browser's executable path.** It would break the pipes over which Playwright talks to the browser.

### D3. Evidence

The change is accepted by measurement, not by a new permanent test:

- The browser's command line before and after, taken from the running browser, showing one `--disable-features` switch after the change with every earlier name plus the new one.
- A run of at least 30 browser tests through the project's configuration, with the shell's GDI and USER counts before and after and the number of tab proxy windows seen. The measuring scripts are outside the repository; the assignment gives their place.
- The measurement runs while no other browser tests run, because another session's pages would count too. A quiet run waits for the other one, which gives this.

## Risks / Trade-offs

- [The feature's name changes in a later Edge] → The leak returns without a failing test. The development guide says how to notice it (the shell's object counts grow during a browser run) and names the feature.
- [The first start costs time in every run] → It is one browser start with no page, about a second. Measured in task 1.4 and written in the guide.
- [The first start fails] → The run stops with a clear message, by D2 step 3.
- [A switched-off shell integration could change what a test sees] → The feature only tells the shell about tabs; no page behavior depends on it. The 30-test run and the reviewer's full browser suite cover this.

## Migration Plan

None. Reverting the change restores the earlier start of the browser.
