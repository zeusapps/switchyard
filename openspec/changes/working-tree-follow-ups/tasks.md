# Tasks

## 1. Backend

- [x] 1.1 Add the draft kind (`commit` by default, `stash`) to the draft request and endpoint; verify with .NET tests that a commit draft is unchanged and a stash draft picks the stash input and prompt.
- [x] 1.2 Build the stash input from the working tree against `HEAD` plus untracked, not ignored files, with the commit-draft rules and budget, without subjects, branch or user instructions; verify with .NET tests for a modified file, a new file, a binary file, a lock file and a partial input.
- [x] 1.3 Add the shared stash prompt and the first-line, 72-character cut of the answer; verify with .NET tests through both client adapters (Claude Code and Codex) using the existing fake clients, including Cancel, a failure and the time limit.
- [x] 1.4 Verify with a .NET test that discarding every unstaged path in one request keeps staged parts, deletes untracked files and leaves conflicted files alone; change the discard write only if the test fails.

## 2. Interface

- [x] 2.1 Add Discard all to the Unstaged group header, its pinned copy and the command panel, with the confirmation that lists the files and the new files that will be deleted; verify with unit tests and browser specs for confirm, Escape, staged parts kept and a conflicted file left alone.
- [x] 2.2 Add Draft, Cancel, the replace question, the unavailable reasons and the thinking raccoon to the stash-with-message prompt; verify with unit tests and browser specs with the client stubbed for both Claude Code and Codex, calm mode and reduced motion.
- [x] 2.3 Make the commit box fit the narrowest details panel; verify with a browser spec that every control lies inside the commit box at the minimum width, in both themes.

## 3. Acceptance

- [x] 3.1 Run the release build, format verification, the .NET and interface suites and the full browser suite on Windows; take screenshots of Discard all, the stash prompt drafting and the narrow commit box in both themes, and look at them. Draft one real stash message with each installed client on Windows.
- [x] 3.2 Update `docs/architecture.md` (draft kinds) and add the Mac items to `docs/roadmaps/macos-checklist.md`; verify against the code.
- [ ] 3.3 Prepare the trial package and a trial script.
- [ ] 3.4 After the user's trial and approval, merge into the local `main` without a push, and update the roadmap entry "Step 8 trial feedback for later" in `docs/roadmaps/v1.md` with the result.
