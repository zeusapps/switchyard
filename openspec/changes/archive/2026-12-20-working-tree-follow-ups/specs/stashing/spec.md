## ADDED Requirements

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
