# author-pictures Specification

## Purpose

Gives each person in the history a small picture, taken only from sources that need no sign-in and cached by the app, with the initials wherever there is no picture.

## Requirements

### Requirement: Sources of a picture
The app SHALL find a person's picture from their email, in this order, and stop at the first that gives one: a built-in picture for a known agent; the GitHub picture of the account id in a GitHub noreply email; the Gravatar picture of the email's SHA256 hash. Before it is hashed or compared, the email SHALL be trimmed and lowercased. The app SHALL ask no other service.

#### Scenario: Known agent
- **WHEN** a person is Claude (`noreply@anthropic.com`) or Codex
- **THEN** they get the built-in picture of that agent, and no request leaves the app

#### Scenario: GitHub noreply email
- **WHEN** a person's email is `12345+octo@users.noreply.github.com`
- **THEN** the picture is GitHub's picture of account 12345, and the request sends the account id, not the email

#### Scenario: Other email on Gravatar
- **WHEN** a person's email is ` Ann@Example.COM ` and Gravatar has a picture for the hash of `ann@example.com`
- **THEN** the picture is that Gravatar picture

#### Scenario: No picture anywhere
- **WHEN** Gravatar answers that it has no picture for the email
- **THEN** the person has no picture, and the places that show pictures show the initials

#### Scenario: Person without an email
- **WHEN** a co-author line names a person without an email
- **THEN** no request is made and the person has no picture

### Requirement: Picture cache
The app SHALL keep each picture it fetched, and each "no picture" answer, in the data folder, and SHALL use them without a new request. A picture SHALL be fetched again after 7 days and a "no picture" answer asked again after 1 day; until a new answer arrives, the cached one stays in use. A failed request SHALL NOT be stored as "no picture".

#### Scenario: Cached picture
- **WHEN** a picture was fetched less than 7 days ago and the app is restarted
- **THEN** the picture is shown with no outside request

#### Scenario: Offline
- **WHEN** the computer has no network
- **THEN** cached pictures are shown, people without a cached answer show initials, and no error is shown

#### Scenario: Failed request
- **WHEN** a request fails because of the network or a server error
- **THEN** the person shows initials for now, and the app asks again later instead of remembering "no picture"

#### Scenario: Old picture
- **WHEN** a cached picture is older than 7 days
- **THEN** the cached picture is shown while the app fetches it again, and a new picture replaces it

### Requirement: Requests that leave the app
The app SHALL ask an outside service only about people in the commits the user sees: the rows on screen and the commit in the details panel. It SHALL ask about each person at most once at a time, and SHALL send no cookies, no stored credentials and no information about the repository.

#### Scenario: Long history
- **WHEN** the user opens a history of 80,000 commits by 300 people and looks only at the first screen
- **THEN** only the people of the first screen are looked up

#### Scenario: Same person many times
- **WHEN** one person authored every visible commit
- **THEN** at most one request is made for that person

### Requirement: Turning pictures off
Pictures SHALL be on by default. The command panel SHALL offer a command that turns them off or on, and the choice SHALL be kept in preferences. While pictures are off, every place SHALL show initials and no request SHALL leave the app.

#### Scenario: Turn pictures off
- **WHEN** the user runs the command to turn pictures off
- **THEN** every node and the details panel show initials at once, and no outside request is made until pictures are turned on again

#### Scenario: Choice survives a restart
- **WHEN** the user turned pictures off and restarts the app
- **THEN** pictures are still off
