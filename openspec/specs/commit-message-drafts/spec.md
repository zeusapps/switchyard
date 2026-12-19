# commit-message-drafts Specification

## Purpose
Drafting a commit message from the staged changes with Claude Code or Codex, so the user can commit agents' work quickly and edit the message first.

## Requirements

### Requirement: Draft a commit message
The commit box SHALL offer a Draft action while changes are staged. Drafting SHALL run only when the user asks for it, because it sends the staged diff to the client's provider. The draft SHALL fill the summary with its first line and the description with the rest. When the summary or the description already holds text, the app SHALL ask before replacing it. A draft SHALL never be committed automatically. With Amend ticked, the draft SHALL describe the last commit's changes together with the staged changes. The action SHALL also be in the command panel. While a draft runs, the message box and the Draft action SHALL show a moving multicolored border, so that it is clear the AI is working; with reduced motion the border SHALL stay still. In the question before replacing, Replace SHALL be the default answer, chosen by Enter.

#### Scenario: Draft from staged changes
- **WHEN** files are staged, the message box is empty, and the user chooses Draft
- **THEN** after the client answers, the summary and the description hold the draft, and nothing is committed

#### Scenario: Message already typed
- **WHEN** the user has typed a summary and chooses Draft
- **THEN** the app asks whether to replace the message, Enter replaces it, and Cancel keeps what the user typed

#### Scenario: Something is happening
- **WHEN** a draft runs
- **THEN** the message box and the Draft action show a moving multicolored border until the draft ends, and with reduced motion the border is still

#### Scenario: Nothing staged
- **WHEN** no change is staged and Amend is not ticked
- **THEN** Draft is not available, and the commit box says why

### Requirement: Finding the clients
The app SHALL find Claude Code and Codex on the user's machine and check whether each is signed in, without showing the client's account details. A client that is missing or signed out SHALL be explained where Draft is offered, with what to do: install it, or sign in by running it once in a terminal. While Draft is unavailable because a client is missing or signed out, the app SHALL look at the clients again when the user returns to its window, at most once every 10 seconds, so that Draft becomes available after the user installs or signs in without restarting the app. On macOS the app SHALL also find clients that are on the user's login shell path, because an app started from the Finder does not inherit it. On Windows the app SHALL run a client installed as a command script without passing the prompt on its command line.

#### Scenario: Client signed out
- **WHEN** Claude Code is the chosen client and it is installed but not signed in
- **THEN** Draft is unavailable and the commit box says to sign in to Claude Code by running `claude` in a terminal, and shows no account details

#### Scenario: Sign in while the app runs
- **WHEN** the chosen client is signed out, the user signs in to it in a terminal while the app runs, and returns to the app's window
- **THEN** Draft becomes available without a restart, for Claude Code and for Codex alike

#### Scenario: No look while Draft is available
- **WHEN** Draft is available and the user returns to the app's window
- **THEN** the app does not run the clients' checks again

#### Scenario: No client installed
- **WHEN** neither client is found
- **THEN** Draft is unavailable and the commit box names both clients and how to install them

### Requirement: Choosing the client
A setting SHALL choose the client for drafts: Claude Code or Codex. Until the user chooses, the default SHALL be the first one installed, Claude Code before Codex. Each client SHALL use its own default model. The choice SHALL be kept across restarts and SHALL be available from the command panel.

#### Scenario: Only Codex installed
- **WHEN** Codex is installed and signed in, Claude Code is not installed, and the user has not chosen a client
- **THEN** Draft uses Codex

#### Scenario: User's choice kept
- **WHEN** the user chooses Codex and restarts the app
- **THEN** drafts still use Codex

### Requirement: What a draft sends
A draft SHALL send one shared prompt, the same for both clients, with the staged diff, the name of the current branch, the subjects of the last 10 commits of the current branch, and the user's instructions for all repositories and for this repository. The diff SHALL be limited to about 100 kB. Lock files and generated files SHALL be listed only by name and their added and removed line counts. When the diff is larger than the limit, the files that fit SHALL be sent whole, the rest by name and line counts, and the prompt SHALL say that the diff is partial. The prompt SHALL tell the client that the branch name may hold a ticket id that the instructions can ask for, and SHALL ask for no trailers such as `Co-authored-by` unless the instructions ask for them. The prompt and the diff SHALL reach the client through standard input, never on its command line.

#### Scenario: Ticket from the branch
- **WHEN** the current branch is `feature/DEP-123-parser` and the instructions say "Start the summary with the ticket id from the branch name"
- **THEN** the prompt holds the branch name, and the drafted summary can start with `DEP-123`

#### Scenario: Lock file staged
- **WHEN** the staged changes include `package-lock.json` and a source file
- **THEN** the draft request lists `package-lock.json` by name with its line counts and sends the source file's diff in full

#### Scenario: Large diff
- **WHEN** the staged diff is 400 kB
- **THEN** the request holds about 100 kB of whole files, lists the others by name and line counts, and says the diff is partial, and the draft still arrives

### Requirement: A draft is safe to run
A draft SHALL NOT edit files, run commands, leave a client session or history entry behind, or start the user's client hooks. The client SHALL run in an empty temporary folder that is removed afterwards. When a client reports that it ran a command or used a tool, the app SHALL discard that draft and say so.

#### Scenario: No traces
- **WHEN** a draft finishes with either client
- **THEN** the repository's files and index are unchanged, no new client session or history entry exists, and none of the user's hooks ran

### Requirement: Cancel and failures
While a draft runs, the commit box SHALL offer Cancel in place of Draft, and the rest of the app SHALL stay usable. Cancel SHALL stop the client process at once and leave the message box as it was. A draft that fails or takes longer than two minutes SHALL end with a short message that names the client and what to try, and SHALL leave the message box as it was.

#### Scenario: Cancel
- **WHEN** the user chooses Cancel while a draft runs
- **THEN** the client process ends, the message box is unchanged, and Draft is offered again

#### Scenario: Client fails
- **WHEN** the client exits with an error
- **THEN** the commit box shows a short message naming the client and keeps the message box unchanged

### Requirement: Instructions for drafts
The settings SHALL hold instructions for drafts for all repositories and for each repository, kept by the app and never written into the repository. Both SHALL be sent with every draft for that repository, the repository's after the general ones.

#### Scenario: Repository instructions
- **WHEN** the user sets "Start the summary with the ticket number" for one repository
- **THEN** drafts in that repository follow it, and drafts in other repositories do not receive it
