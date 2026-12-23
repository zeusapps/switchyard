# Design

## Context

- `playwright.config.ts` reads `SWITCHYARD_E2E_WORKERS` and `SWITCHYARD_E2E_RETRIES`. Only Validate sets the retry. `SWITCHYARD_E2E_CPU_THROTTLE` slows Chromium pages; 6 is about the slower GitHub Windows machine.
- Known suspects: `changed-files.spec.ts:333` (CI-008: the working-tree row did not show in 15 s), `mascot.spec.ts:335` (QA-121: it asserts before the other tab's change can have been processed), the `settle()` helpers of `markdown-diff-view.spec.ts` (QA-162), and the specs that open the working tree without waiting for the history, as `openWorkingTree` in `writing.ts` does.
- About 50 `waitForTimeout` calls are in 19 spec files.
- `with-references.ts` saves the sidebar state in a queue for each repository, so that an older state never arrives after a newer one. The request has no `keepalive`, and a save that still waits in the queue is never sent when the page goes away.
- `GitClient` runs every read with `DisableOptionalLocks`, which sets `GIT_OPTIONAL_LOCKS=0`. This includes `status`.

## Goals / Non-Goals

**Goals:**
- The full browser suite passes without a retry on a slow machine.
- A person can work on the computer while the checks run.

**Non-Goals:**
- A shorter suite, or fewer tests.

## Decisions

1. **Quiet mode is one script around any command.** The script sets its own priority and processor affinity, and Windows gives both to every process that it starts. Alternative: settings in each tool. They do not cover Edge, git and the backends that the tests start. macOS has no affinity, so the script uses a lower priority and the worker limits there.
2. **The limits:** priority BelowNormal; half of the logical processors, rounded down, at least one; `SWITCHYARD_E2E_WORKERS=2` unless the caller set it; `-m:2` and `-low:true` for the `dotnet` commands that build, unless the caller gave them (without `-low`, a build node of MSBuild raises itself and the tests under it to normal); no build servers that stay after the run, because they would keep the limits or escape them.
3. **One run at a time through a locked file** in the user's temporary folder. The system releases it when the script ends in any way. The file names the command, the folder and the start time for the script that waits. An environment variable marks a nested run, which does not wait. Known limitation: if only the script is ended from outside, its children may still work while the next run starts.
4. **`-Full` skips everything,** the wait included. GitHub calls the commands directly.
5. **Reproduce before fixing.** Each suspect spec runs repeatedly with the slowdown, and the handoff lists what failed and why. A spec is changed for a cause that was seen, or for a wait that is wrong by reading. A higher timeout is not a fix for a race.
6. **Waits:** wait for the state that the next step needs. A fixed pause stays only where the test proves that nothing happens, or where a picture needs an animation to end; a short comment says so. A test keeps what it proves: no assertion is removed or weakened to make it pass.
7. **One helper opens the working tree:** the wait of `openWorkingTree` becomes the shared way to select the row. Specs that test the click itself keep their own click after the same wait.
8. **A collapse survives a reload.** Each save uses `keepalive`. Only the newest state waits behind a running save, and it is sent at once when the page is hidden or closed, as preferences are. The order rule stays: an older state never replaces a newer one. If the window's close path ends the backend before the save arrives, the developer reports it before changing the shutdown.
9. **The retry goes away completely:** the variable, the reporter, the summary text and the upload condition for flaky specs. A failed run still keeps its report.
10. **Evidence for the end:** three full Validate runs in a row whose Windows job passes on the final code, one full local run with slowdown 6, and one green macOS job if GitHub gives a Mac. A failure starts the count again after its fix. Without a Mac, the user decides.

## Risks / Trade-offs

- A real race in the app may look like a flaky test. Mitigation: decision 5; a fault in the app is reported and fixed in the app, or brought to the user when it is larger.
- Three passing runs do not prove that a rare failure is gone. Without the retry it will be visible, and it is then a finding.
- Quiet runs take longer. `-Full` is there for an idle computer.
- With slowdown 6 a heavy test may reach its time limit without a race. Such a test may get a longer limit, with the measured time in the handoff.
- Known limitation of decision 8: when the page goes away while one save runs and a newer one waits, both are on their way at once, and the backend could apply the older one last. It needs two choices and the close within one local request. A save that is first sent while the window closes may also not arrive, because the backend stops with the window; a save sent at the click does arrive. No sequence number and no change of the shutdown for this.
- Known limitation of decision 8: a browser refuses a `keepalive` request above 64 KiB, so a sidebar state above 30 KiB (some thousand collapsed folders) is saved without it. It is saved in normal use, but a reload right after the change may lose that last change.
