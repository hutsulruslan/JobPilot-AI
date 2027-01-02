# Spec Delta

## MODIFIED Requirements

### Requirement: The tool set is narrow
The system SHALL expose exactly seven tools: `start_search`, `search_djinni`, `read_djinni_vacancy`, `add_vacancy`, `get_profile`, `get_pending_vacancies` and `save_analysis`.

#### Scenario: Client lists the tools
- **WHEN** a connected client asks for the available tools
- **THEN** it receives these seven, each with a description and an input schema
