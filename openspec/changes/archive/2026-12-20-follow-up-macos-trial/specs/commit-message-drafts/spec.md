# Spec Delta

## MODIFIED Requirements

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
