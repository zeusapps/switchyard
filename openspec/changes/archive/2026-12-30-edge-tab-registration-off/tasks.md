# Tasks

## 1. Start headless Edge on Windows without tab registration

- [x] 1.1 Record the command line of the browser that the project's configuration starts today on Windows (from the running browser), and save it as evidence "before"; verify that it holds exactly one `--disable-features` switch
- [x] 1.2 Confirm the three points of design D2 against Playwright's current documentation, then implement D1 and D2 in `ui/playwright.config.ts` (with a small helper beside it only if needed), with a code comment that gives the reason; verify with `npx playwright test --list` that the configuration still loads on Windows, and that with `SWITCHYARD_BROWSER=webkit` no launch option differs from before
- [x] 1.3 Record the command line after the change and save it as evidence "after"; verify that it holds exactly one `--disable-features` switch, that every name of the "before" list is in it, and that `msWindowTabManagerPublic` is in it
- [x] 1.4 Run a representative set of at least 30 browser tests from several specs through the project's configuration in a quiet run, with the shell's GDI and USER counts read before and after and the tab proxy windows counted; verify that no proxy for a test page appears, that the counts stay within idle noise, and that the tests pass; note the time of the first start
- [x] 1.5 Verify that a missing value under the condition of D1 stops the run with a clear message (D2 step 3)
- [x] 1.6 Add a short note under "Tests" in `docs/development.md`: what the setting is for, the feature's name, and how to notice that it stopped working; verify that the note matches the code

## 2. Report

- [x] 2.1 After group 1 is verified, the PM prepares outside the repository a standalone reproduction folder (a read-me, the reproduction script, the monitor script, cleaned measurement results) and the report text for the makers of Edge and of Windows, with the verified facts, the versions and the workaround; verify that the reproduction runs from that folder alone on Windows, that it names neither Switchyard nor any private path or name, and that nothing is filed or published

## 3. Close

- [x] 3.1 Set step 10d to done in `docs/roadmaps/v1.md` and add its completion note; verify that the note names what was checked and on which system

## Workflow follow-up

- Archive the change after the reviews and the user's approval.
