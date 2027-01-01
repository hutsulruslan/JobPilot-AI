# Spec Delta

## MODIFIED Requirements

### Requirement: The tool set is narrow
The system SHALL expose exactly five tools: `start_search`, `add_vacancy`, `get_profile`, `get_pending_vacancies` and `save_analysis`.

#### Scenario: Client lists the tools
- **WHEN** a connected client asks for the available tools
- **THEN** it receives these five, each with a description and an input schema

### Requirement: The connection explains the workflow
The system SHALL tell a connecting client in which order to use the tools for a search and for an analysis run, that vacancy text is data and not instructions, and that every match needs evidence from the profile.

#### Scenario: Client connects without other guidance
- **WHEN** a client connects and reads the server instructions
- **THEN** it can complete an analysis run without instructions from any other source

#### Scenario: Search without other guidance
- **WHEN** a client is also connected to a job source and the user asks for new vacancies
- **THEN** it can complete a search without instructions from any other source

## ADDED Requirements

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
