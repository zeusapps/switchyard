# local-checks Specification

## Purpose

Local builds and tests leave the computer usable for the person who works on it, and two heavy runs do not disturb each other.

## Requirements

### Requirement: Quiet runs
The repository SHALL have a script that runs any build or test command quietly: at a priority below normal, on at most half of the logical processors, with two browser test workers and two build processes. The processor limit SHALL apply to every process that the command starts. The priority SHALL apply to every process, except for a program that sets its own and the processes that such a program starts.

#### Scenario: Run the tests quietly
- **WHEN** a test command runs through the script on Windows
- **THEN** the command and the processes it starts have a priority below normal and may use at most half of the logical processors

#### Scenario: A program sets its own priority
- **WHEN** a program in a quiet run on Windows raises the priority of its own processes, as Edge does in the browser tests, or a build that a script or an `npm` command starts
- **THEN** those processes still may use at most half of the logical processors, and the documentation names this limitation

#### Scenario: Quiet run on macOS
- **WHEN** a command runs through the script on macOS, which has no processor limit for a process
- **THEN** it runs at a lower priority and with the worker and process limits, and the documentation names the missing processor limit

### Requirement: The command behaves as without the script
The script SHALL pass the command's arguments unchanged except for the limits of a build, show its output as it comes, and end with its exit code. A choice of full speed SHALL run the command without the limits and without waiting. GitHub runs SHALL NOT use the script.

#### Scenario: The command fails
- **WHEN** a command that runs through the script ends with a nonzero exit code
- **THEN** the script ends with the same exit code

#### Scenario: Full speed
- **WHEN** the script is started with the choice of full speed
- **THEN** the command runs at normal priority on all processors, and does not wait for another run

### Requirement: One quiet run at a time
Only one quiet run SHALL work at a time for a user of the computer, across all checkouts and worktrees. A second one SHALL say which run it waits for, and start when that run ends. A run that ended in any way, a crash included, SHALL NOT keep later runs waiting. A quiet run started from inside another quiet run SHALL start at once.

#### Scenario: Second run waits
- **WHEN** a quiet run starts while another one works in a different worktree
- **THEN** it names the running command and its folder, waits, and starts after that run ends

#### Scenario: The running script is ended
- **WHEN** the script of the working run is ended from outside
- **THEN** the next quiet run starts and does not wait forever

#### Scenario: Script inside a quiet run
- **WHEN** a command that runs quietly starts the script again
- **THEN** the inner command runs at once under the same limits
