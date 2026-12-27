# agent-sessions Specification

## Purpose

Shows on a worktree that a Claude Code or Codex session is live there and whether it works right now, so that the user sees it before acting in that folder. The app only shows this; it never interrupts the user about it.

## Requirements

### Requirement: Badge on a worktree with a live session
The app SHALL show a badge on a worktree in which at least one live agent session has its working folder, in the sidebar's worktree list and on the worktree's tab. A worktree with no live session SHALL have no badge.

#### Scenario: A session in a worktree
- **GIVEN** Bell Tower lists a live session whose folder is the worktree `fix-login`
- **WHEN** the user looks at the worktree list and the tabs
- **THEN** `fix-login` has the badge in both places, and the other worktrees have none

#### Scenario: A session in a folder below the worktree
- **GIVEN** a live session whose folder is `src` inside the worktree `fix-login`
- **WHEN** the list is shown
- **THEN** `fix-login` has the badge

#### Scenario: A session that ended
- **GIVEN** a worktree with the badge
- **WHEN** its only session ends and the list is read again
- **THEN** the badge is gone

### Requirement: Three looks: works, waits for the user, open
The badge SHALL have three looks: waiting, when Bell Tower gives a session there the reason of a question, a permission or an error, whatever its activity is; working, when a session there works or has background work and has no such reason; and open otherwise. When the sessions of one picture differ, waiting SHALL win over working, and working over open. The difference between the looks SHALL NOT rest on color alone.

#### Scenario: An agent works
- **GIVEN** a session in `fix-login` whose activity is working
- **WHEN** the list is shown
- **THEN** the badge of `fix-login` has the working look

#### Scenario: Background work counts as working
- **GIVEN** a session in `fix-login` that has background work
- **WHEN** the list is shown
- **THEN** the badge has the working look

#### Scenario: A session waits for a permission
- **GIVEN** the only session in `fix-login` is idle and waits for a permission
- **WHEN** the list is shown
- **THEN** the badge has the waiting look

#### Scenario: A session waits for an answer
- **GIVEN** the only session in `fix-login` is idle and stopped with a question
- **WHEN** the list is shown
- **THEN** the badge has the waiting look

#### Scenario: An agent asks in the middle of its work
- **GIVEN** a session in `fix-login` whose activity is working and whose reason is a question
- **WHEN** the list is shown
- **THEN** the badge has the waiting look, and the text says that it waits for an answer

#### Scenario: A session had an error
- **GIVEN** the only session in `fix-login` is idle and stopped with an error
- **WHEN** the list is shown
- **THEN** the badge has the waiting look

#### Scenario: A session is done or idle
- **GIVEN** the only session in `fix-login` is idle and is done, or has no reason
- **WHEN** the list is shown
- **THEN** the badge has the open look

#### Scenario: Two sessions, one works and one is done
- **GIVEN** two sessions of one client in `fix-login`, one done and one working
- **WHEN** the list is shown
- **THEN** the badge has the working look

#### Scenario: Two sessions, one works and one waits
- **GIVEN** two sessions of one client in `fix-login`, one working and one that waits for an answer
- **WHEN** the list is shown
- **THEN** the badge has the waiting look

### Requirement: The looks are quiet
The working look SHALL be the moving border that the app already shows on the commit box while a draft runs, around the picture and without a glow. It SHALL move slowly and SHALL NOT blink. When the system asks for reduced motion, the border SHALL stand still. The waiting look and the open look SHALL NOT move.

#### Scenario: Reduced motion
- **GIVEN** the system asks for reduced motion and an agent works in `fix-login`
- **WHEN** the list is shown
- **THEN** the badge has the border, and the border does not move

#### Scenario: A session waits
- **GIVEN** a session in `fix-login` waits for an answer
- **WHEN** the list is shown
- **THEN** nothing on its badge moves

### Requirement: The badge shows the client
The badge SHALL be the small built-in picture of the session's client, the same picture that the app shows for Claude and for Codex in the history. A worktree with sessions of both clients SHALL show both pictures. A session of a client that the app does not know SHALL get a plain agent mark. The working look SHALL put the moving border around the picture, the waiting look SHALL add a small mark at the picture's corner, and the open look SHALL show the picture alone and subdued.

#### Scenario: A Claude Code session works
- **GIVEN** a Claude Code session works in `fix-login`
- **WHEN** the list is shown
- **THEN** the badge of `fix-login` is the picture of Claude with the working border

#### Scenario: Both clients in one worktree
- **GIVEN** a Claude Code session and a Codex session in `fix-login`
- **WHEN** the list is shown
- **THEN** `fix-login` shows both pictures, and each has the look of its own sessions

#### Scenario: Two sessions of one client
- **GIVEN** two Codex sessions in `fix-login`, one idle and one working
- **WHEN** the list is shown
- **THEN** `fix-login` shows one picture of Codex, with the working border

### Requirement: The badge names the sessions
Pointing at the badge, or reaching it by keyboard, SHALL show each session of that worktree: its name, its client (Claude Code or Codex) and what it does. What it does is one of: works, waits for an answer, waits for a permission, is done, had an error, is idle, cannot be reached.

#### Scenario: One working session
- **GIVEN** a Codex session named "login fix" that works in `fix-login`
- **WHEN** the user points at the badge
- **THEN** the text names "login fix", Codex, and that it works

#### Scenario: A session that waits for a permission
- **GIVEN** a Claude Code session in `fix-login` that waits for a permission
- **WHEN** the user points at the badge
- **THEN** the text says that it waits for a permission

### Requirement: Nothing interrupts the user
The app SHALL NOT play a sound, show a system notification, open a window or add a question because of an agent session. An action that ran without a question before SHALL run without a question when an agent works in the worktree.

#### Scenario: A check-out where an agent works
- **GIVEN** an agent works in the current worktree
- **WHEN** the user checks out another branch
- **THEN** the check-out runs as it does without an agent, with no question

#### Scenario: A stash where an agent works
- **GIVEN** an agent works in the current worktree
- **WHEN** the user chooses Stash
- **THEN** the stash runs as it does without an agent, with no question

#### Scenario: A session starts to work
- **GIVEN** the app is open
- **WHEN** a session in a worktree starts to work
- **THEN** only the badge changes; there is no sound and no notification

### Requirement: A line in the questions that exist
The questions that the app already asks before Remove worktree and before Discard all SHALL say that an agent works in that worktree, and name the session, when one works there at the moment the question opens. The question SHALL have the same choices as without an agent.

#### Scenario: Remove a worktree where an agent works
- **GIVEN** a session named "login fix" works in `fix-login`
- **WHEN** the user opens Remove worktree for `fix-login`
- **THEN** the question has a line that an agent works there and names "login fix", and its choices are unchanged

#### Scenario: Discard all with an open session only
- **GIVEN** the only session in the worktree is idle
- **WHEN** the user chooses Discard all
- **THEN** the question has no line about an agent

### Requirement: Bell Tower is the only source
The list of sessions SHALL come from Bell Tower's own command for listing live sessions. The app SHALL NOT install hooks in an agent client and SHALL NOT look for agent processes itself. Where Bell Tower is not installed, or on a system where it does not run, the app SHALL show no badge and SHALL behave as it does today.

#### Scenario: No Bell Tower
- **GIVEN** Bell Tower is not installed
- **WHEN** the app shows the worktrees
- **THEN** there is no badge, no message about Bell Tower, and every action works as before

#### Scenario: Both clients
- **GIVEN** a Claude Code session in one worktree and a Codex session in another
- **WHEN** the list is shown
- **THEN** both worktrees have the badge, by the same rules

### Requirement: A list that cannot be read shows no badge
When Bell Tower's command fails, does not answer within a few seconds, or gives output that the app cannot read, the app SHALL show no badge and no error, and SHALL try again at the next refresh. A session whose folder or key is missing SHALL be left out; the other sessions SHALL still be shown. Fields that the app does not know SHALL be ignored.

#### Scenario: The command hangs
- **GIVEN** Bell Tower's command does not answer
- **WHEN** the app reads the list
- **THEN** the read ends after a few seconds, no badge is shown, and no action of the app waits for it

#### Scenario: Unknown fields and a broken entry
- **GIVEN** a list with fields that the app does not know, and one session without a folder
- **WHEN** the app reads the list
- **THEN** the session without a folder is left out and the others get their badges

#### Scenario: An activity that the app does not know
- **GIVEN** a session whose activity is a word that the app does not know
- **WHEN** the list is shown
- **THEN** its worktree has the badge with the open look

### Requirement: The badge stays current without load
The app SHALL read the list again at a slow, regular pace while its window is in use, and when the user opens one of the two questions. It SHALL NOT read the list while its window is in the background, and SHALL NOT start a second read while one runs.

#### Scenario: A session starts while the app is open
- **GIVEN** the app is in use and a worktree has no badge
- **WHEN** a session starts in that worktree
- **THEN** the badge appears at the next regular read, with no action of the user

#### Scenario: The window is in the background
- **GIVEN** the app's window is not in use
- **WHEN** time passes
- **THEN** the app starts no read of the list

### Requirement: The app only reads
The app SHALL NOT change anything of Bell Tower or of an agent session: no setting, no file, no name, no focus. It SHALL keep the list only in memory.

#### Scenario: Reading the list
- **WHEN** the app reads the list
- **THEN** it runs only the listing command, and writes no file with the sessions
