# stashing Specification

## Purpose

Lets the user put uncommitted changes aside and bring them back from the app, without losing them silently.

## Requirements

### Requirement: Stash changes
Stash in the toolbar, the working tree view and the command panel SHALL stash all uncommitted changes, staged, unstaged and untracked files that are not ignored, with git's default message. The command panel and a menu on the Stash button SHALL also offer to stash with a message typed in a prompt. Stash SHALL be unavailable when there is nothing to stash.

#### Scenario: Stash
- **WHEN** the working tree has a modified file and an untracked file and the user chooses Stash
- **THEN** both are gone from the working tree, the stash is listed first in the sidebar, and it appears in the graph

#### Scenario: Stash with a message
- **WHEN** the user stashes with the message "half-done login"
- **THEN** the sidebar lists the stash with that message

#### Scenario: Clean working tree
- **WHEN** there are no uncommitted changes
- **THEN** Stash cannot be chosen

### Requirement: Pop and apply
Pop in the toolbar SHALL bring back the newest stash and remove it. The context menu of a stash, in the sidebar and in the graph, SHALL offer Pop and Apply for that stash; Apply keeps it. The app SHALL act on the stash the user saw: when the stash list changed in between, it SHALL say so and SHALL change nothing. When git cannot apply a stash cleanly, the app SHALL show git's message, and the stash SHALL stay in the list.

#### Scenario: Pop
- **WHEN** the user chooses Pop with one stash
- **THEN** its changes and untracked files are back in the working tree, and the stash is gone

#### Scenario: Apply an older stash
- **WHEN** the user applies the second stash from its menu
- **THEN** its changes are back and both stashes stay listed

#### Scenario: Conflict on pop
- **WHEN** the stash changes lines that were since changed in the working tree in a way git cannot merge
- **THEN** git's message is shown, the conflicted files show as conflicted, and the stash stays in the list

#### Scenario: Stash list changed
- **WHEN** an agent stashes in a terminal after the app read the list and the user pops the stash shown first
- **THEN** the app says the stashes changed, nothing is applied, and the list updates

### Requirement: Drop a stash
The context menu of a stash SHALL offer Drop, after a question that names the stash, its message and how many files it holds, and says they will be lost.

#### Scenario: Drop
- **WHEN** the user drops a stash and confirms
- **THEN** the stash is gone from the sidebar and the graph

#### Scenario: Cancel the question
- **WHEN** the user cancels the question
- **THEN** the stash stays

### Requirement: Drop question in plain words
The drop question SHALL read "Drop this stash?", show the stash's message without git's `WIP on <branch>: <hash>` code (a message the user wrote keeps every word), list up to ten files it holds followed by "and N more", and say that the files will be lost, in the singular for one file.

#### Scenario: A stash with one file
- **WHEN** the user drops the stash "On feature/x: half-done login" that holds `notes.txt`
- **THEN** the question reads "Drop this stash?", shows "On feature/x: half-done login", lists `notes.txt` and says "This file will be lost."

### Requirement: Draft a stash message
The prompt for a stash with a message SHALL offer Draft, which asks the client chosen for commit message drafts (Claude Code or Codex) for a message. Drafting SHALL run only when the user asks for it. The draft SHALL describe every change the stash would take: staged, unstaged and untracked files that are not ignored. It SHALL be one line of at most 72 characters, which fills the prompt's field and is not saved until the user confirms the stash.

#### Scenario: Draft from the working tree
- **WHEN** a file is modified and a new file is untracked, and the user opens Stash with a message and chooses Draft
- **THEN** after the client answers, the field holds one line that describes both changes, and nothing has been stashed yet

#### Scenario: Message already typed
- **WHEN** the user has typed in the field and chooses Draft
- **THEN** the app asks whether to replace it, and Cancel keeps what the user typed

#### Scenario: Cancel a draft
- **WHEN** a draft runs and the user chooses Cancel
- **THEN** the client stops at once, the field is as it was, and the prompt stays open

#### Scenario: Both clients
- **WHEN** the chosen client is Codex instead of Claude Code
- **THEN** Draft behaves the same and sends the same prompt

#### Scenario: Client unavailable
- **WHEN** the chosen client is missing or signed out
- **THEN** Draft is unavailable in the prompt, the prompt says why as the commit box does, and the stash can still be made with a typed message

### Requirement: Stash drafts follow the commit draft rules
Drafting a stash message SHALL follow the same rules as a commit message draft: the same check of the client, the same limits on large changes, nothing changed in the repository, no session or history left behind, Cancel in place of Draft while it runs, and a failure or a two-minute limit that leaves the field as it was with the reason shown. While a draft runs, the prompt SHALL show the raccoon thinking, still with reduced motion or the calm setting.

#### Scenario: The client fails
- **WHEN** the client ends with an error or takes longer than two minutes
- **THEN** the field is as it was, the prompt shows the reason, and the stash can still be made with a typed message
