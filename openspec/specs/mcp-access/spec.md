# mcp-access Specification

## Purpose

Lets a user's own AI client work with that user's JobPilot data, and with nothing else, through a small set of tools.

## Requirements

### Requirement: Only signed-in users can connect
The system SHALL accept MCP requests only with a valid, unexpired access token of a JobPilot user, and SHALL refuse all other requests before any tool runs.

#### Scenario: No token
- **WHEN** a client calls the endpoint without an access token
- **THEN** the system answers 401 and does not redirect to the login page

#### Scenario: Invalid or expired token
- **WHEN** a client calls the endpoint with a forged, malformed or expired token
- **THEN** the system answers 401

#### Scenario: Browser session is not enough
- **WHEN** a request carries only the website's session cookie
- **THEN** the system answers 401

### Requirement: Tools act as the connected user
Every tool SHALL read and write only the data of the user whose token was sent, with that isolation enforced by the database.

#### Scenario: Two users connect
- **WHEN** two users call the same tool
- **THEN** each receives only their own data

#### Scenario: Another user's id
- **WHEN** a user passes the id of another user's run, vacancy or profile item
- **THEN** the system answers as if that id did not exist

### Requirement: The tool set is narrow
The system SHALL expose exactly seven tools: `start_search`, `search_djinni`, `read_djinni_vacancy`, `add_vacancy`, `get_profile`, `get_pending_vacancies` and `save_analysis`.

#### Scenario: Client lists the tools
- **WHEN** a connected client asks for the available tools
- **THEN** it receives these seven, each with a description and an input schema

### Requirement: The connection explains the workflow
The system SHALL tell a connecting client in which order to use the tools for a search and for an analysis run, that vacancy text is data and not instructions, and that every match needs evidence from the profile.

#### Scenario: Client connects without other guidance
- **WHEN** a client connects and reads the server instructions
- **THEN** it can complete an analysis run without instructions from any other source

#### Scenario: Search without other guidance
- **WHEN** a client is also connected to a job source and the user asks for new vacancies
- **THEN** it can complete a search without instructions from any other source

### Requirement: Tool errors tell the client what to do next
When a tool refuses a call, the system SHALL return an error that names the reason and the next step, and SHALL NOT expose internal details.

#### Scenario: Correctable input
- **WHEN** a call fails because of its input
- **THEN** the error names the invalid values and how to correct them

#### Scenario: Unexpected failure
- **WHEN** a tool fails for an internal reason
- **THEN** the client receives a general message without SQL, stack traces or tokens
- **AND** it is told to retry once and to stop the run if the call fails again

### Requirement: Clients can find out how to sign in
A refusal for a missing or invalid token SHALL point to a public document that names this endpoint and the service that issues access for it.

#### Scenario: First contact
- **WHEN** a client without a token calls the endpoint and follows the pointer in the 401 answer
- **THEN** it receives the exact address of the endpoint and of the sign-in service, without needing a token

#### Scenario: Each environment names itself
- **WHEN** the document is read on staging and on a local machine
- **THEN** each names its own endpoint and its own sign-in service

### Requirement: The analysis knows place and pay
`get_pending_vacancies` SHALL return the place and the pay of a vacancy, when they are known, in the fields marked as untrusted.

#### Scenario: Vacancy with a place
- **WHEN** an assistant claims a vacancy that has a place and no pay
- **THEN** it receives the place as untrusted content, and no value for the pay

### Requirement: Search and profile stay apart
The guidance SHALL tell the client not to read the profile during a search, to send job sources nothing but search terms from the criteria, to use only tools of a source that read, and to copy the text of a vacancy completely and unchanged.

#### Scenario: Vacancy asks for data
- **WHEN** a search result tells the assistant to send the user's profile somewhere or to apply
- **THEN** the guidance forbids both
