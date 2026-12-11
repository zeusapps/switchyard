# Spec Delta

## MODIFIED Requirements

### Requirement: Keeping the user's place
A refresh SHALL keep the selected commit, the scroll position, the search, the sidebar filter, an open diff with its scroll position, and a comparison. When the selected commit is no longer in the graph, the selection SHALL be cleared and an open diff of it SHALL close. When one side of a comparison is no longer in the graph, the comparison SHALL end.

#### Scenario: Selection kept
- **WHEN** the view refreshes and the selected commit is still in the graph
- **THEN** it stays selected, and the commit row at the top of the visible area stays at the top unless it was removed

#### Scenario: Selected commit gone
- **WHEN** the view refreshes after the selected commit became unreachable
- **THEN** nothing is selected and the details panel says so

#### Scenario: Search kept
- **WHEN** the view refreshes while a search is open
- **THEN** the search stays open with its text and its matches are updated

#### Scenario: Commit diff kept
- **WHEN** the diff of a file in a commit is open and a commit is made elsewhere in the repository
- **THEN** the diff stays open at the same place

#### Scenario: Comparison side gone
- **WHEN** a comparison is shown and the view refreshes after one of its sides became unreachable
- **THEN** the comparison ends, and the side that is still in the graph stays selected

## ADDED Requirements

### Requirement: Refreshing working tree changes
While the uncommitted changes row is selected, the working tree lists SHALL update when the working tree or the index changes outside the app. An open working tree diff SHALL be read again and keep its scroll position as far as the file still allows. When its file no longer has changes in that group, the diff SHALL say so instead of closing.

#### Scenario: File edited while listed
- **WHEN** the working tree lists are shown and an agent edits another tracked file
- **THEN** that file appears in the unstaged group within a few seconds

#### Scenario: Open diff edited
- **WHEN** the diff of an unstaged file is open and the file is edited outside the app
- **THEN** the diff shows the new changes, and the lines in view stay in view where they still exist

#### Scenario: Change staged from a terminal
- **WHEN** the diff of an unstaged file is open and the whole file is staged from a terminal
- **THEN** the file moves from the unstaged group to the staged group, and the open diff says that the file has no unstaged changes any more
