# claude-connection Specification

## Purpose

Lets a user connect their own Claude to their JobPilot account, understand what they allow, and take it back.

## Requirements

### Requirement: The user approves each connection
The system SHALL give an application access to a user's data only after that user, signed in, approved the application on a JobPilot page.

#### Scenario: Approval page
- **WHEN** a signed-in user is asked to approve a connection
- **THEN** the page names the application, the host that receives the access, the account in use, and what the application can read and write

#### Scenario: Approve
- **WHEN** the user approves
- **THEN** the application gets access to this user's data and the user returns to it

#### Scenario: Deny
- **WHEN** the user denies
- **THEN** the application gets no access and is told so

#### Scenario: Invalid request
- **WHEN** the approval page is opened with a missing, used or expired request
- **THEN** it explains the problem and approves nothing

### Requirement: Only known applications can ask
The system SHALL accept connection requests only from applications that the maintainer registered, and SHALL send the result only to an address registered for that application.

#### Scenario: Unknown application
- **WHEN** an application that is not registered starts a connection or tries to register itself
- **THEN** the request is refused

#### Scenario: Changed return address
- **WHEN** a registered application asks to send the result to another address
- **THEN** the request is refused

### Requirement: The user can disconnect
The system SHALL show users their connected applications and let them disconnect each one. Disconnecting SHALL ask for confirmation first, and say what stops.

#### Scenario: Disconnect
- **WHEN** a user disconnects an application and confirms it
- **THEN** it can no longer renew its access, and access it already holds ends within one hour

#### Scenario: Cancel
- **WHEN** a user cancels the confirmation
- **THEN** the application stays connected

### Requirement: A connection cannot take over the account
Access given to an application SHALL NOT be enough to change the user's email or password.

#### Scenario: Password change with a connection's access
- **WHEN** an application uses its access to change the password or email of the user
- **THEN** the account stays unchanged

### Requirement: Runs work without the user's computer
The system SHALL let a connected Claude complete an analysis run on a schedule without the user being present.

#### Scenario: Scheduled run
- **WHEN** the schedule starts while the user's computer is off
- **THEN** a run with the trigger `scheduled` is recorded and its analyses are stored
