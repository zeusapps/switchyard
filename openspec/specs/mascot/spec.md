# mascot Specification

## Purpose
Gives the app a friendly character that shows what the app is doing, without slowing work down or taking the place of clear text.

## Requirements

### Requirement: Mascot states
The app SHALL show a raccoon switchman whose pose follows what the app is doing:

- resting, when nothing else applies;
- napping, while no repository is open;
- swinging a lantern, while a history is being read for longer than a moment;
- looking through a magnifier, while a commit search runs for longer than a moment;
- holding a red signal, during a problem: git is missing, a repository cannot be opened or its folder is gone, a history cannot be read or refreshed, or the connection is lost.

#### Scenario: Resting
- **WHEN** a repository is open and nothing is being read
- **THEN** the mascot rests at home, and it blinks now and then

#### Scenario: Long read
- **WHEN** the history of a repository takes longer than 400 ms to appear
- **THEN** the mascot swings its lantern at home, and the main view says in text that the history is being read

#### Scenario: Quick read
- **WHEN** the history appears within 400 ms
- **THEN** the mascot does not change its pose, so nothing flashes

#### Scenario: Problem
- **WHEN** the folder of the active tab no longer exists
- **THEN** the mascot holds the red signal at home, and the message and its button are in the main view

#### Scenario: Recovery
- **WHEN** the connection is lost and then returns
- **THEN** the mascot shows the problem pose while the connection is lost and goes back to the pose that applies

### Requirement: Mascot home
The mascot's home SHALL be the bottom left corner of the window, above the status bar: a strip with a rail track along the bottom of the sidebar. The mascot SHALL stand on the rail at its left end, in the same size at every sidebar width, and the lantern it leaves behind SHALL stand on the rail too. The list of branches SHALL end above the strip and scroll there, so the mascot never covers an entry. The mascot SHALL be at home whenever a repository is open, also during a problem.

#### Scenario: Long list of branches
- **WHEN** the repository has more branches and tags than fit in the sidebar
- **THEN** the mascot stays in the corner, and the last entry of the list can be scrolled fully into view above it

#### Scenario: On the rail
- **WHEN** the mascot is at home in any pose, or only its lantern is there
- **THEN** its feet or the base of the lantern touch the rail without a gap

#### Scenario: Resized sidebar
- **WHEN** the user makes the sidebar wider or narrower
- **THEN** the mascot keeps its size and its place in the corner, and the track follows the width

#### Scenario: Another tab with a problem
- **WHEN** the user switches between a working tab and one whose folder is gone
- **THEN** the mascot changes its pose and stays in the corner

### Requirement: Moving in steam
When the mascot moves to another place, it SHALL leave in a puff of steam and then arrive in one at the new place. Its lantern SHALL stay on the track at home while it is away. While no repository is open, the mascot SHALL be in the empty main view, above the message and the button to open a repository. If the place it leaves has disappeared, only the arrival SHALL show. If it has to move again during a move, it SHALL arrive at the newest place. When the app starts, the mascot SHALL already be in its place, without steam.

#### Scenario: Last repository closed
- **WHEN** the user closes the last open repository
- **THEN** the message and the button appear at once, the mascot disappears from the corner in steam and arrives in steam in the main view, where it naps, and its lantern stays on the track

#### Scenario: Repository opened
- **WHEN** no repository is open and the user opens one
- **THEN** the repository appears at once, and the mascot arrives in the corner in steam

#### Scenario: Opened during a move
- **WHEN** the user opens a repository while the mascot is moving to the main view
- **THEN** the mascot arrives in the corner, and at no time are two mascots visible

#### Scenario: Problem with no repository open
- **WHEN** no repository is open and the chosen folder cannot be opened
- **THEN** the mascot holds the red signal where it is, in the main view

### Requirement: Mascot in questions
While the app asks a question in a dialog, such as whether to close a tab, discard changes or amend a commit that was already pushed, the mascot SHALL stand in the dialog beside the question, resting and without its lantern, and its home SHALL show only the lantern, so that one lantern is on screen. It SHALL move there in steam, and the dialog, its text and its buttons SHALL appear at once without waiting for the move. When the question closes, the mascot SHALL move in steam to the place that applies then. The app's smallest window leaves room for it in every question.

#### Scenario: Question about closing a tab
- **WHEN** a repository is open and the user asks to close its tab
- **THEN** the question appears at once, the mascot leaves the corner in steam and arrives in the question, and the corner shows only its lantern

#### Scenario: One lantern
- **WHEN** the mascot stands in any question
- **THEN** it is drawn without its lantern and makes no lantern gesture, and the lantern stands on the track at home

#### Scenario: Cancel
- **WHEN** the mascot stands in the question and the user chooses Cancel or presses Escape
- **THEN** the question closes and the mascot returns to the corner in steam, and the focus is where it was

#### Scenario: Last tab closed
- **WHEN** the user confirms closing the last open repository
- **THEN** the mascot moves from the question to the main view, where it naps

#### Scenario: Question in calm mode
- **WHEN** calm mode is on and the question appears
- **THEN** the mascot is shown in the question at once, without steam

### Requirement: Small reactions
The mascot SHALL react briefly and then return to the pose that applies:

- it shrugs once when a commit search finds nothing and the user has stopped typing for 600 ms;
- an ear perks up once for each burst of changes that something outside the app makes to the active repository;
- it tips its cap when the user clicks it or activates it with the keyboard, at most once in two seconds.

A problem SHALL take precedence over a reaction. No reaction SHALL follow a loss of work, such as a discard.

#### Scenario: Nothing found
- **WHEN** a search for text that no commit contains ends and the user has stopped typing
- **THEN** the mascot shrugs once, and the search says that nothing was found

#### Scenario: Back to an empty search
- **WHEN** the mascot has shrugged at a search, and the user opens another tab or a diff and returns to that search
- **THEN** the mascot does not shrug again

#### Scenario: Still typing
- **WHEN** the user keeps typing while searches come back empty
- **THEN** the mascot does not shrug until the typing pauses

#### Scenario: Cap tip
- **WHEN** the user clicks the mascot three times within a second
- **THEN** it tips its cap once, and the selection, the search and the keyboard focus in the graph are as before

#### Scenario: Reaction during a problem
- **WHEN** the connection is lost and the user clicks the mascot
- **THEN** the problem pose stays

### Requirement: Notice of outside changes
When something outside the app changes the active repository, the status bar SHALL say so in text for 10 seconds, and name what changed: the number of files with uncommitted changes, the history, or branches and tags. Changes that arrive in one burst SHALL make one notice. When the app's window is not active, the notice and the mascot's reaction SHALL wait until the user returns to it.

#### Scenario: Agent changes files
- **WHEN** the window is active and an agent edits five files of the active repository that had no changes
- **THEN** the status bar says that the repository was changed outside Switchyard and that five files have uncommitted changes, and the mascot's ear perks up once

#### Scenario: Back from a terminal
- **WHEN** the user commits in a terminal and then returns to the window
- **THEN** the notice says that the history changed and stays for 10 seconds from the return

#### Scenario: More changes after the return
- **WHEN** the notice says that the history changed and an agent edits three files a moment later
- **THEN** the notice names both the history and the three files

#### Scenario: Everything committed
- **WHEN** the user commits all changes in a terminal
- **THEN** the notice says that the history changed and does not mention zero files

#### Scenario: Nothing new
- **WHEN** the user returns to the window and the repository is as before
- **THEN** there is no notice and no reaction

#### Scenario: Another tab
- **WHEN** something changes a repository whose tab is not active
- **THEN** there is no notice for it

### Requirement: One mascot at a time
At most one mascot SHALL be visible, also during a move. The app's icon does not count as a mascot.

#### Scenario: Away from home
- **WHEN** the main view shows the mascot
- **THEN** the corner shows only its lantern on the track

### Requirement: Mascot never in the way
The mascot SHALL NOT delay a result, an action or a key press, SHALL NOT move the keyboard focus on its own and SHALL NOT cover text or controls. A message SHALL always say in text what the pose shows. Screen readers SHALL get that text and not the drawing, and the mascot SHALL be a button with a name. In a view too small for both, the text and controls SHALL remain and the mascot SHALL be left out.

#### Scenario: Result during an animation
- **WHEN** a history arrives while the mascot swings its lantern
- **THEN** the graph appears at once

#### Scenario: Screen reader
- **WHEN** a history is being read for longer than a moment
- **THEN** the text that says so is announced once, and the drawing is hidden from the screen reader

#### Scenario: Small window
- **WHEN** the window has its minimum size
- **THEN** the messages and buttons of empty and problem views are fully visible, and the list of branches can still be used

### Requirement: Calm mode
The app SHALL offer a calm mode that shows every pose without motion and every move without steam. It SHALL be off by default, available from the command panel and the mascot's context menu, and remembered between runs. When the operating system asks for reduced motion, the mascot SHALL be still as well.

#### Scenario: Turn on calm mode
- **WHEN** the user turns calm mode on and restarts the app
- **THEN** the mascot changes its pose but does not move, before and after the restart

#### Scenario: Moving in calm mode
- **WHEN** calm mode is on and the user closes the last repository
- **THEN** the mascot is shown in the main view at once, without steam

#### Scenario: System setting
- **WHEN** the operating system asks for reduced motion and calm mode is off
- **THEN** the mascot is still

### Requirement: Quiet in the background
The mascot SHALL NOT move while the app's window is hidden or is not the active window. While it rests or naps, it SHALL move in short gestures with still pauses between them.

#### Scenario: Another program is active
- **WHEN** the user switches to another program and later back
- **THEN** the animation pauses and then continues

### Requirement: Mascot during a draft
While a commit message draft runs, the mascot SHALL think where it is: lantern held up, looking up, with thought dots, while the commit box offers Cancel. When the draft is ready, it SHALL hold the drafted ticket out for reading once, without celebrating, and then return to the pose that applies. After a cancel or a failure it SHALL return to the pose that applies without a reaction. Calm mode and reduced motion SHALL show the thinking pose still, and no ticket reaction.

#### Scenario: Draft runs
- **WHEN** the user chooses Draft
- **THEN** the mascot thinks until the draft ends, and the commit box offers Cancel

#### Scenario: Draft ready
- **WHEN** a draft fills the message box
- **THEN** the mascot holds the ticket out once and returns to rest

#### Scenario: Draft cancelled
- **WHEN** the user cancels a draft
- **THEN** the mascot returns to rest without a reaction

### Requirement: Mascot during sync
At home, the mascot SHALL wave a green flag while a push runs for longer than a moment, and SHALL only swing its lantern while a fetch or pull does. When the remote rejects a push, it SHALL hold the red signal beside the stopped train until the user acts or dismisses the message. The force-push question SHALL show the mascot covering its eyes, and nothing SHALL play after a force push. Calm mode, reduced motion and the window being inactive SHALL keep these poses still, as for the other states.

#### Scenario: Push
- **WHEN** a push takes longer than 400 ms
- **THEN** the mascot waves the green flag at home until the push ends, and then rests

#### Scenario: Quick fetch
- **WHEN** a fetch ends within 400 ms
- **THEN** the mascot does not change its pose

#### Scenario: Rejected push
- **WHEN** the remote rejects a push
- **THEN** the mascot holds the red signal at home, and the message with Pull and Force push is in the interface, not beside the mascot

#### Scenario: Force-push question
- **WHEN** the force-push question opens
- **THEN** the mascot covers its eyes in the question, and after the push it returns home resting, without a reaction

### Requirement: Mascot when stashing
Stashing and popping SHALL play a short one-shot of the crate going onto or coming off the shelf. Dropping a stash, deleting a branch and the other actions that lose work SHALL play nothing. Calm mode, reduced motion and the window being inactive SHALL keep it still.

#### Scenario: Stash
- **WHEN** the user stashes changes
- **THEN** the crate one-shot plays once, shorter than 400 ms, and the mascot rests

### Requirement: Mascot during merges and conflicts
After a merge or fast-forward made in the app, the mascot SHALL pull a switch lever once, in about 0.8 seconds. While a merge or rebase has conflicted files, it SHALL hold the conflict pose at home: the red signal with a puzzled look. When the last conflicted file is marked resolved, the signal SHALL turn green once, and the mascot SHALL then rest. Aborting SHALL play nothing. Calm mode, reduced motion and an inactive window SHALL keep these still, as for the other states. The conflict pose SHALL have the highest priority.

#### Scenario: Merge
- **WHEN** a merge finishes without conflicts
- **THEN** the lever one-shot plays once and the mascot rests

#### Scenario: Conflicts and the last resolution
- **WHEN** a merge stops with conflicts and the user marks the last file resolved
- **THEN** the conflict pose holds until then, the signal turns green once, and the mascot rests

#### Scenario: Abort
- **WHEN** the user aborts a merge
- **THEN** the mascot rests without a reaction

### Requirement: Mascot with a collapsed sidebar
While the sidebar is collapsed, the mascot's home and the mascot SHALL NOT be shown, and nothing SHALL take their place in the window. The mascot SHALL keep its state meanwhile and SHALL be at home in that state when the sidebar opens. The requirement "Mascot home" SHALL apply while the sidebar is open. The mascot in questions SHALL NOT change.

#### Scenario: The sidebar is collapsed
- **GIVEN** a repository is open and the mascot is at home
- **WHEN** the user collapses the sidebar
- **THEN** the home and the mascot are gone with it, the status bar still says what the app does, and the mascot is at home again in its current state when the sidebar opens
