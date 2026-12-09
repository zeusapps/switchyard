# local-server-access Specification

## Purpose
Keeps the app's local server private to its own window, so that web pages and other machines cannot read repositories or run git operations through it.

## Requirements

### Requirement: Loopback only
The server SHALL accept connections only from the same machine, on a port chosen at each start.

#### Scenario: Connection from the network
- **WHEN** another machine connects to the app's port
- **THEN** the connection is not accepted

#### Scenario: Two copies running
- **WHEN** two copies of the app run at the same time with different data folders
- **THEN** both work, and neither accepts the other's credentials

### Requirement: Per-launch credentials
Every data request and live connection SHALL require a credential that is valid only for the current run. The app's window SHALL obtain it with a single-use token that expires. Neither SHALL appear in logs or process arguments.

#### Scenario: Request without a credential
- **WHEN** a local program requests data without the credential
- **THEN** the server refuses with status 401 and returns no data

#### Scenario: Token used twice
- **WHEN** a single-use token that was already exchanged is presented again
- **THEN** the server refuses and issues no credential

#### Scenario: Credential from an earlier run
- **WHEN** a credential from an earlier run is presented
- **THEN** the server refuses with status 401

### Requirement: Foreign pages are refused
The server SHALL refuse every request whose `Host` is not the app's own address, or whose `Origin` or fetch metadata shows that another site sent it, even if the credential is present.

#### Scenario: Another web page sends a request
- **WHEN** a page from another origin requests the app's address
- **THEN** the server refuses with status 403 and performs no action

#### Scenario: Another name resolves to this machine
- **WHEN** a request arrives with a `Host` other than the app's own address and port
- **THEN** the server refuses with status 403

### Requirement: Restricted interface content
The interface SHALL load scripts, styles, images and connections only from the app itself and SHALL NOT be embeddable in another page.

#### Scenario: Remote content in the interface
- **WHEN** content shown in the interface refers to a script or image on another host
- **THEN** it is not loaded
