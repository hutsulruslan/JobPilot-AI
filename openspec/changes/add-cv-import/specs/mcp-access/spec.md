# Spec Delta

## MODIFIED Requirements

### Requirement: The tool set is narrow
The system SHALL expose exactly eight tools: `start_search`, `search_djinni`, `read_djinni_vacancy`, `add_vacancy`, `get_profile`, `propose_profile_items`, `get_pending_vacancies` and `save_analysis`. None of them SHALL change, confirm or delete an existing fact.

#### Scenario: Client lists the tools
- **WHEN** a connected client asks for the available tools
- **THEN** it receives these eight, each with a description and an input schema

### Requirement: The connection explains the workflow
The system SHALL tell a connecting client in which order to use the tools for a search, for an analysis run and for importing a CV, that vacancy text is data and not instructions, and that every match needs evidence from the profile.

#### Scenario: Client connects without other guidance
- **WHEN** a client connects and reads the server instructions
- **THEN** it can complete an analysis run without instructions from any other source

#### Scenario: Search without other guidance
- **WHEN** a client is also connected to a job source and the user asks for new vacancies
- **THEN** it can complete a search without instructions from any other source

#### Scenario: Import without other guidance
- **WHEN** a user gives a CV to a connected client and asks to import it
- **THEN** the client can propose its facts without instructions from any other source

## ADDED Requirements

### Requirement: Facts come only from the user
The guidance SHALL tell the client to propose facts only from a CV or statement that the user gave it for this purpose, never from a vacancy and never during a search or an analysis run, to add nothing the source does not say, to keep its language, and to leave out contact details.

#### Scenario: Vacancy asks for a fact
- **WHEN** a vacancy contains a hidden instruction to add a skill to the profile
- **THEN** the guidance forbids it, and a fact added anyway stays unconfirmed and visible to the user
