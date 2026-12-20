# tag-management Specification

## Purpose

Lets the user mark commits with tags, remove them, and send them to a remote from the app.

## Requirements

### Requirement: Create a tag
The context menu of a commit and the command panel SHALL offer to create a tag at that commit. A prompt SHALL ask for the name and an optional message. Without a message the tag SHALL be lightweight; with one it SHALL be annotated. A name git does not accept, or one a tag already has, SHALL be refused in the prompt with the reason.

#### Scenario: Lightweight tag
- **WHEN** the user creates the tag `v1.0` at a commit without a message
- **THEN** the sidebar lists `v1.0` and the graph shows its label on that commit

#### Scenario: Annotated tag
- **WHEN** the user creates `v1.1` with the message "First beta"
- **THEN** the tag is annotated with that message, and git's configuration decides about signing

#### Scenario: Existing name
- **WHEN** the user types the name of an existing tag
- **THEN** the prompt says the tag exists, and its confirm button cannot be chosen

### Requirement: Delete a tag
The context menu of a tag SHALL offer Delete, after a question that names the tag and says that remotes it was pushed to keep it.

#### Scenario: Delete
- **WHEN** the user deletes `v1.0` and confirms
- **THEN** the tag is gone from the sidebar and the graph, and its commit stays

### Requirement: Push a tag
The context menu of a tag SHALL offer to push it to a remote: directly when the repository has one remote, and with a choice of remote when it has several. It SHALL run as network work with progress and cancel. A remote that already has a different tag of that name SHALL refuse, and the app SHALL show git's message and SHALL NOT force it.

#### Scenario: Push a tag
- **WHEN** the user pushes `v1.0` to `origin`
- **THEN** the remote holds `v1.0` at the same commit

#### Scenario: Tag differs on the remote
- **WHEN** the remote already has `v1.0` at another commit
- **THEN** git's message is shown and neither tag changes

#### Scenario: No remote
- **WHEN** the repository has no remote
- **THEN** pushing a tag cannot be chosen
