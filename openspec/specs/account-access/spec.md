# account-access Specification

## Purpose

Controls who can get into JobPilot and makes sure the sign-in page tells a stranger nothing about its users.

## Requirements

### Requirement: Registration is closed
The system SHALL NOT let visitors create accounts, neither through the site nor through the authentication API.

#### Scenario: Visitor opens the sign-in page
- **WHEN** a signed-out visitor opens the sign-in page
- **THEN** the page offers sign-in only

#### Scenario: Direct registration
- **WHEN** someone sends a registration request straight to the authentication API of a deployed environment
- **THEN** no account is created

### Requirement: Sign-in reveals nothing about accounts
The system SHALL answer a failed sign-in with the same message whether or not the account exists, and SHALL NOT show messages from the authentication service.

#### Scenario: Unknown email and wrong password
- **WHEN** one visitor enters an unknown email and another a known email with a wrong password
- **THEN** both see the same message

#### Scenario: Service problem
- **WHEN** the authentication service fails or limits the requests
- **THEN** the visitor sees a general message that asks to try again later

### Requirement: Sign-in returns only to JobPilot
After sign-in the system SHALL continue only to an address inside JobPilot.

#### Scenario: Continuing a connection
- **WHEN** a signed-out user starts connecting Claude and then signs in
- **THEN** they arrive at the approval page of that connection

#### Scenario: Foreign address
- **WHEN** a link to the sign-in page names an address outside JobPilot to return to
- **THEN** the user arrives at the home page instead
