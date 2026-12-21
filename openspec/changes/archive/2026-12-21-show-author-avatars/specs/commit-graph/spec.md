# Spec Delta

## ADDED Requirements

### Requirement: Author pictures in graph nodes
A commit node SHALL be 20 px across. When the author has a picture, the node SHALL show it in place of the initials, clipped to the circle, with a ring in the lane's color. Otherwise the node SHALL show the initials as before. Merge and stash nodes SHALL NOT change.

#### Scenario: Author picture in the node
- **WHEN** the author of a commit has a picture
- **THEN** the commit's node shows the picture clipped to a circle 20 px across, with a ring in the lane's color, and the author's name and short hash on hover

#### Scenario: Node without a picture
- **WHEN** the author has no picture, the picture is not known yet, or pictures are off
- **THEN** the node shows the author's initials in the lane's color

#### Scenario: Merge node unchanged
- **WHEN** the graph shows a merge commit whose author has a picture
- **THEN** its node is the smaller node without a picture or initials

### Requirement: Pictures of people in the details panel
The details panel SHALL show the author's picture before their name in the compact summary and in the expanded details, and a smaller picture in each co-author badge. Where a person has no picture, the same circle SHALL show their initials. The committer, when different from the author, SHALL have no picture.

#### Scenario: Pictures of the author and co-authors
- **WHEN** the user selects a commit by an author with a picture and with a co-author `Claude <noreply@anthropic.com>`
- **THEN** the compact summary shows the author's picture before their name and Claude's built-in picture in the co-author badge, and the expanded details show the author's picture before their name

#### Scenario: Co-author without a picture
- **WHEN** a co-author has no picture
- **THEN** their badge shows their initials in the place of the picture, and their email still appears on hover
