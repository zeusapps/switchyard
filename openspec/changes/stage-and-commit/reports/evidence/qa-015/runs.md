# QA 15 WebKit runs (Windows 11, Playwright WebKit build 2370 for Windows, Release exe built from the target)

| Run | Spec | Selection | Load | Result |
| --- | --- | --- | --- | --- |
| 1 | copy of `code-diff-view.spec.ts`, unmodified | "after Show all in a later run" x200 | none | 200 passed, 25.5 min, 0 failures |
| 2 | copy with a 25 ms focus/scroll sampler | same x60 | 24 busy node processes on 24 logical CPUs | 60 passed, 17.1 min, 0 failures |
| 3 | copy with the sampler | "after Show all" (later-run, last-run and four keys tests) x40 = 240 | none | 240 passed, 20.5 min, 0 failures |

Traces: none kept, because no run failed (trace was on, retain-on-failure).
Config: webkit, headless, 1440x900, workers 1, retries 0, timeout 60 s, expect 15 s, as `ui/playwright.config.ts` on macOS.
